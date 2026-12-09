/**
 * Kit do perfil (Etapa 03): modelos de @, modelos de bio, prompt da personagem e o mapa da
 * conferência “Está certo / Ajustar”. PURO e determinístico: sem IA, sem rede, sem `Date`.
 *
 * - Modelos de @ (p. 8) e de bio (p. 9) são ALTERNATIVAS, nunca tarefas.
 * - Escolher, editar, salvar ou copiar NÃO conclui tarefa: só “Já fiz” / “Está certo”.
 * - O app não verifica disponibilidade de @ nem regras do TikTok.
 */
import { AVATAR_HAIR_OPTIONS, AVATAR_PROMPT_TEMPLATE, BIO_MODELS, HANDLE_MODELS, getBlock, taskIdOf } from "./catalog.ts";
import type { BlockId } from "./types.ts";

/* ------------------------------- @ ------------------------------- */

/** Limite técnico do app para o @ (o mesmo da triagem). Não é regra do TikTok. */
export const HANDLE_TEMPLATE_MAX = 30;

/** Minúsculas, sem acento, só letras e números (base dos modelos). */
export function handleSlug(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

/** Nome do perfil → partes do @: primeira palavra = nome; o resto = sobrenome. */
export function handleParts(fullName: string): { nome: string; sobrenome: string } {
  const words = fullName.trim().split(/\s+/).filter(Boolean);
  return { nome: handleSlug(words[0] ?? ""), sobrenome: handleSlug(words.slice(1).join("")) };
}

export interface HandleSuggestion {
  /** Modelo oficial, ex.: “@nome.dicas”. */
  model: string;
  /** @ preenchido SEM o “@”, ou null quando falta dado. */
  handle: string | null;
  missing: "nome" | "sobrenome" | null;
}

/** Preenche os 8 modelos oficiais com o nome (e o sobrenome, quando o modelo pede). */
export function handleSuggestions(fullName: string): HandleSuggestion[] {
  const { nome, sobrenome } = handleParts(fullName);
  return HANDLE_MODELS.map((model) => {
    const base = model.slice(1);
    const needsSurname = base.includes("sobrenome");
    if (!nome) return { model, handle: null, missing: "nome" };
    if (needsSurname && !sobrenome) return { model, handle: null, missing: "sobrenome" };
    const filled = base.replace("sobrenome", "\u0001").replace("nome", nome).replace("\u0001", sobrenome);
    return { model, handle: filled.replace(/[^a-z0-9._]/g, "").slice(0, HANDLE_TEMPLATE_MAX), missing: null };
  });
}

/* ------------------------------ Bio ------------------------------ */

export interface BioModel {
  id: `bio-${number}`;
  /** Número do modelo no PDF (1–10). */
  number: number;
  text: string;
}

/** Os 10 modelos oficiais (p. 9), IDs estáveis `bio-1` … `bio-10`. Fonte: `BIO_MODELS` no catálogo. */
export const BIO_MODEL_OPTIONS: readonly BioModel[] = BIO_MODELS.map((text, i) => ({ id: `bio-${i + 1}` as const, number: i + 1, text }));

export const bioModelById = (id: string | null) => BIO_MODEL_OPTIONS.find((m) => m.id === id) ?? null;

/**
 * Limite de caracteres da bio. `null` = nenhum limite metodológico aprovado (o app só conta os
 * caracteres; não inventa a regra do TikTok). Configurável quando a equipe aprovar.
 */
export const BIO_CHAR_LIMIT: number | null = null;

/** Contagem por caractere visível (emoji conta 1, não 2). */
export function bioLength(text: string): number {
  return [...new Intl.Segmenter("pt-BR", { granularity: "grapheme" }).segment(text)].length;
}

/** O texto atual foi editado em relação ao modelo escolhido? (trocar de modelo pede confirmação) */
export function bioEdited(text: string, modelId: string | null): boolean {
  const m = bioModelById(modelId);
  return text.trim() !== "" && (!m || text.trim() !== m.text);
}

/* ------------------------- Foto (100% IA) ------------------------- */

export type AvatarHair = (typeof AVATAR_HAIR_OPTIONS)[number];

/** Prompt oficial com o cabelo escolhido. Interpolação determinística (sem IA). */
export function avatarPrompt(hair: AvatarHair): string {
  return AVATAR_PROMPT_TEMPLATE.replace("{cabelo}", hair);
}

/* ------------------- Conferência “Está certo / Ajustar” ------------------- */

export type ReviewPart = "foto" | "nome" | "arroba" | "bio";

export const REVIEW_PARTS: readonly ReviewPart[] = ["foto", "nome", "arroba", "bio"];

/** “Ajustar” abre o bloco correspondente (p. 8). */
export const REVIEW_TARGET_BLOCK: Readonly<Record<ReviewPart, BlockId>> = { foto: "B04", nome: "B05", arroba: "B05", bio: "B06" };

/**
 * Tarefas CANÔNICAS que “Está certo” conclui (p. 8: marca o B04, o B05 — nome e @ separados — ou o
 * B06). Variante pelo perfil: foto real ≠ foto de personagem; nome dela ≠ nome da personagem.
 */
export function reviewTaskIds(part: ReviewPart, aiProfile: boolean): string[] {
  switch (part) {
    case "foto":
      return (aiProfile ? ["ia-1", "ia-2", "ia-3"] : ["img-1", "img-2"]).map((k) => taskIdOf("B04", k));
    case "nome":
      return [taskIdOf("B05", aiProfile ? "nome-ia" : "nome-img")];
    case "arroba":
      return [taskIdOf("B05", "arroba")];
    case "bio":
      return [taskIdOf("B06", "1")];
  }
}

/** Exemplos certo × errado da conferência (p. 7–8), lidos da tabela do B03 no catálogo (fonte única). */
export const REVIEW_EXAMPLES: Readonly<Record<ReviewPart | "foto_ia", { label: string; certo: string; errado: string }>> = (() => {
  const table = getBlock("B03").items.find((it) => it.key === "tabela-certo-errado")?.table;
  if (!table || table.rows.length !== 5) throw new Error("Tabela certo × errado do B03 ausente.");
  const row = (i: number, label: string) => ({ label, certo: table.rows[i][1], errado: table.rows[i][2] });
  return { foto: row(0, "Foto"), foto_ia: row(1, "Foto"), nome: row(2, "Nome"), arroba: row(3, "@"), bio: row(4, "Bio") };
})();

/* ------------- Textos por variante (fonte: catálogo; usados também na triagem) ------------- */

/** Itens de um bloco do kit (B04/B05/B06) para a variante do perfil, direto do catálogo. */
export function kitItems(blockId: "B04" | "B05" | "B06", aiProfile: boolean) {
  return getBlock(blockId).items.filter((it) => !it.when || it.when === (aiProfile ? "ia" : "imagem"));
}
