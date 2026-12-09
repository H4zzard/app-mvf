/**
 * Fluxo do primeiro acesso (PDF p. 1–2): vídeo de boas-vindas → vídeo da Tribo → “Agora vamos
 * montar o seu plano” → Blocos 1, 2 e 3 → estruturação da conta → Blocos 4 e 5 → revisão →
 * entrega ao motor (Etapa 02).
 *
 * Estado ÚNICO da triagem (redutor puro). Na demo vive em memória e some ao recarregar; a
 * persistência real é da Etapa 06. Datas chegam de fora (ações), nunca de `Date` aqui.
 */
import { FIRST_ACCESS_VIDEOS, firstAccessVideo, PRIVACY_NOTICE, type FirstAccessVideoId } from "../../config/primeiro-acesso.ts";
import { EMPTY_ACCOUNT_SETUP, reduceAccountSetup, type AccountSetupState, type SetupAction } from "./account-setup.ts";
import { buildSubmission, type TriagemSubmission } from "./contract.ts";
import { QUESTIONS, TRIAGEM_VERSION, type BlockId, type FieldId, type QuestionId, type TriagemAnswers } from "./questions.ts";
import { isApplicable, questionScreens, screenErrors, setAnswer } from "./rules.ts";

export type FlowStepId =
  | "video_boas_vindas"
  | "video_tribo"
  | "intro_plano"
  | `pergunta:${QuestionId}`
  | "estrutura_conta"
  | "revisao"
  | "concluida";

export type VideoStatus = "pendente" | "assistido" | "simulado";

export interface FirstAccessState {
  version: typeof TRIAGEM_VERSION;
  videos: Record<FirstAccessVideoId, VideoStatus>;
  /** Aceite do aviso de uso de dados (versão do texto + quando). */
  consent: { noticeVersion: string; acceptedAt: string } | null;
  answers: TriagemAnswers;
  setup: AccountSetupState;
  cursor: FlowStepId;
  /** Editando a partir da revisão: “Continuar” volta para lá. */
  editingFromReview: boolean;
  /**
   * `triagem_concluida_dev`: respostas validadas e entregues ao contrato. ESTADO INTERMEDIÁRIO
   * do desenvolvimento — não existe plano novo até a Etapa 02.
   */
  status: "em_andamento" | "triagem_concluida_dev";
  submission: (TriagemSubmission & { submittedAt: string }) | null;
}

export function initialFirstAccessState(prefill?: { nome?: string | null }): FirstAccessState {
  const answers: TriagemAnswers = {};
  // Sugestão EDITÁVEL (ex.: nome da conta). Nunca enviada sem a aluna ver e confirmar.
  if (prefill?.nome?.trim()) answers.nome = prefill.nome.trim().slice(0, 40);
  return {
    version: TRIAGEM_VERSION,
    videos: { boas_vindas: "pendente", tribo: "pendente" },
    consent: null,
    answers,
    setup: EMPTY_ACCOUNT_SETUP,
    cursor: "video_boas_vindas",
    editingFromReview: false,
    status: "em_andamento",
    submission: null,
  };
}

const BEFORE_SETUP: BlockId[] = ["sobre_voce", "seu_momento", "seu_perfil"];

/** Ordem oficial das telas, recalculada a cada resposta (perguntas puladas não entram). */
export function buildFlow(answers: TriagemAnswers): FlowStepId[] {
  const screens = questionScreens(answers);
  const q = (blocks: BlockId[]) => screens.filter((s) => blocks.includes(s.question.block)).map((s) => `pergunta:${s.question.id}` as const);
  return [
    "video_boas_vindas",
    "video_tribo",
    "intro_plano",
    ...q(BEFORE_SETUP),
    "estrutura_conta",
    ...q(["produtos", "rotina_meta"]),
    "revisao",
  ];
}

export const questionIdOf = (step: FlowStepId): QuestionId | null =>
  step.startsWith("pergunta:") ? (step.slice("pergunta:".length) as QuestionId) : null;

export function videoIdOf(step: FlowStepId): FirstAccessVideoId | null {
  return step === "video_boas_vindas" ? "boas_vindas" : step === "video_tribo" ? "tribo" : null;
}

/** Motivo pelo qual não dá para avançar desta tela, ou `null`. */
/**
 * Regra de avanço numa tela de vídeo (D166).
 * - Vídeo SEM mídia cadastrada (`source: null`): a aluna continua normalmente. O status fica
 *   “pendente” (nunca vira “assistido” sozinho) e a tela de vídeo continua no fluxo, pronta para
 *   quando a mídia for cadastrada.
 * - Vídeo COM mídia: vale a regra configurada (`livre` ou `ate_o_fim`).
 */
export function videoBlockReason(cfg: { source: unknown; completion: string }, status: VideoStatus): string | null {
  if (!cfg.source) return null;
  if (status === "simulado") return null;
  if (cfg.completion === "ate_o_fim" && status !== "assistido") return "Assista até o final para continuar.";
  return null;
}

export function blockReason(state: FirstAccessState, step: FlowStepId = state.cursor): string | null {
  const video = videoIdOf(step);
  if (video) return videoBlockReason(firstAccessVideo(video), state.videos[video]);
  if (step === "intro_plano") return state.consent ? null : "Para continuar, confirme que leu como usamos as suas respostas.";
  const qid = questionIdOf(step);
  if (qid) {
    const screen = questionScreens(state.answers).find((s) => s.question.id === qid);
    if (!screen) return null;
    return screenErrors(screen, state.answers)[0]?.message ?? null;
  }
  return null;
}

export type FirstAccessAction =
  | { type: "video"; video: FirstAccessVideoId; status: VideoStatus }
  | { type: "consent"; accepted: boolean; at: string }
  | { type: "answer"; field: FieldId; value: string | string[] | undefined }
  | { type: "setup"; action: SetupAction }
  | { type: "next" }
  | { type: "back" }
  | { type: "edit"; question: QuestionId }
  | { type: "submit"; at: string }
  | { type: "reopen" };

export function reduceFirstAccess(state: FirstAccessState, action: FirstAccessAction): FirstAccessState {
  switch (action.type) {
    case "video":
      return { ...state, videos: { ...state.videos, [action.video]: action.status } };
    case "consent":
      return { ...state, consent: action.accepted ? { noticeVersion: PRIVACY_NOTICE.version, acceptedAt: action.at } : null };
    case "answer":
      return invalidateSubmission({ ...state, answers: setAnswer(state.answers, action.field, action.value) });
    case "setup":
      return invalidateSubmission({ ...state, setup: reduceAccountSetup(state.setup, action.action) });
    case "next": {
      if (state.cursor === "concluida" || blockReason(state) !== null) return state;
      const flow = buildFlow(state.answers);
      const at = flow.indexOf(state.cursor);
      if (state.editingFromReview) {
        // Volta para a revisão, passando antes por telas novas que ficaram pendentes.
        const pending = flow.slice(at + 1).find((s) => s !== "revisao" && questionIdOf(s) !== null && blockReason(state, s) !== null);
        return { ...state, cursor: pending ?? "revisao", editingFromReview: pending !== undefined };
      }
      const next = flow[at + 1];
      return next ? { ...state, cursor: next } : state;
    }
    case "back": {
      if (state.cursor === "concluida") return state;
      const flow = buildFlow(state.answers);
      const at = flow.indexOf(state.cursor);
      return at > 0 ? { ...state, cursor: flow[at - 1], editingFromReview: false } : state;
    }
    case "edit": {
      if (!isApplicable(action.question, state.answers)) return state;
      return { ...state, cursor: `pergunta:${action.question}`, editingFromReview: true, status: "em_andamento" };
    }
    case "submit": {
      if (state.cursor !== "revisao" || !state.consent) return state;
      const result = buildSubmission(state.answers, state.setup);
      if (!result.ok) return state;
      return { ...state, status: "triagem_concluida_dev", cursor: "concluida", submission: { ...result.submission, submittedAt: action.at } };
    }
    case "reopen":
      return { ...state, cursor: "revisao", status: "em_andamento", editingFromReview: false };
  }
}

/** Alterou respostas depois de concluir? A entrega anterior deixa de valer (precisa reenviar). */
function invalidateSubmission(state: FirstAccessState): FirstAccessState {
  return state.submission ? { ...state, submission: null, status: "em_andamento" } : state;
}

/** Indicador discreto: bloco atual e passo entre as perguntas aplicáveis. */
export function stepPosition(state: FirstAccessState): { block: BlockId | null; index: number; total: number } {
  const screens = questionScreens(state.answers);
  const qid = questionIdOf(state.cursor);
  const idx = qid ? screens.findIndex((s) => s.question.id === qid) : -1;
  const block = qid ? (QUESTIONS.find((q) => q.id === qid)?.block ?? null) : null;
  return { block, index: idx + 1, total: screens.length };
}

export const FLOW_VIDEO_ORDER: readonly FirstAccessVideoId[] = FIRST_ACCESS_VIDEOS.map((v) => v.id);
