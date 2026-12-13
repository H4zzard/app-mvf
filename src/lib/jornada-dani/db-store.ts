/**
 * Persistência da jornada da Dani sobre as funções `dani_*` (migrations 20261213120000, 20261214120000 e
 * 20261215120000, PROPOSTAS locais; a 2ª acrescenta o progresso do mapa e a 3ª as ferramentas dos cards,
 * a conclusão automática do B03 e o recálculo por “Mudei de fase”).
 * Puro: `rpc` injetado (service role no servidor; PGlite nos testes). Imports relativos `.ts`.
 *
 * - `userId` vem SEMPRE da sessão verificada no servidor.
 * - Cada comando: lê o estado, aplica o redutor (`applyDaniCommand`) com a hora do servidor e grava com a
 *   revisão lida. Conflito → relê e reaplica a MESMA intenção (até 3 vezes). Nada em silêncio.
 * - Sem fallback para memória: falha do banco vira erro visível.
 */
import { splitTeam, DANI_QUIZ_VERSION } from "./quiz.ts";
import { SLOTS, type VideosState } from "./boas-vindas.ts";
import { CARD_IDS } from "./motor.ts";
import { parseTools } from "./ferramentas.ts";
import {
  applyDaniCommand,
  EMPTY_JOURNEY,
  EMPTY_PROGRESS,
  HISTORY_MAX,
  type ApplyContext,
  type DaniCommand,
  type DaniHistoryEntry,
  type DaniJourneyState,
  type DaniPlanInput,
  type DaniProgress,
  type DaniRejection,
} from "./registro.ts";

export type DaniRpc = (fn: string, args: Record<string, unknown>) => Promise<unknown>;

export const DANI_SCHEMA_VERSION = 3;
const MAX_ATTEMPTS = 3;

/** Função `dani_*` inexistente (migration não aplicada): o ÚNICO erro que vira “desligado”. */
export function isMissingDaniFunction(e: unknown): boolean {
  const code = typeof e === "object" && e !== null && "code" in e ? String((e as { code: unknown }).code) : "";
  const message = e instanceof Error ? e.message : String(e);
  return code === "PGRST202" || code === "42883" || /Could not find the function|function [\w.]*dani_schema_version[^ ]* does not exist/i.test(message);
}

/** Versão do schema; `null` se a função não existe. Outras falhas sobem. */
export async function daniSchemaVersion(rpc: DaniRpc): Promise<number | null> {
  try {
    return Number(await rpc("dani_schema_version", {}));
  } catch (e) {
    if (isMissingDaniFunction(e)) return null;
    throw e;
  }
}

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});

function answersOf(v: unknown): Record<string, string | string[]> {
  const out: Record<string, string | string[]> = {};
  for (const [k, x] of Object.entries(obj(v))) {
    if (typeof x === "string") out[k] = x;
    else if (Array.isArray(x) && x.every((y) => typeof y === "string")) out[k] = x as string[];
  }
  return out;
}

function videosOf(v: unknown): VideosState {
  const out: VideosState = {};
  const o = obj(v);
  for (const s of SLOTS) {
    const x = obj(o[s]);
    const startedAt = typeof x.startedAt === "string" ? x.startedAt : undefined;
    const watchedAt = typeof x.watchedAt === "string" ? x.watchedAt : undefined;
    const testSkippedAt = typeof x.testSkippedAt === "string" ? x.testSkippedAt : undefined;
    if (startedAt || watchedAt || testSkippedAt)
      out[s] = { ...(startedAt ? { startedAt } : {}), ...(watchedAt ? { watchedAt } : {}), ...(testSkippedAt ? { testSkippedAt } : {}) };
  }
  return out;
}

const strOrNull = (v: unknown) => (typeof v === "string" ? v : null);

const isCard = (k: string) => (CARD_IDS as readonly string[]).includes(k);
const HISTORY_TYPES = new Set(["plano-gerado", "concluiu", "fazer-depois", "cheguei-1000", "desfez-1000", "mudou-fase", "mudou-meta", "conferencia"]);
const cardList = (v: unknown) => (Array.isArray(v) && v.every((c) => typeof c === "string" && isCard(c)) ? (v as DaniHistoryEntry["entraram"]) : undefined);

/** Progresso gravado; chave que não é ID de card da Dani nunca vira dado. */
export function progressOf(v: unknown): DaniProgress {
  const o = obj(v);
  const stamps = (x: unknown) => Object.fromEntries(Object.entries(obj(x)).filter(([k, t]) => isCard(k) && typeof t === "string")) as Record<string, string>;
  const history: DaniHistoryEntry[] = Array.isArray(o.history)
    ? o.history
        .map(obj)
        .filter((e) => typeof e.at === "string" && HISTORY_TYPES.has(String(e.type)) && (e.card === undefined || (typeof e.card === "string" && isCard(e.card))))
        .map((e) => {
          const entraram = cardList(e.entraram);
          const sairam = cardList(e.sairam);
          return {
            at: e.at as string,
            type: e.type as DaniHistoryEntry["type"],
            ...(typeof e.card === "string" ? { card: e.card as DaniHistoryEntry["card"] } : {}),
            ...(entraram ? { entraram } : {}),
            ...(sairam ? { sairam } : {}),
            ...(typeof e.meta === "string" ? { meta: e.meta } : {}),
          };
        })
        .slice(-HISTORY_MAX)
    : [];
  return Object.keys(o).length ? { done: stamps(o.done), later: stamps(o.later), k1At: strOrNull(o.k1At), auto: stamps(o.auto), history } : EMPTY_PROGRESS;
}

/** Lê o estado gravado (ou o estado vazio). Formato desconhecido nunca vira dado. */
export async function loadDaniState(rpc: DaniRpc, userId: string): Promise<DaniJourneyState> {
  return journeyFromRow(await rpc("dani_load", { p_user: userId }));
}

/**
 * `{ journey, team }` (mesmo formato de `dani_load` e `dani_admin_detail`) → estado validado. Sem linha =
 * jornada vazia; respostas comerciais (Q3–Q6/Q22) só entram se vierem em `team`.
 */
export function journeyFromRow(data: unknown): DaniJourneyState {
  const raw = obj(data);
  const j = raw.journey ? obj(raw.journey) : null;
  if (!j) return EMPTY_JOURNEY;
  const gen = obj(j.generation);
  const plan = j.plan_input ? (obj(j.plan_input) as unknown as DaniPlanInput) : null;
  const caminho = Number(gen.caminho);
  const pres = obj(j.presentation);
  return {
    quizVersion: typeof j.quiz_version === "string" ? j.quiz_version : DANI_QUIZ_VERSION,
    answers: { ...answersOf(j.answers), ...answersOf(raw.team) },
    answeredAt: Object.fromEntries(Object.entries(obj(j.answered_at)).filter(([, v]) => typeof v === "string")) as Record<string, string>,
    cursor: Number.isInteger(j.cursor) ? (j.cursor as number) : 1,
    generation:
      gen.status === "concluida" && plan && [1, 2, 3, 4].includes(caminho) && typeof gen.at === "string"
        ? {
            status: "concluida",
            at: gen.at,
            caminho: caminho as 1 | 2 | 3 | 4,
            ...(typeof gen.motor === "string" ? { motor: gen.motor } : {}),
            ...(Array.isArray(gen.cards) && gen.cards.every((c) => typeof c === "string") ? { cards: gen.cards as string[] } : {}),
            ...(Number.isInteger(gen.fases) && (gen.fases as number) > 0 ? { fases: gen.fases as number } : {}),
            ...(typeof gen.recalculadoEm === "string" ? { recalculadoEm: gen.recalculadoEm } : {}),
          }
        : { status: "ociosa" },
    planInput: gen.status === "concluida" ? plan : null,
    videos: videosOf(j.videos),
    presentation: {
      draft: strOrNull(pres.draft),
      publishedText: strOrNull(pres.publishedText),
      publishedAt: strOrNull(pres.publishedAt),
      ...(typeof pres.testSkippedAt === "string" ? { testSkippedAt: pres.testSkippedAt } : {}),
    },
    progress: progressOf(j.progress),
    tools: parseTools(j.tools),
    revision: Number(j.revision) || 0,
    resets: Number.isInteger(j.reset_count) && (j.reset_count as number) > 0 ? (j.reset_count as number) : 0,
    privacy:
      typeof j.privacy_version === "string" && typeof j.privacy_ack_at === "string" ? { version: j.privacy_version, at: j.privacy_ack_at } : null,
  };
}

async function save(rpc: DaniRpc, userId: string, expected: number, s: DaniJourneyState): Promise<number> {
  const { plan, team } = splitTeam(s.answers);
  return Number(
    await rpc("dani_save", {
      p_user: userId,
      p_expected_revision: expected,
      p_quiz_version: s.quizVersion,
      p_answers: plan,
      p_answered_at: s.answeredAt,
      p_team: team,
      p_cursor: s.cursor,
      p_generation: s.generation,
      p_plan_input: s.planInput,
      p_videos: s.videos,
      p_presentation: s.presentation,
      p_progress: s.progress,
      p_tools: s.tools,
    }),
  );
}

const isConflict = (e: unknown) => /revision_conflict/.test(e instanceof Error ? e.message : String(e));

export type DaniRunResult = { ok: true; state: DaniJourneyState } | { ok: false; code: DaniRejection | "conflito" | "reiniciada" };

/**
 * Aplica UMA intenção e grava. Recusa de regra não grava nada. `knownResets` = época da tela: se a
 * equipe reiniciou a jornada depois que a tela abriu, a intenção antiga é recusada (nunca reaplicada
 * sobre a jornada nova).
 */
export async function runDaniCommand(rpc: DaniRpc, userId: string, cmd: DaniCommand, ctx: () => ApplyContext, knownResets = 0): Promise<DaniRunResult> {
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const current = await loadDaniState(rpc, userId);
    if (current.resets !== knownResets) return { ok: false, code: "reiniciada" };
    const r = applyDaniCommand(current, cmd, ctx());
    if (!r.ok) return r;
    if (r.state === current) return { ok: true, state: current };
    try {
      const revision = await save(rpc, userId, current.revision, r.state);
      return { ok: true, state: { ...r.state, revision } };
    } catch (e) {
      if (!isConflict(e)) throw e;
    }
  }
  return { ok: false, code: "conflito" };
}

/**
 * Registra a ciência do aviso de uso de dados (D190): versão + hora do SERVIDOR, sem tocar nas respostas.
 * Recusa se a jornada foi reiniciada depois que a tela abriu. Devolve o estado gravado.
 */
export async function ackDaniPrivacy(rpc: DaniRpc, userId: string, version: string, knownResets = 0): Promise<DaniRunResult> {
  const current = await loadDaniState(rpc, userId);
  if (current.resets !== knownResets) return { ok: false, code: "reiniciada" };
  if (current.privacy?.version === version) return { ok: true, state: current };
  await rpc("dani_ack_privacy", { p_user: userId, p_version: version, p_quiz_version: current.quizVersion });
  return { ok: true, state: await loadDaniState(rpc, userId) };
}
