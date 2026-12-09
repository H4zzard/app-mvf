/**
 * Estruturação guiada da conta (PDF p. 2 e 7–9): Foto de perfil, Nome e @, Bio magnética.
 *
 * ETAPA 01 = só estrutura, estado e contrato. Exemplos certo/errado, modelos de bio, edição e
 * cópia (blocos B03 a B06) entram na Etapa 03. Passar pela tela NÃO conclui nada: só a
 * declaração da aluna (“Já fiz”) ou a conferência (“Está certo”) contam — e quem transforma
 * isso em tarefa concluída é o motor do plano (Etapa 02).
 */
import { cleanText, validateName } from "./rules.ts";

export type SetupStepId = "foto" | "nome_arroba" | "bio";

export const SETUP_STEPS: readonly { id: SetupStepId; title: string; block: "B04" | "B05" | "B06" }[] = [
  { id: "foto", title: "Foto de perfil", block: "B04" },
  { id: "nome_arroba", title: "Nome e @", block: "B05" },
  { id: "bio", title: "Bio magnética", block: "B06" },
];

/** Botões de cada passo (p. 2): “Já fiz” / “Fazer depois”. */
export type Declaration = "pendente" | "ja_fiz" | "fazer_depois";
/** Conferência com os exemplos (p. 7–8): “Está certo” / “Ajustar”. Usada a partir da Etapa 03. */
export type Review = "nao_conferido" | "esta_certo" | "ajustar";

export interface AccountSetupState {
  foto: { declaration: Declaration; review: Review };
  /** Nome e @ são conferidos SEPARADAMENTE; o B05 só conta com os dois certos (p. 8). */
  nome_arroba: { declaration: Declaration; nameReview: Review; handleReview: Review };
  bio: { declaration: Declaration; review: Review };
  fields: {
    /** Nome do perfil (o dela; no 100% IA, o da personagem). */
    profileName: string;
    /** @ que ela já tem ou escolheu, sem o “@”. */
    handle: string;
    handleOrigin: "existente" | "escolhido" | null;
    /** Só no perfil 100% IA. */
    characterName: string;
    /** Modelo de bio escolhido (os modelos oficiais entram na Etapa 03). */
    bioModelId: string | null;
    bioText: string;
  };
}

export const EMPTY_ACCOUNT_SETUP: AccountSetupState = {
  foto: { declaration: "pendente", review: "nao_conferido" },
  nome_arroba: { declaration: "pendente", nameReview: "nao_conferido", handleReview: "nao_conferido" },
  bio: { declaration: "pendente", review: "nao_conferido" },
  fields: { profileName: "", handle: "", handleOrigin: null, characterName: "", bioModelId: null, bioText: "" },
};

/** Limite técnico do app (não é regra do TikTok): letras, números, ponto e sublinhado. */
export const HANDLE_MAX = 30;

export function normalizeHandle(raw: string): string {
  return raw.trim().replace(/^@+/, "");
}

export function validateHandle(raw: string): string | null {
  const h = normalizeHandle(raw);
  if (!h) return "Informe o @.";
  if (h.length > HANDLE_MAX) return `Use até ${HANDLE_MAX} caracteres.`;
  if (!/^[A-Za-z0-9._]+$/.test(h)) return "Use só letras sem acento, números, ponto ou sublinhado.";
  return null;
}

export type SetupStepStatus = "pendente" | "fazer_depois" | "ajustar" | "concluido";

/**
 * Situação de um passo. “Concluído” só por ação explícita da aluna:
 * - Foto e Bio: “Já fiz” ou “Está certo”.
 * - Nome e @: nome E @ válidos, cada um confirmado separadamente (“Está certo” nos dois), ou
 *   “Já fiz” com os dois informados e válidos.
 */
export function stepStatus(state: AccountSetupState, id: SetupStepId): SetupStepStatus {
  if (id === "nome_arroba") {
    const s = state.nome_arroba;
    const nameOk = validateName(state.fields.profileName) === null;
    const handleOk = validateHandle(state.fields.handle) === null;
    if (s.nameReview === "esta_certo" && s.handleReview === "esta_certo" && nameOk && handleOk) return "concluido";
    if (s.declaration === "ja_fiz" && nameOk && handleOk) return "concluido";
    if (s.nameReview === "ajustar" || s.handleReview === "ajustar") return "ajustar";
    return s.declaration === "fazer_depois" ? "fazer_depois" : "pendente";
  }
  const s = state[id];
  if (s.review === "esta_certo" || s.declaration === "ja_fiz") return "concluido";
  if (s.review === "ajustar") return "ajustar";
  return s.declaration === "fazer_depois" ? "fazer_depois" : "pendente";
}

/**
 * Nome e @ confirmados SEPARADAMENTE (p. 8): o dado precisa estar válido e a aluna precisa ter
 * tocado em “Está certo” nele (ou “Já fiz” no passo, que exige os dois válidos).
 */
export function partConfirmed(state: AccountSetupState, part: "nome" | "arroba"): boolean {
  const s = state.nome_arroba;
  if (part === "nome") return validateName(state.fields.profileName) === null && (s.nameReview === "esta_certo" || s.declaration === "ja_fiz");
  return validateHandle(state.fields.handle) === null && (s.handleReview === "esta_certo" || s.declaration === "ja_fiz");
}

export type SetupAction =
  | { type: "declare"; step: SetupStepId; declaration: Declaration }
  | { type: "review"; step: "foto" | "bio"; review: Review }
  | { type: "review-name"; review: Review }
  | { type: "review-handle"; review: Review }
  | { type: "field"; field: "profileName" | "handle" | "characterName" | "bioText"; value: string }
  | { type: "bio-model"; modelId: string | null; text: string }
  | { type: "handle-origin"; origin: "existente" | "escolhido" | null };

export function reduceAccountSetup(state: AccountSetupState, action: SetupAction): AccountSetupState {
  switch (action.type) {
    case "declare": {
      if (action.step === "nome_arroba" && action.declaration === "ja_fiz") {
        // “Já fiz” no Nome e @ exige os dois dados válidos.
        if (validateName(state.fields.profileName) !== null || validateHandle(state.fields.handle) !== null) return state;
      }
      return { ...state, [action.step]: { ...state[action.step], declaration: action.declaration } };
    }
    case "review":
      return { ...state, [action.step]: { ...state[action.step], review: action.review } };
    case "review-name":
      return { ...state, nome_arroba: { ...state.nome_arroba, nameReview: action.review } };
    case "review-handle":
      return { ...state, nome_arroba: { ...state.nome_arroba, handleReview: action.review } };
    case "field": {
      const value = action.field === "handle" ? normalizeHandle(action.value).slice(0, HANDLE_MAX) : action.value.slice(0, 160);
      const next = { ...state, fields: { ...state.fields, [action.field]: value } };
      // Mudou o nome ou o @ depois de confirmar: a confirmação daquele dado volta a pendente.
      if (action.field === "profileName" && state.fields.profileName !== value && state.nome_arroba.nameReview === "esta_certo") {
        next.nome_arroba = { ...next.nome_arroba, nameReview: "nao_conferido" };
      }
      if (action.field === "handle" && state.fields.handle !== value && state.nome_arroba.handleReview === "esta_certo") {
        next.nome_arroba = { ...next.nome_arroba, handleReview: "nao_conferido" };
      }
      return next;
    }
    case "bio-model":
      // Escolher/salvar um modelo de bio NÃO conclui o passo (só “Já fiz” / “Está certo”).
      return { ...state, fields: { ...state.fields, bioModelId: action.modelId, bioText: action.text.slice(0, 160) } };
    case "handle-origin":
      return { ...state, fields: { ...state.fields, handleOrigin: action.origin } };
  }
}

/** Versão limpa dos campos para o contrato (sem espaços extras). */
export function setupFieldsForPlan(state: AccountSetupState) {
  return {
    profileName: cleanText(state.fields.profileName) || null,
    handle: normalizeHandle(state.fields.handle) || null,
    handleOrigin: state.fields.handleOrigin,
    characterName: cleanText(state.fields.characterName) || null,
    bioModelId: state.fields.bioModelId,
    bioText: cleanText(state.fields.bioText) || null,
  };
}
