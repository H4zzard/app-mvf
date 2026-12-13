/**
 * Estado da jornada da Dani por aluna (Anexo A.1, parte desta etapa) + comandos. Puro: o MESMO
 * redutor roda no servidor (persistido, hora do servidor) e na memória do desenvolvimento.
 *
 * - Respostas Q1–Q22 com a data de cada atualização (`answeredAt`).
 * - Onde ela parou no quiz (`cursor` = id da pergunta) para retomar.
 * - Geração: o plano é DERIVADO das respostas validadas (`planInput`) pelo motor (`motor.ts`); a geração
 *   guarda a versão do motor e a lista calculada só como registro (o mapa sempre recalcula).
 * - Progresso do mapa (etapa 03): feitos, adiados e “Cheguei a 1.000” por ID ESTÁVEL do card, com
 *   histórico. Nada aqui apaga feito; recalcular o plano nunca mexe no progresso.
 * - Etapa 05 (D188): valores das ferramentas do Anexo A (`tools`: checklists, passos, B03, @, bio,
 *   calculadora, meta e semanas, diário, “Já sei”, vídeos por dia), conclusão automática pela conferência
 *   do B03 (`progress.auto`, separada do “Já fiz”), “Mudei de fase” (respostas da situação → plano
 *   recalculado, `generation.fases`) e “Mudar minha meta” (só as 4 semanas recomeçam).
 * - Vídeos: só “assistido” com término aceito pelo servidor. Apresentação: rascunho; publicação só
 *   com canal definido (`PRESENTATION_CHANNEL`).
 * O navegador manda intenção; nunca plano, data, revisão de outra pessoa ou “assistido” direto.
 */
import { caminho, DANI_QUIZ_VERSION, getQuestion, isComplete, parseAnswers, splitTeam, visible, type DaniAnswers } from "./quiz.ts";
import { endAccepted, PRESENTATION_MAX, slotPassed, SLOTS, type VideoSlot, type VideosState } from "./boas-vindas.ts";
import { buildDaniPlan, CARD_IDS, DANI_MOTOR_VERSION, PHASE_QUESTION_IDS, shopOpen, WELCOME_CARD_IDS, type DaniCardId, type DaniPlanCard } from "./motor.ts";
import { applyToolAction, EMPTY_TOOLS, parseToolAction, type DaniTools, type ToolAction, type ToolContext } from "./ferramentas.ts";

/** Entrada do motor (etapa 03): só perguntas VISÍVEIS e que mudam o plano (sem Q3–Q6/Q22). */
export interface DaniPlanInput {
  quizVersion: string;
  caminho: 1 | 2 | 3 | 4;
  answers: Record<string, string | string[]>;
}

export type DaniGeneration =
  | { status: "ociosa" }
  | {
      status: "concluida";
      at: string;
      caminho: 1 | 2 | 3 | 4;
      /** Versão do motor que montou o plano e a lista calculada (`id:fase`), como registro. */
      motor?: string;
      cards?: string[];
      /** Quantas vezes o plano foi recalculado por “Mudei de fase” e quando (etapa 05). */
      fases?: number;
      recalculadoEm?: string;
    };

/** Evento do histórico do plano (hora do servidor). */
export interface DaniHistoryEntry {
  at: string;
  type: "plano-gerado" | "concluiu" | "fazer-depois" | "cheguei-1000" | "desfez-1000" | "mudou-fase" | "mudou-meta" | "conferencia";
  card?: DaniCardId;
  /** “Mudei de fase”: cards que entraram e saíram (IDs). “Mudou a meta”: a meta nova. */
  entraram?: DaniCardId[];
  sairam?: DaniCardId[];
  meta?: string;
}

/**
 * Progresso do mapa por ID ESTÁVEL do card (nunca por número de pergunta antiga). V1–V3 e PRES não
 * ficam aqui: vêm do término real dos vídeos e da publicação (`effectiveDone`).
 */
export interface DaniProgress {
  /** id → quando foi concluído. Nunca é apagado (nem ao recalcular o plano). */
  done: Record<string, string>;
  /** id → quando foi guardado para depois. Sai ao concluir. */
  later: Record<string, string>;
  /** “Cheguei a 1.000 seguidores” (protótipo `state.k1`). */
  k1At: string | null;
  /**
   * A.2: B04/B05/B06 concluídos pela conferência do B03 (“Está certo”). Fica à parte do `done` porque
   * “Se desmarcar, volta a pendente” — e um “Já fiz” da própria aluna nunca é apagado.
   */
  auto: Record<string, string>;
  history: DaniHistoryEntry[];
}

export const EMPTY_PROGRESS: DaniProgress = { done: {}, later: {}, k1At: null, auto: {}, history: [] };

/** Feitos do plano: “Já fiz” + conclusão automática do B03 (V1–V3/PRES à parte, em `effectiveDone`). */
export const progressDone = (p: Pick<DaniProgress, "done" | "auto">): Record<string, string> => ({ ...p.auto, ...p.done });
/** Histórico guarda os últimos N eventos (o estado em si fica em `done`/`later`). */
export const HISTORY_MAX = 500;

export interface DaniPresentation {
  draft: string | null;
  publishedText: string | null;
  publishedAt: string | null;
  /** D196: etapa ignorada no modo de teste (nada publicado). Só vale com o modo de teste ligado. */
  testSkippedAt?: string | null;
}

export interface DaniJourneyState {
  quizVersion: string;
  /** Inclui Q3–Q6/Q22 só para a PRÓPRIA aluna retomar; no banco ficam em tabela separada. */
  answers: Record<string, string | string[]>;
  answeredAt: Record<string, string>;
  cursor: number;
  generation: DaniGeneration;
  planInput: DaniPlanInput | null;
  videos: VideosState;
  presentation: DaniPresentation;
  progress: DaniProgress;
  /** Valores das ferramentas dos cards (Anexo A.1; protótipo `state.chk`/`state.task`). */
  tools: DaniTools;
  /** Revisão otimista do banco (0 = nada gravado / memória). */
  revision: number;
  /**
   * Quantas vezes a equipe reiniciou esta jornada (`reset_count`, D190). Aba/aparelho aberto antes do
   * reinício manda o número antigo e o servidor recusa (`reiniciada`), como o `isStaleDevice` do SCALE.
   */
  resets: number;
  /** Ciência do aviso de uso de dados da jornada (versão + hora do servidor). `null` = ainda não confirmou (D190). */
  privacy: { version: string; at: string } | null;
}

/** Ciência registrada para ESTA versão do aviso (versão nova pede de novo). */
export const hasPrivacyAck = (s: Pick<DaniJourneyState, "privacy">, version: string): boolean => s.privacy?.version === version;

export const EMPTY_JOURNEY: DaniJourneyState = {
  quizVersion: DANI_QUIZ_VERSION,
  answers: {},
  answeredAt: {},
  cursor: 1,
  generation: { status: "ociosa" },
  planInput: null,
  videos: {},
  presentation: { draft: null, publishedText: null, publishedAt: null },
  progress: EMPTY_PROGRESS,
  tools: EMPTY_TOOLS,
  revision: 0,
  resets: 0,
  privacy: null,
};

/**
 * Boas-vindas concluídas: os 3 vídeos assistidos (término real) e a apresentação publicada. Com o modo de teste
 * da conta LIGADO (D196), vídeo pulado e apresentação ignorada no teste também valem; desligado, voltam a faltar.
 */
export const welcomeDone = (s: Pick<DaniJourneyState, "videos" | "presentation">, test = false) =>
  SLOTS.every((slot) => slotPassed(s.videos[slot], test)) && (!!s.presentation.publishedAt || (test && !!s.presentation.testSkippedAt));

/**
 * Feitos do mapa: progresso + V1–V3 (vídeo assistido) + PRES (apresentação publicada). Com o modo de teste LIGADO
 * (D196), o que foi pulado no teste conta como vencido NO MAPA (para testar o resto do plano); no banco continua
 * registrado só como pulado (`testSkippedAt`), nunca como assistido/publicado.
 */
export function effectiveDone(s: Pick<DaniJourneyState, "videos" | "presentation" | "progress">, test = false): Record<string, string> {
  const out: Record<string, string> = progressDone(s.progress);
  for (const slot of SLOTS) {
    const v = s.videos[slot];
    const at = v?.watchedAt ?? (test ? v?.testSkippedAt : undefined);
    if (at) out[slot] = at;
  }
  const pres = s.presentation.publishedAt ?? (test ? s.presentation.testSkippedAt : null);
  if (pres) out.PRES = pres;
  return out;
}

/** Plano atual (recalculado pelo motor a partir da entrada validada e do “Cheguei a 1.000”). */
export function currentPlan(s: Pick<DaniJourneyState, "planInput" | "progress">): DaniPlanCard[] {
  return s.planInput ? buildDaniPlan(s.planInput.answers, !!s.progress.k1At) : [];
}

/** Só as respostas das perguntas visíveis (respostas de perguntas que sumiram não valem). */
export function visibleAnswers(a: DaniAnswers): Record<string, string | string[]> {
  const out: Record<string, string | string[]> = {};
  for (const q of visible(a)) {
    const v = a[q.id];
    if (v !== undefined) out[q.id] = Array.isArray(v) ? [...v] : (v as string);
    if (q.more && v === q.more && typeof a[`${q.id}x`] === "string") out[`${q.id}x`] = a[`${q.id}x`] as string;
  }
  return out;
}

/** Entrada do motor ou `null` se faltar resposta. Determinístico. */
export function buildPlanInput(a: DaniAnswers): DaniPlanInput | null {
  if (!isComplete(a)) return null;
  const { plan } = splitTeam(visibleAnswers(a));
  return { quizVersion: DANI_QUIZ_VERSION, caminho: caminho(a), answers: plan };
}

export type DaniCommand =
  | { type: "salvar-respostas"; answers: Record<string, string | string[]>; cursor: number }
  | { type: "gerar"; answers: Record<string, string | string[]> }
  | { type: "video-entregue"; slot: VideoSlot }
  | { type: "video-terminou"; slot: VideoSlot }
  | { type: "rascunho-apresentacao"; text: string }
  /** D196: atalhos do modo de teste (só aceitos com `ApplyContext.test`). */
  | { type: "video-pulado-teste"; slot: VideoSlot }
  | { type: "apresentacao-pulada-teste" }
  | DaniProgressCommand
  | { type: "ferramenta"; action: ToolAction }
  | { type: "mudei-de-fase"; answers: Record<string, string> };

/**
 * Progresso do mapa. “Concluir” e “Fazer depois” são acionados pelo card (etapa 04); “Cheguei a 1.000”
 * pelo mapa. Ferramentas, “Mudar minha meta” (ação `goal`) e “Mudei de fase” são da etapa 05.
 */
export type DaniProgressCommand = { type: "concluir"; card: DaniCardId } | { type: "fazer-depois"; card: DaniCardId } | { type: "cheguei-1000" };

const isCardId = (v: unknown): v is DaniCardId => typeof v === "string" && (CARD_IDS as readonly string[]).includes(v);
const isSlot = (v: unknown): v is VideoSlot => typeof v === "string" && (SLOTS as readonly string[]).includes(v);

/**
 * Comandos que o NAVEGADOR pode mandar. `video-entregue` não está aqui: só o servidor o aplica,
 * ao assinar a URL do vídeo.
 */
export function parseClientCommand(raw: unknown): DaniCommand | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  switch (r.type) {
    case "salvar-respostas": {
      const answers = parseAnswers(r.answers);
      const cursor = typeof r.cursor === "number" && getQuestion(r.cursor) ? r.cursor : null;
      return answers && cursor ? { type: "salvar-respostas", answers, cursor } : null;
    }
    case "gerar": {
      const answers = parseAnswers(r.answers);
      return answers ? { type: "gerar", answers } : null;
    }
    case "video-terminou":
      return isSlot(r.slot) ? { type: "video-terminou", slot: r.slot } : null;
    case "rascunho-apresentacao":
      return typeof r.text === "string" && r.text.length <= PRESENTATION_MAX ? { type: "rascunho-apresentacao", text: r.text } : null;
    case "video-pulado-teste":
      return isSlot(r.slot) ? { type: "video-pulado-teste", slot: r.slot } : null;
    case "apresentacao-pulada-teste":
      return { type: "apresentacao-pulada-teste" };
    case "concluir":
    case "fazer-depois":
      return isCardId(r.card) ? { type: r.type, card: r.card } : null;
    case "cheguei-1000":
      return { type: "cheguei-1000" };
    case "ferramenta": {
      const action = parseToolAction(r.action);
      return action ? { type: "ferramenta", action } : null;
    }
    case "mudei-de-fase": {
      const a = r.answers;
      if (!a || typeof a !== "object" || Array.isArray(a)) return null;
      const out: Record<string, string> = {};
      for (const [k, v] of Object.entries(a as Record<string, unknown>)) {
        const q = getQuestion(Number(k));
        // Só as perguntas da tela “Mudei de fase”, e só opções que existem.
        if (!q || !PHASE_QUESTION_IDS.includes(q.id) || typeof v !== "string" || !q.o?.includes(v)) return null;
        out[k] = v;
      }
      return { type: "mudei-de-fase", answers: out };
    }
    default:
      return null;
  }
}

export type DaniRejection =
  | "invalido"
  | "incompleto"
  | "plano-gerado"
  | "sem-plano"
  | "video-fora-de-ordem"
  | "video-nao-confirmado"
  | "motor"
  | "boas-vindas-pendentes"
  | "card-fora-do-plano"
  | "valor-desatualizado"
  | "so-teste";

export interface ApplyContext {
  /** Hora do servidor (ISO). */
  now: string;
  /** Duração conhecida do vídeo de cada tela (manifesto do R2); null = sem vídeo. */
  durationSec: (slot: VideoSlot) => number | null;
  /** Passos e itens de checklist de cada card na versão da aluna (catálogo, no servidor). */
  cardLimits?: (card: string, answers: Record<string, string | string[]>, k1: boolean) => { steps: number; check: number } | null;
  /** D196: conta com o modo de teste LIGADO pela equipe (decidido no servidor, nunca pelo navegador). */
  test?: boolean;
}

/** JSON com chaves em ordem (o jsonb do banco reordena as chaves). */
function stable(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(stable).join(",")}]`;
  if (v && typeof v === "object")
    return `{${Object.keys(v as object)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${stable((v as Record<string, unknown>)[k])}`)
      .join(",")}}`;
  return JSON.stringify(v ?? null);
}
const sameValue = (a: unknown, b: unknown) => stable(a) === stable(b);

function mergeAnswers(state: DaniJourneyState, answers: Record<string, string | string[]>, now: string) {
  const answeredAt: Record<string, string> = {};
  for (const [k, v] of Object.entries(answers)) answeredAt[k] = sameValue(state.answers[k], v) && state.answeredAt[k] ? state.answeredAt[k] : now;
  return { answers, answeredAt };
}

const pushHistory = (h: DaniHistoryEntry[], e: DaniHistoryEntry) => [...h, e].slice(-HISTORY_MAX);

/**
 * Progresso puro sobre um plano (sem o portão das boas-vindas). Usado pelo `applyDaniCommand` (que
 * confere o portão) e pela prévia local do desenvolvimento. Nunca apaga feito.
 */
export function applyProgressCommand(
  progress: DaniProgress,
  cmd: DaniProgressCommand,
  ctx: { answers: Record<string, string | string[]>; now: string },
): { ok: true; progress: DaniProgress } | { ok: false; code: DaniRejection } {
  const k1 = !!progress.k1At;
  if (cmd.type === "cheguei-1000") {
    // Botão só existe enquanto o Shop não está liberado; repetir não muda nada.
    if (shopOpen(ctx.answers, k1)) return { ok: true, progress };
    // Protótipo (`k1`): liga o estado e marca só o B07 como feito.
    return {
      ok: true,
      progress: {
        ...progress,
        k1At: ctx.now,
        done: progress.done.B07 ? progress.done : { ...progress.done, B07: ctx.now },
        history: pushHistory(progress.history, { at: ctx.now, type: "cheguei-1000" }),
      },
    };
  }
  // V1–V3/PRES só pelas boas-vindas (término real / publicação).
  if (WELCOME_CARD_IDS.includes(cmd.card)) return { ok: false, code: "card-fora-do-plano" };
  if (!buildDaniPlan(ctx.answers, k1).some((b) => b.id === cmd.card)) return { ok: false, code: "card-fora-do-plano" };
  if (cmd.type === "concluir") {
    if (progress.done[cmd.card]) return { ok: true, progress };
    // Concluído pela conferência do B03: o “Já fiz” vira definitivo (sai do automático).
    const later = { ...progress.later };
    delete later[cmd.card];
    const auto = { ...progress.auto };
    delete auto[cmd.card];
    return {
      ok: true,
      progress: { ...progress, done: { ...progress.done, [cmd.card]: ctx.now }, later, auto, history: pushHistory(progress.history, { at: ctx.now, type: "concluiu", card: cmd.card }) },
    };
  }
  if (progress.later[cmd.card]) return { ok: true, progress };
  return {
    ok: true,
    progress: { ...progress, later: { ...progress.later, [cmd.card]: ctx.now }, history: pushHistory(progress.history, { at: ctx.now, type: "fazer-depois", card: cmd.card }) },
  };
}

/**
 * Ferramentas (etapa 05): mesmo redutor na conta real e na prévia. Aplica os efeitos no progresso:
 * conclusão automática do B03 (A.2), “Cheguei a 1.000” pelo checklist do B07 (A.9; desmarcar volta,
 * como no protótipo) e troca de meta (A.7). Nunca apaga um “Já fiz”.
 */
export function applyToolCommand(
  tools: DaniTools,
  progress: DaniProgress,
  action: ToolAction,
  ctx: { answers: Record<string, string | string[]>; now: string; limits: ToolContext["limits"] },
): { ok: true; tools: DaniTools; progress: DaniProgress; toast?: string } | { ok: false; code: DaniRejection } {
  const k1 = !!progress.k1At;
  const r = applyToolAction(tools, action, { answers: ctx.answers, k1, limits: ctx.limits });
  if (!r.ok) return r;
  let p = progress;
  const auto = { ...p.auto };
  let autoChanged = false;
  for (const [id, on] of Object.entries(r.effects.auto) as [DaniCardId, boolean][]) {
    if (on && !auto[id]) {
      auto[id] = ctx.now;
      autoChanged = true;
      p = { ...p, history: pushHistory(p.history, { at: ctx.now, type: "conferencia", card: id }) };
    } else if (!on && auto[id]) {
      delete auto[id];
      autoChanged = true;
    }
  }
  if (autoChanged) p = { ...p, auto };
  if (r.effects.k1 === true && !p.k1At) p = { ...p, k1At: ctx.now, history: pushHistory(p.history, { at: ctx.now, type: "cheguei-1000" }) };
  if (r.effects.k1 === false && p.k1At) p = { ...p, k1At: null, history: pushHistory(p.history, { at: ctx.now, type: "desfez-1000" }) };
  if (r.effects.goal) p = { ...p, history: pushHistory(p.history, { at: ctx.now, type: "mudou-meta", meta: r.effects.goal }) };
  return { ok: true, tools: r.tools, progress: p, ...(r.effects.toast ? { toast: r.effects.toast } : {}) };
}

/**
 * “Mudei de fase” (spec §8; protótipo `fasepick`/`fasesave`): respostas da situação (só as perguntas
 * da tela) → plano refeito pelo MOTOR. Nunca apaga progresso (feitos, adiados, checklists, valores,
 * histórico) e mantém o “Cheguei a 1.000” (ver `DIVERGENCIAS_DANI`, “fase-cheguei-1000”).
 * Respostas guardadas no perfil com a data de cada mudança.
 */
export function applyPhaseChange(
  state: Pick<DaniJourneyState, "answers" | "answeredAt" | "planInput" | "generation" | "progress">,
  changes: Record<string, string>,
  now: string,
): { ok: true; answers: Record<string, string | string[]>; answeredAt: Record<string, string>; planInput: DaniPlanInput; generation: DaniGeneration; progress: DaniProgress; entraram: DaniCardId[]; sairam: DaniCardId[] } | { ok: false; code: DaniRejection } {
  if (state.generation.status !== "concluida" || !state.planInput) return { ok: false, code: "sem-plano" };
  // Só as perguntas da tela (Q7, Q8, Q9, Q13, Q10, Q21, Q11) e só opções que existem.
  for (const [k, v] of Object.entries(changes)) {
    const q = getQuestion(Number(k));
    if (!q || !PHASE_QUESTION_IDS.includes(q.id) || !q.o?.includes(v)) return { ok: false, code: "invalido" };
  }
  const merged: Record<string, string | string[]> = { ...state.answers, ...changes };
  // Só perguntas que a tela mostra para estas respostas (mesmas regras do quiz).
  const shown = new Set(visible(merged).map((q) => String(q.id)));
  if (Object.keys(changes).some((k) => !shown.has(k))) return { ok: false, code: "invalido" };
  const { plan } = splitTeam(visibleAnswers(merged));
  const planInput: DaniPlanInput = { quizVersion: DANI_QUIZ_VERSION, caminho: caminho(merged), answers: plan };
  const k1 = !!state.progress.k1At;
  const before = buildDaniPlan(state.planInput.answers, k1);
  const after = buildDaniPlan(plan, k1);
  const entraram = after.filter((n) => !before.some((o) => o.id === n.id)).map((b) => b.id);
  const sairam = before.filter((o) => !after.some((n) => n.id === o.id)).map((b) => b.id);
  const m = mergeAnswers(state as DaniJourneyState, merged, now);
  const gen = state.generation;
  return {
    ok: true,
    answers: m.answers,
    answeredAt: { ...state.answeredAt, ...m.answeredAt },
    planInput,
    generation: { ...gen, fases: (gen.fases ?? 0) + 1, recalculadoEm: now, cards: after.map((b) => `${b.id}:${b.st}`) },
    progress: { ...state.progress, history: pushHistory(state.progress.history, { at: now, type: "mudou-fase", entraram, sairam }) },
    entraram,
    sairam,
  };
}

export function applyDaniCommand(state: DaniJourneyState, cmd: DaniCommand, ctx: ApplyContext): { ok: true; state: DaniJourneyState } | { ok: false; code: DaniRejection } {
  const generated = state.generation.status === "concluida";
  switch (cmd.type) {
    case "salvar-respostas": {
      // Editar respostas depois do plano montado é o “Mudei de fase” (etapa 05), não o quiz.
      if (generated) return { ok: false, code: "plano-gerado" };
      return { ok: true, state: { ...state, ...mergeAnswers(state, cmd.answers, ctx.now), cursor: cmd.cursor } };
    }
    case "gerar": {
      const input = buildPlanInput(cmd.answers);
      if (!input) return { ok: false, code: "incompleto" };
      if (generated) {
        // Idempotente: repetir com as mesmas respostas devolve o mesmo plano; outras respostas = recusa.
        return sameValue(state.planInput, input) ? { ok: true, state } : { ok: false, code: "plano-gerado" };
      }
      // O motor roda AQUI (servidor): sem plano válido não há “plano pronto”.
      const cards = buildDaniPlan(input.answers);
      if (!WELCOME_CARD_IDS.every((id) => cards.some((b) => b.id === id)) || cards.length <= WELCOME_CARD_IDS.length) return { ok: false, code: "motor" };
      const merged = mergeAnswers(state, cmd.answers, ctx.now);
      return {
        ok: true,
        state: {
          ...state,
          ...merged,
          generation: { status: "concluida", at: ctx.now, caminho: input.caminho, motor: DANI_MOTOR_VERSION, cards: cards.map((b) => `${b.id}:${b.st}`) },
          planInput: input,
          progress: { ...state.progress, history: pushHistory(state.progress.history, { at: ctx.now, type: "plano-gerado" }) },
        },
      };
    }
    case "video-entregue": {
      if (!generated) return { ok: false, code: "sem-plano" };
      const cur = state.videos[cmd.slot] ?? {};
      if (cur.startedAt || cur.watchedAt) return { ok: true, state };
      return { ok: true, state: { ...state, videos: { ...state.videos, [cmd.slot]: { ...cur, startedAt: ctx.now } } } };
    }
    case "video-terminou": {
      if (!generated) return { ok: false, code: "sem-plano" };
      const i = SLOTS.indexOf(cmd.slot);
      if (SLOTS.slice(0, i).some((s) => !slotPassed(state.videos[s], !!ctx.test))) return { ok: false, code: "video-fora-de-ordem" };
      const cur = state.videos[cmd.slot] ?? {};
      if (cur.watchedAt) return { ok: true, state };
      if (!endAccepted(cur.startedAt, ctx.now, ctx.durationSec(cmd.slot))) return { ok: false, code: "video-nao-confirmado" };
      return { ok: true, state: { ...state, videos: { ...state.videos, [cmd.slot]: { ...cur, watchedAt: ctx.now } } } };
    }
    case "rascunho-apresentacao": {
      if (!generated) return { ok: false, code: "sem-plano" };
      return { ok: true, state: { ...state, presentation: { ...state.presentation, draft: cmd.text } } };
    }
    case "video-pulado-teste": {
      // D196: só com o modo de teste da conta ligado. Registra o PULO (hora do servidor), nunca “assistido”.
      if (!ctx.test) return { ok: false, code: "so-teste" };
      if (!generated) return { ok: false, code: "sem-plano" };
      const i = SLOTS.indexOf(cmd.slot);
      if (SLOTS.slice(0, i).some((s) => !slotPassed(state.videos[s], true))) return { ok: false, code: "video-fora-de-ordem" };
      const cur = state.videos[cmd.slot] ?? {};
      if (cur.watchedAt || cur.testSkippedAt) return { ok: true, state };
      return { ok: true, state: { ...state, videos: { ...state.videos, [cmd.slot]: { ...cur, testSkippedAt: ctx.now } } } };
    }
    case "apresentacao-pulada-teste": {
      // D196: etapa ignorada no teste. Nada é publicado; `publishedAt` continua vazio.
      if (!ctx.test) return { ok: false, code: "so-teste" };
      if (!generated) return { ok: false, code: "sem-plano" };
      if (!SLOTS.every((s) => slotPassed(state.videos[s], true))) return { ok: false, code: "video-fora-de-ordem" };
      if (state.presentation.publishedAt || state.presentation.testSkippedAt) return { ok: true, state };
      return { ok: true, state: { ...state, presentation: { ...state.presentation, testSkippedAt: ctx.now } } };
    }
    case "concluir":
    case "fazer-depois":
    case "cheguei-1000": {
      if (!generated || !state.planInput) return { ok: false, code: "sem-plano" };
      // O mapa só existe depois dos 3 vídeos e da apresentação: sem atalho pelo progresso.
      if (!welcomeDone(state, !!ctx.test)) return { ok: false, code: "boas-vindas-pendentes" };
      const r = applyProgressCommand(state.progress, cmd, { answers: state.planInput.answers, now: ctx.now });
      if (!r.ok) return r;
      return { ok: true, state: r.progress === state.progress ? state : { ...state, progress: r.progress } };
    }
    case "ferramenta": {
      if (!generated || !state.planInput) return { ok: false, code: "sem-plano" };
      if (!welcomeDone(state, !!ctx.test)) return { ok: false, code: "boas-vindas-pendentes" };
      const answers = state.planInput.answers;
      const k1 = !!state.progress.k1At;
      const limits = (card: string) => (ctx.cardLimits ? ctx.cardLimits(card, answers, k1) : null);
      const r = applyToolCommand(state.tools, state.progress, cmd.action, { answers, now: ctx.now, limits });
      if (!r.ok) return r;
      return { ok: true, state: { ...state, tools: r.tools, progress: r.progress } };
    }
    case "mudei-de-fase": {
      if (!generated || !state.planInput) return { ok: false, code: "sem-plano" };
      if (!welcomeDone(state, !!ctx.test)) return { ok: false, code: "boas-vindas-pendentes" };
      const r = applyPhaseChange(state, cmd.answers, ctx.now);
      if (!r.ok) return r;
      return {
        ok: true,
        state: { ...state, answers: r.answers, answeredAt: r.answeredAt, planInput: r.planInput, generation: r.generation, progress: r.progress },
      };
    }
  }
}

/** Mensagens curtas para a tela (sem detalhe técnico). */
export const REJECTION_MESSAGE: Record<DaniRejection | "indisponivel" | "conflito" | "sessao" | "reiniciada" | "aviso", string> = {
  invalido: "Não foi possível salvar essa resposta. Confira e tente de novo.",
  incompleto: "Faltam respostas para montar o seu plano.",
  "plano-gerado": "Seu plano já foi montado com as suas respostas.",
  "sem-plano": "Seu plano ainda não foi montado.",
  "video-fora-de-ordem": "Assista os vídeos na ordem.",
  "video-nao-confirmado": "Não conseguimos confirmar que o vídeo terminou. Assista até o fim.",
  motor: "Não conseguimos montar o seu plano. Tente de novo.",
  "boas-vindas-pendentes": "Assista os vídeos e se apresente na tribo para abrir o seu plano.",
  "card-fora-do-plano": "Essa etapa não faz parte do seu plano.",
  "valor-desatualizado": "Este campo foi alterado em outro aparelho. Mostramos a versão mais recente.",
  "so-teste": "Este atalho só existe no modo de teste autorizado pela equipe.",
  indisponivel: "Não conseguimos salvar agora. Nada foi perdido: tente de novo em instantes.",
  conflito: "Suas respostas foram atualizadas em outro aparelho. Mostramos a versão mais recente.",
  sessao: "Sua sessão expirou. Entre de novo.",
  reiniciada: "Sua jornada foi reiniciada pela equipe. Recarregue a página para começar de novo.",
  aviso: "Leia e confirme o aviso de uso de dados para continuar.",
};

/** Época conhecida pela tela (número de reinícios). Ausente/inválida = 0 (tela antiga, antes de qualquer reinício). */
export const parseEpoch = (v: unknown): number => (typeof v === "number" && Number.isInteger(v) && v >= 0 && v < 1_000_000 ? v : 0);
