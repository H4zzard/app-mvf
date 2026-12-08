/**
 * Regras da triagem: aplicabilidade, validação, telas, progresso e rascunho.
 * Puro e determinístico (sem React, rede ou relógio).
 */
import {
  ALL_FIELDS,
  CONDITIONAL_FIELDS,
  NAME_MAX,
  QUESTIONS,
  getField,
  type FieldDef,
  type FieldId,
  type MainQuestion,
  type MultiField,
  type QuestionId,
  type TriagemAnswers,
} from "./questions.ts";

/* ------------------------------------------------------------------ */
/* Aplicabilidade                                                      */
/* ------------------------------------------------------------------ */

export type Applicability = { applies: true } | { applies: false; reason: string };

export function applicability(id: FieldId, answers: TriagemAnswers): Applicability {
  const f = getField(id);
  const reason = f.notApplicableWhen?.(answers) ?? null;
  return reason ? { applies: false, reason } : { applies: true };
}

export const isApplicable = (id: FieldId, answers: TriagemAnswers) => applicability(id, answers).applies;

/* ------------------------------------------------------------------ */
/* WhatsApp (nacional e internacional)                                 */
/* ------------------------------------------------------------------ */

export type PhoneResult = { ok: true; e164: string } | { ok: false; message: string };

/**
 * Aceita número brasileiro com DDD (10 ou 11 dígitos, com ou sem +55) e números de outros
 * países no formato internacional (+ código do país, 8 a 15 dígitos no total, padrão E.164).
 * Não valida operadora nem envia nada ao WhatsApp.
 */
export function normalizeWhatsapp(raw: string): PhoneResult {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: false, message: "Informe o seu número de WhatsApp." };
  if (/[^\d\s()+.-]/.test(trimmed)) return { ok: false, message: "Use só números (e + para o código do país)." };
  const international = trimmed.startsWith("+") || trimmed.startsWith("00");
  const digits = trimmed.replace(/\D/g, "").replace(/^00/, "");
  if (international) {
    if (digits.startsWith("55")) return brazilian(digits.slice(2));
    if (digits.length < 8 || digits.length > 15 || digits.startsWith("0")) {
      return { ok: false, message: "Confira o número com o código do país (ex.: +351 912 345 678)." };
    }
    return { ok: true, e164: `+${digits}` };
  }
  return brazilian(digits);
}

function brazilian(national: string): PhoneResult {
  const invalid: PhoneResult = {
    ok: false,
    message: "Confira o número com DDD (ex.: 11 91234-5678). Se não for do Brasil, comece com + e o código do país.",
  };
  if (national.length !== 10 && national.length !== 11) return invalid;
  const ddd = Number(national.slice(0, 2));
  if (ddd < 11 || national[0] === "0" || national[1] === "0") return invalid;
  if (national.length === 11 && national[2] !== "9") return invalid;
  return { ok: true, e164: `+55${national}` };
}

/* ------------------------------------------------------------------ */
/* Validação                                                           */
/* ------------------------------------------------------------------ */

const NAME_PATTERN = /^[\p{L}\p{M}]+(?:[ '’.-][\p{L}\p{M}]+)*\.?$/u;

export function cleanText(value: string): string {
  return value.trim().replace(/\s+/g, " ");
}

export function validateName(value: unknown): string | null {
  if (typeof value !== "string" || !cleanText(value)) return "Conte como podemos te chamar.";
  const name = cleanText(value);
  if (name.length > NAME_MAX) return `Use até ${NAME_MAX} caracteres.`;
  if (!NAME_PATTERN.test(name)) return "Use só letras (pode ter espaço, hífen ou apóstrofo).";
  return null;
}

/**
 * Mensagem de erro do campo, ou `null` se válido. Campo que NÃO se aplica é sempre válido
 * (nunca é exigido nem usado).
 */
export function validateField(id: FieldId, answers: TriagemAnswers): string | null {
  if (!isApplicable(id, answers)) return null;
  const f = getField(id);
  const value = answers[id];
  if (id === "nome") return validateName(value);
  switch (f.kind) {
    case "text": {
      if (typeof value !== "string" || !cleanText(value)) return "Escreva a sua resposta para continuar.";
      if (cleanText(value).length > f.maxLength) return `Use até ${f.maxLength} caracteres.`;
      return null;
    }
    case "phone": {
      if (typeof value !== "string") return "Informe o seu número de WhatsApp.";
      const phone = normalizeWhatsapp(value);
      return phone.ok ? null : phone.message;
    }
    case "single":
      if (value === undefined || value === "") return "Escolha uma opção para continuar.";
      return typeof value === "string" && f.options.some((o) => o.value === value) ? null : "Opção inválida.";
    case "multi": {
      if (!Array.isArray(value) || value.length < f.min) return f.min === 1 ? "Escolha pelo menos uma opção." : `Escolha pelo menos ${f.min}.`;
      if (new Set(value).size !== value.length) return "Opção repetida.";
      if (!value.every((v) => f.options.some((o) => o.value === v))) return "Opção inválida.";
      if (value.length > f.max) return `Escolha no máximo ${f.max}.`;
      return null;
    }
  }
}

/** Marca/desmarca uma opção de múltipla escolha sem passar do máximo. */
export function toggleMulti(field: MultiField, current: readonly string[], value: string): string[] {
  if (current.includes(value)) return current.filter((v) => v !== value);
  if (!field.options.some((o) => o.value === value)) return [...current];
  if (current.length >= field.max) return [...current];
  return [...current, value];
}

/* ------------------------------------------------------------------ */
/* Telas e progresso                                                   */
/* ------------------------------------------------------------------ */

export interface QuestionScreen {
  question: MainQuestion;
  /** Campos condicionais aplicáveis, mostrados na mesma tela. */
  followUps: FieldId[];
}

/** Telas aplicáveis, na ordem do formulário. Perguntas puladas não geram tela. */
export function questionScreens(answers: TriagemAnswers): QuestionScreen[] {
  return QUESTIONS.filter((q) => isApplicable(q.id, answers)).map((q) => ({
    question: q,
    followUps: q.followUps.filter((c) => isApplicable(c, answers)),
  }));
}

/** A tela está completa quando a pergunta e os condicionais aplicáveis são válidos. */
export function screenErrors(screen: QuestionScreen, answers: TriagemAnswers): { field: FieldId; message: string }[] {
  return [screen.question.id, ...screen.followUps]
    .map((field) => ({ field, message: validateField(field, answers) }))
    .filter((e): e is { field: FieldId; message: string } => e.message !== null);
}

export interface TriagemProgress {
  /** Perguntas principais aplicáveis e respondidas de forma válida. */
  answered: number;
  /** Perguntas principais aplicáveis (puladas não contam). */
  total: number;
}

export function progress(answers: TriagemAnswers): TriagemProgress {
  const screens = questionScreens(answers);
  return {
    answered: screens.filter((s) => screenErrors(s, answers).length === 0).length,
    total: screens.length,
  };
}

/* ------------------------------------------------------------------ */
/* Rascunho                                                            */
/* ------------------------------------------------------------------ */

/**
 * Define uma resposta SEM apagar as outras. Respostas que deixam de se aplicar (ex.: 15–17 ao
 * trocar para 100% IA) ficam guardadas como rascunho — nunca entram no plano enquanto
 * inaplicáveis — e voltam a aparecer preenchidas se a condição voltar.
 */
export function setAnswer(answers: TriagemAnswers, id: FieldId, value: string | string[] | undefined): TriagemAnswers {
  const next = { ...answers };
  if (value === undefined || (typeof value === "string" && value === "") || (Array.isArray(value) && value.length === 0)) {
    delete next[id];
  } else {
    next[id] = Array.isArray(value) ? [...value] : value;
  }
  return next;
}

/**
 * Rascunho vindo de fora (memória, futuro banco): mantém só campos conhecidos com tipo e opção
 * válidos. Nunca lança. Não exige aplicabilidade (rascunho inaplicável é guardado, não usado).
 */
export function sanitizeTriagemDraft(raw: unknown): TriagemAnswers {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const input = raw as Record<string, unknown>;
  const out: TriagemAnswers = {};
  for (const f of ALL_FIELDS) {
    const v = input[f.id];
    if (v === undefined || v === null) continue;
    if (fieldShapeOk(f, v)) out[f.id] = Array.isArray(v) ? [...(v as string[])] : (v as string);
  }
  return out;
}

function fieldShapeOk(f: FieldDef, v: unknown): boolean {
  if (f.kind === "text") return typeof v === "string" && v.length <= f.maxLength * 2 && cleanText(v) !== "";
  if (f.kind === "phone") return typeof v === "string" && v.length <= 32 && v.trim() !== "";
  if (f.kind === "single") return typeof v === "string" && f.options.some((o) => o.value === v);
  return (
    Array.isArray(v) &&
    v.length > 0 &&
    v.length <= f.max &&
    new Set(v).size === v.length &&
    v.every((x) => typeof x === "string" && f.options.some((o) => o.value === x))
  );
}

/** Rótulo legível de uma resposta (resumo/revisão). */
export function answerLabel(id: FieldId, answers: TriagemAnswers): string {
  const f = getField(id);
  const v = answers[id];
  if (v === undefined) return "Sem resposta";
  if (f.kind === "phone" && typeof v === "string") {
    const phone = normalizeWhatsapp(v);
    return phone.ok ? phone.e164 : cleanText(v);
  }
  if (f.kind === "text" || f.kind === "phone") return typeof v === "string" ? cleanText(v) : "Sem resposta";
  const values = Array.isArray(v) ? v : [v];
  return values.map((x) => f.options.find((o) => o.value === x)?.label ?? x).join(", ");
}

export const MAIN_QUESTION_IDS: readonly QuestionId[] = QUESTIONS.map((q) => q.id);
export const CONDITIONAL_FIELD_IDS = CONDITIONAL_FIELDS.map((c) => c.id);
