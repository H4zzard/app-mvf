/**
 * Persistência real do MVF SCALE (Etapa 06) sobre as funções SQL da migration
 * `20261208120000_scale_persistencia.sql`. Puro: recebe um `rpc` injetado (Supabase com service role
 * no servidor; PGlite nos testes). Imports relativos `.ts` (usado por testes).
 *
 * Regras:
 * - `userId` vem SEMPRE da sessão verificada no servidor (authorizeMemberAction), nunca do navegador.
 * - O plano é montado aqui, a partir das respostas GRAVADAS (nunca de um plano/entrada do cliente).
 * - Concorrência otimista: toda gravação informa a revisão lida. Conflito em progresso/espaço de
 *   trabalho → recarrega o estado mais novo e reaplica a MESMA intenção pelo motor (até 3 vezes);
 *   nada é sobrescrito em silêncio. Conflito no rascunho → devolve o estado atual para a tela.
 * - Sem fallback para memória: falha do banco vira erro visível.
 */
import { PRIVACY_NOTICE } from "../../config/primeiro-acesso.ts";
import type { AccountSetupState } from "../triagem/account-setup.ts";
import { buildSubmission, type TriagemPlanInput } from "../triagem/contract.ts";
import type { FlowStepId, VideoStatus } from "../triagem/flow.ts";
import { TRIAGEM_VERSION, type TriagemAnswers } from "../triagem/questions.ts";
import { applyCommand, mergeTeam, type ScaleCommand, type TriageDraft } from "./commands.ts";
import { stableHash } from "./engine.ts";
import { composeRecord, GENERATION_ERROR } from "./generation.ts";
import type { GenerationState, ScaleRecord } from "./storage.ts";
import type { ScaleProgress } from "./types.ts";
import type { ScaleWorkspace } from "./workspace.ts";

/** Chamada a uma função SQL com argumentos nomeados. Lança `Error` com a mensagem do banco. */
export type ScaleRpc = (fn: string, args: Record<string, unknown>) => Promise<unknown>;

export const SCALE_SCHEMA_VERSION = 1;
export const MAX_ATTEMPTS = 3;
export const PERSIST_ERROR = "Não conseguimos salvar agora. Nada foi perdido: tente de novo em instantes.";
export const CONFLICT_NOTICE = "Suas respostas foram atualizadas em outro aparelho. Mostramos a versão mais recente.";

export interface StoredTriage {
  status: "draft" | "completed";
  triageVersion: string;
  answers: TriagemAnswers;
  setup: AccountSetupState | null;
  videos: Record<string, VideoStatus>;
  cursor: FlowStepId;
  privacyVersion: string | null;
  privacyAckAt: string | null;
  generation: GenerationState;
  revision: number;
  /** Revisão do último plano antes do reinício (0 = nunca reiniciada). D178. */
  recordFloor: number;
  updatedAt: string;
}

export interface ScaleServerState {
  triage: StoredTriage | null;
  /** Perguntas 3–6. Só para a própria aluna (retomar o rascunho) e para a equipe com permissão. */
  team: TriagemAnswers | null;
  record: ScaleRecord | null;
  recordRevision: number;
  /**
   * Revisão a partir da qual o plano ATUAL existe (D178). 0 = nunca reiniciado. Um aparelho que só
   * conhece revisões ≤ base está com a jornada anterior (reiniciada): seus comandos são recusados.
   */
  recordBase: number;
  /** Conta no grupo de ativação controlada (null = não está). */
  rollout: { cohort: string; enabled: boolean } | null;
}

type Fail = { ok: false; error: "conflito" | "sem_acesso" | "falha"; message: string };

const errorOf = (e: unknown) => (e instanceof Error ? e.message : String(e));
const isConflict = (e: unknown) => /revision_conflict/.test(errorOf(e));
const failOf = (e: unknown): Fail =>
  /forbidden|not_authenticated/.test(errorOf(e))
    ? { ok: false, error: "sem_acesso", message: "Seu acesso não está ativo." }
    : isConflict(e)
      ? { ok: false, error: "conflito", message: CONFLICT_NOTICE }
      : { ok: false, error: "falha", message: PERSIST_ERROR };

const obj = (v: unknown): Record<string, unknown> => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : {});

function readGeneration(v: unknown): GenerationState {
  const g = obj(v);
  const id = typeof g.journeyId === "string" ? g.journeyId : "";
  switch (g.status) {
    case "em_andamento":
      return { status: "em_andamento", journeyId: id, startedAt: String(g.startedAt ?? "") };
    case "concluida":
      return { status: "concluida", journeyId: id, finishedAt: String(g.finishedAt ?? "") };
    case "falhou":
      return { status: "falhou", journeyId: id, message: GENERATION_ERROR };
    default:
      return { status: "ociosa" };
  }
}

function readState(raw: unknown): ScaleServerState {
  const s = obj(raw);
  const t = s.triage ? obj(s.triage) : null;
  const r = s.record ? obj(s.record) : null;
  const o = s.rollout ? obj(s.rollout) : null;
  const triage: StoredTriage | null = t
    ? {
        status: t.status === "completed" ? "completed" : "draft",
        triageVersion: String(t.triage_version),
        answers: obj(t.answers) as TriagemAnswers,
        setup: Object.keys(obj(t.setup)).length ? (obj(t.setup) as unknown as AccountSetupState) : null,
        videos: obj(t.videos) as Record<string, VideoStatus>,
        cursor: String(t.cursor ?? "video_boas_vindas") as FlowStepId,
        privacyVersion: (t.privacy_version as string | null) ?? null,
        privacyAckAt: (t.privacy_ack_at as string | null) ?? null,
        generation: readGeneration(t.generation),
        revision: Number(t.revision ?? 0),
        recordFloor: Number(t.record_revision_floor ?? 0) || 0,
        updatedAt: String(t.updated_at ?? ""),
      }
    : null;
  const record: ScaleRecord | null = r
    ? {
        version: 1,
        engineVersion: String(r.engine_version),
        methodologyVersion: String(r.methodology_version),
        triagemVersion: String(r.triage_version),
        journeyId: String(r.journey_id),
        input: obj(r.plan_input) as unknown as TriagemPlanInput,
        progress: obj(r.progress) as unknown as ScaleProgress,
        workspace: obj(r.workspace) as unknown as ScaleWorkspace,
        savedAt: String(r.updated_at ?? ""),
      }
    : null;
  return {
    triage,
    team: s.team ? (obj(s.team) as TriagemAnswers) : null,
    record,
    recordRevision: r ? Number(r.revision) : 0,
    recordBase: r ? Number(r.base_revision ?? 0) || 0 : 0,
    rollout: o ? { cohort: String(o.cohort), enabled: o.enabled === true } : null,
  };
}

export async function schemaVersion(rpc: ScaleRpc): Promise<number> {
  return Number(await rpc("scale_schema_version", {}));
}

/**
 * A função SCALE não existe no banco (migration não aplicada) — o ÚNICO erro que vira “desligado”.
 * Qualquer outro (rede, tempo esgotado, permissão) é falha de consulta e precisa aparecer como erro,
 * nunca como “sem SCALE” (D170).
 */
export function isMissingScaleFunction(e: unknown): boolean {
  const code = typeof e === "object" && e !== null && "code" in e ? String((e as { code: unknown }).code) : "";
  const message = e instanceof Error ? e.message : String(e);
  return code === "PGRST202" || code === "42883" || /Could not find the function|function [\w.]*scale_schema_version[^ ]* does not exist/i.test(message);
}

export async function loadScaleState(rpc: ScaleRpc, userId: string): Promise<ScaleServerState> {
  return readState(await rpc("scale_load", { p_user: userId }));
}

/* ------------------------------------------------------------------ */
/* Rascunho                                                             */
/* ------------------------------------------------------------------ */

export type DraftResult = { ok: true; revision: number } | (Fail & { state?: ScaleServerState });

/**
 * Autosalvamento do rascunho. `expectedRevision` = revisão que a tela leu. Em conflito devolve o
 * estado mais novo (outro aparelho) para a tela mostrar — nunca sobrescreve.
 * Depois de entregue (plano gerado), editar respostas volta a ser rascunho até a nova geração.
 */
export async function saveTriageDraft(rpc: ScaleRpc, userId: string, expectedRevision: number, draft: TriageDraft, now: string): Promise<DraftResult> {
  try {
    const revision = Number(
      await rpc("scale_save_draft", {
        p_user: userId,
        p_expected_revision: expectedRevision,
        p_triage_version: TRIAGEM_VERSION,
        p_answers: draft.answers,
        p_setup: draft.setup,
        p_team: draft.team,
        p_videos: draft.videos,
        p_cursor: draft.cursor,
        p_privacy_version: draft.privacyAccepted ? PRIVACY_NOTICE.version : null,
        p_privacy_ack_at: draft.privacyAccepted ? now : null,
      }),
    );
    return { ok: true, revision };
  } catch (e) {
    const f = failOf(e);
    if (f.error === "conflito") {
      try {
        return { ...f, state: await loadScaleState(rpc, userId) };
      } catch {
        return f;
      }
    }
    return f;
  }
}

/* ------------------------------------------------------------------ */
/* Geração                                                              */
/* ------------------------------------------------------------------ */

export type GenerateResult =
  | { ok: true; record: ScaleRecord; revision: number; reused: boolean }
  | { ok: false; error: "pendente"; message: string; pending: { field: string; message: string }[] }
  | { ok: false; error: "sem_rascunho" | "sem_aviso"; message: string }
  | Fail;

/**
 * Monta e grava o plano a partir do rascunho GRAVADO. Idempotente: as mesmas respostas já
 * entregues devolvem o plano salvo (nenhuma jornada duplicada). Transação única no banco
 * (registro + histórico + triagem concluída). O plano anterior vale até a gravação confirmar.
 */
export async function generateFromStoredDraft(rpc: ScaleRpc, userId: string, now: string): Promise<GenerateResult> {
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    let state: ScaleServerState;
    try {
      state = await loadScaleState(rpc, userId);
    } catch (e) {
      return failOf(e);
    }
    const t = state.triage;
    if (!t || !t.setup) return { ok: false, error: "sem_rascunho", message: "Não encontramos suas respostas. Volte ao primeiro acesso." };
    if (!t.privacyAckAt) return { ok: false, error: "sem_aviso", message: "Confirme o aviso de uso de dados para continuar." };
    const sub = buildSubmission(mergeTeam({ answers: t.answers, team: state.team ?? {} }), t.setup);
    if (!sub.ok) return { ok: false, error: "pendente", message: "Faltam respostas para montar o plano.", pending: sub.pending };
    const input = sub.submission.planInput;
    const journeyId = stableHash(input);
    if (state.record && state.record.journeyId === journeyId && t.generation.status === "concluida" && t.generation.journeyId === journeyId) {
      return { ok: true, record: state.record, revision: state.recordRevision, reused: true };
    }
    let record: ScaleRecord;
    try {
      await rpc("scale_set_generation", { p_user: userId, p_generation: { status: "em_andamento", journeyId, startedAt: now } });
      record = composeRecord(state.record, input, now);
    } catch (e) {
      await rpc("scale_set_generation", { p_user: userId, p_generation: { status: "falhou", journeyId } }).catch(() => undefined);
      const f = failOf(e);
      return f.error === "falha" ? { ok: false, error: "falha", message: GENERATION_ERROR } : f;
    }
    try {
      const revision = await saveRecord(rpc, userId, state.recordRevision, "plano", record);
      return { ok: true, record, revision, reused: false };
    } catch (e) {
      if (isConflict(e)) continue; // outro aparelho gravou: recarrega e monta de novo sobre o mais novo
      await rpc("scale_set_generation", { p_user: userId, p_generation: { status: "falhou", journeyId } }).catch(() => undefined);
      const f = failOf(e);
      return f.error === "falha" ? { ok: false, error: "falha", message: GENERATION_ERROR } : f;
    }
  }
  return { ok: false, error: "conflito", message: CONFLICT_NOTICE };
}

async function saveRecord(rpc: ScaleRpc, userId: string, expected: number, kind: "plano" | "estado", r: ScaleRecord): Promise<number> {
  return Number(
    await rpc("scale_save_record", {
      p_user: userId,
      p_expected_revision: expected,
      p_kind: kind,
      p_journey_id: r.journeyId,
      p_engine_version: r.engineVersion,
      p_methodology_version: r.methodologyVersion,
      p_triage_version: r.triagemVersion,
      p_plan_input: r.input,
      p_progress: r.progress,
      p_workspace: r.workspace ?? {},
    }),
  );
}

/* ------------------------------------------------------------------ */
/* Progresso e espaço de trabalho                                       */
/* ------------------------------------------------------------------ */

export type CommandOutcome =
  | { ok: true; record: ScaleRecord; revision: number; analysisId?: string }
  | { ok: false; error: "recusado"; message: string }
  | { ok: false; error: "sem_plano"; message: string; state?: ScaleServerState }
  | { ok: false; error: "conflito"; message: string; state: ScaleServerState }
  | Fail;

/**
 * Aplica a intenção da aluna sobre o estado MAIS NOVO do banco, validando no motor. Em conflito
 * (outro aparelho salvou antes), recarrega e reaplica a mesma intenção — o resultado combina as
 * duas ações (ou recusa a segunda, se o motor não permitir mais). Nunca grava estado velho.
 */
/**
 * O aparelho conhece o plano atual? `knownRevision` = última revisão do plano que ele leu (ausente em
 * aparelhos com código anterior). Depois de um reinício (base > 0), só vale quem já viu o plano novo.
 */
export function isStaleDevice(state: Pick<ScaleServerState, "recordBase">, knownRevision: number | undefined): boolean {
  if (state.recordBase === 0) return false;
  return knownRevision === undefined || knownRevision <= state.recordBase;
}

export const STALE_DEVICE_NOTICE = "Sua jornada foi reiniciada em outro lugar. Mostramos a versão mais recente.";

export async function runScaleCommand(
  rpc: ScaleRpc,
  userId: string,
  cmd: ScaleCommand,
  now: string,
  knownProductIds: ReadonlySet<string>,
  knownRevision?: number,
): Promise<CommandOutcome> {
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    let state: ScaleServerState;
    try {
      state = await loadScaleState(rpc, userId);
    } catch (e) {
      return failOf(e);
    }
    if (!state.record) return { ok: false, error: "sem_plano", message: "Seu plano ainda não foi montado.", state };
    if (isStaleDevice(state, knownRevision)) return { ok: false, error: "conflito", message: STALE_DEVICE_NOTICE, state };
    const r = applyCommand(state.record, cmd, now, knownProductIds);
    if (!r.ok) return { ok: false, error: "recusado", message: r.reason };
    if (!r.changed) return { ok: true, record: state.record, revision: state.recordRevision, analysisId: r.analysisId };
    try {
      const revision = await saveRecord(rpc, userId, state.recordRevision, "estado", r.record);
      return { ok: true, record: r.record, revision, analysisId: r.analysisId };
    } catch (e) {
      if (isConflict(e)) continue;
      return failOf(e);
    }
  }
  return { ok: false, error: "conflito", message: CONFLICT_NOTICE };
}
