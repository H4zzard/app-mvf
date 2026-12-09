/**
 * Camada EDITORIAL da metodologia MVF SCALE (Etapa 06, Marco 06.4). Puro (imports relativos `.ts`).
 *
 * Separa TEXTO (editável pela equipe) de REGRA (estrutura, condições, IDs — só no código, com teste):
 * - edita só `title` de bloco e `text`/`group` de item, pela chave estável (`B04` ou `B04:foto`);
 * - nunca cria nem remove bloco/item, nunca muda condição, tipo, tabela, opções ou ID;
 * - texto puro: sem HTML, sem link (aulas e materiais vêm das referências estruturadas), sem controle;
 * - marcadores (`{nome}`, `{dia}`, `{horas}`, `{quais}`) precisam continuar os mesmos;
 * - só vale quando `status = "publicado"` E `basedOn` = versão atual da metodologia. Determinístico.
 * Fluxo: rascunho → em_revisao → aprovado → publicado (versão sobe a cada publicação). Ver docs/SCALE_GESTAO.md.
 */
import type { BlockDef, BlockId } from "./types.ts";

export const EDITORIAL_STATUSES = ["rascunho", "em_revisao", "aprovado", "publicado"] as const;
export type EditorialStatus = (typeof EDITORIAL_STATUSES)[number];
export const EDITORIAL_LIMITS = { title: 120, text: 700, group: 120 } as const;

export interface EditorialPatch {
  title?: string;
  text?: string;
  group?: string;
}

export interface EditorialFile {
  schema: 1;
  version: number;
  status: EditorialStatus;
  basedOn: string;
  updatedAt: string | null;
  approvedBy: string | null;
  texts: Record<string, EditorialPatch>;
}

const PLACEHOLDER = /\{[a-z]+\}/g;
const placeholders = (s: string) => [...(s.match(PLACEHOLDER) ?? [])].sort().join(",");

/** Problemas de um texto editorial (vazio = ok). */
export function textProblems(value: string, max: number): string[] {
  const out: string[] = [];
  if (!value.trim()) out.push("texto vazio");
  if (value.length > max) out.push(`mais de ${max} caracteres`);
  if (/[<>]/.test(value)) out.push("HTML não é permitido");
  if (/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(value)) out.push("caractere de controle");
  if (/(https?:|www\.|javascript:|data:|mailto:)/i.test(value)) out.push("link não é permitido (use as referências de aula/material)");
  if (/\]\(/.test(value)) out.push("link em markdown não é permitido");
  return out;
}

export type EditorialCheck = { ok: true; file: EditorialFile } | { ok: false; errors: string[] };

/** Valida o arquivo contra o catálogo ESTRUTURAL atual. */
export function parseEditorial(raw: unknown, blocks: readonly BlockDef[], methodologyVersion: string): EditorialCheck {
  const errors: string[] = [];
  const o = (typeof raw === "object" && raw !== null ? raw : {}) as Record<string, unknown>;
  if (o.schema !== 1) errors.push("schema deve ser 1");
  if (!Number.isInteger(o.version) || (o.version as number) < 0) errors.push("version inválida");
  if (!(EDITORIAL_STATUSES as readonly unknown[]).includes(o.status)) errors.push("status inválido");
  if (o.basedOn !== methodologyVersion) errors.push(`basedOn deve ser ${methodologyVersion}`);
  if (o.status === "publicado" && (typeof o.approvedBy !== "string" || !o.approvedBy.trim())) errors.push("publicado exige approvedBy");
  const texts = (typeof o.texts === "object" && o.texts !== null && !Array.isArray(o.texts) ? o.texts : null) as Record<string, unknown> | null;
  if (!texts) errors.push("texts deve ser um objeto");
  for (const [key, patch] of Object.entries(texts ?? {})) {
    const [blockId, itemKey, extra] = key.split(":");
    const block = blocks.find((b) => b.id === (blockId as BlockId));
    if (!block || extra !== undefined) {
      errors.push(`${key}: chave desconhecida`);
      continue;
    }
    const p = (typeof patch === "object" && patch !== null ? patch : {}) as Record<string, unknown>;
    const allowed = itemKey === undefined ? ["title"] : ["text", "group"];
    for (const field of Object.keys(p)) if (!allowed.includes(field)) errors.push(`${key}.${field}: campo não editável`);
    if (itemKey === undefined) {
      if (p.title !== undefined) {
        if (typeof p.title !== "string") errors.push(`${key}.title: precisa ser texto`);
        else errors.push(...textProblems(p.title, EDITORIAL_LIMITS.title).map((e) => `${key}.title: ${e}`));
      }
      continue;
    }
    const item = block.items.find((i) => i.key === itemKey);
    if (!item) {
      errors.push(`${key}: item desconhecido`);
      continue;
    }
    if (p.text !== undefined) {
      if (typeof p.text !== "string") errors.push(`${key}.text: precisa ser texto`);
      else {
        errors.push(...textProblems(p.text, EDITORIAL_LIMITS.text).map((e) => `${key}.text: ${e}`));
        if (placeholders(p.text) !== placeholders(item.text)) errors.push(`${key}.text: os marcadores {…} precisam ser os mesmos do original`);
      }
    }
    if (p.group !== undefined) {
      if (typeof p.group !== "string") errors.push(`${key}.group: precisa ser texto`);
      else if (item.group === undefined) errors.push(`${key}.group: este item não tem subtítulo`);
      else errors.push(...textProblems(p.group, EDITORIAL_LIMITS.group).map((e) => `${key}.group: ${e}`));
    }
  }
  return errors.length ? { ok: false, errors } : { ok: true, file: o as unknown as EditorialFile };
}

/** Aplica os textos publicados. Qualquer outra situação devolve o catálogo original (mesmo objeto). */
export function applyEditorial(blocks: readonly BlockDef[], file: EditorialFile | null, methodologyVersion: string): readonly BlockDef[] {
  if (!file || file.status !== "publicado" || file.basedOn !== methodologyVersion || Object.keys(file.texts).length === 0) return blocks;
  return blocks.map((b) => {
    const bp = file.texts[b.id];
    const items = b.items.map((i) => {
      const ip = file.texts[`${b.id}:${i.key}`];
      return ip ? { ...i, ...(ip.text !== undefined ? { text: ip.text } : {}), ...(ip.group !== undefined && i.group !== undefined ? { group: ip.group } : {}) } : i;
    });
    return { ...b, ...(bp?.title !== undefined ? { title: bp.title } : {}), items };
  });
}

export interface EditorialChange {
  key: string;
  field: "title" | "text" | "group";
  before: string;
  after: string;
}

/** Prévia: o que muda em relação ao catálogo estrutural (para revisão antes de publicar). */
export function diffEditorial(blocks: readonly BlockDef[], file: EditorialFile): EditorialChange[] {
  const out: EditorialChange[] = [];
  for (const [key, p] of Object.entries(file.texts)) {
    const [blockId, itemKey] = key.split(":");
    const b = blocks.find((x) => x.id === blockId);
    if (!b) continue;
    if (itemKey === undefined) {
      if (p.title !== undefined && p.title !== b.title) out.push({ key, field: "title", before: b.title, after: p.title });
      continue;
    }
    const i = b.items.find((x) => x.key === itemKey);
    if (!i) continue;
    if (p.text !== undefined && p.text !== i.text) out.push({ key, field: "text", before: i.text, after: p.text });
    if (p.group !== undefined && i.group !== undefined && p.group !== i.group) out.push({ key, field: "group", before: i.group, after: p.group });
  }
  return out;
}
