/**
 * Validação do conteúdo da Gestão (D192) com os MESMOS validadores do app. PURO (imports relativos `.ts`).
 *
 * - Rascunho: salva mesmo incompleto (só formato básico e ID); as pendências aparecem para quem edita.
 * - Publicar: zero erros; o dado é normalizado (aula/módulo/produto “oficial”, produto “aprovado”, viral
 *   “publicado”) — publicar na Gestão É a aprovação explícita da equipe.
 * Aula/módulo são validados DENTRO do catálogo inteiro (módulo existe, materiais existem, IDs únicos).
 */
import type { CatalogFile } from "../../types/catalog.ts";
import { ID_PATTERNS, parseCatalogFile } from "../catalog/schema.ts";
import { parseProduct } from "../products/schema.ts";
import { parseViral } from "../virais/schema.ts";
import { ASSET_ID_RE, isSafeObjectKey } from "../aulas-r2/media.ts";
import { parsePreset } from "../studio-ai/presets.ts";
import { ITEM_ID_RE, type ContentKind } from "./kinds.ts";
import { parseLive } from "./lives.ts";
import { parseCardLink, type CardContext } from "./cards.ts";

export interface ValidateContext {
  /** Catálogo de aulas EFETIVO atual (base + publicado). */
  catalogFile: CatalogFile;
  /** O arquivo de vídeo existe (manifesto do repositório ou arquivo registrado e publicado)? */
  hasAsset: (assetId: string) => boolean;
  /** Produto oficial existe (para o vínculo do viral)? */
  isOfficialProduct: (id: string) => boolean;
  /** Cards da jornada da Dani (associações, D193). Ausente = tipo `card` recusado. */
  cards?: Omit<CardContext, "lessonExists">;
}

export type Validation = { ok: true; data: Record<string, unknown>; warnings: string[] } | { ok: false; errors: string[]; warnings: string[] };

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** Padrão de ID por tipo (além do limite do banco). */
export const ID_RULE: Record<ContentKind, { re: RegExp; hint: string }> = {
  modulo: { re: ID_PATTERNS.module, hint: "m-nome-do-modulo" },
  aula: { re: ID_PATTERNS.lesson, hint: "l-nome-da-aula" },
  midia: { re: ASSET_ID_RE, hint: "r2-nome-do-arquivo" },
  produto: { re: /^[a-z0-9]+(?:-[a-z0-9]+)*$/, hint: "nome-do-produto" },
  viral: { re: /^[a-z0-9]+(?:-[a-z0-9]+)*$/, hint: "viral-010" },
  preset: { re: /^[a-z0-9][a-z0-9-]{1,39}$/, hint: "nome-do-preset" },
  live: { re: /^[a-z0-9]+(?:-[a-z0-9]+)*$/, hint: "live-2027-01-10" },
  dani: { re: /^[a-z0-9][a-z0-9-]{2,79}$/, hint: "proposta-b07-titulo" },
  card: { re: /^(?:b\d{2}|v[1-3]|pres)$/, hint: "b22 (ID do card em minúsculas)" },
};

export function checkId(kind: ContentKind, id: string): string | null {
  if (!ITEM_ID_RE.test(id)) return "ID: minúsculas, números e hífen (até 80).";
  if (!ID_RULE[kind].re.test(id)) return `ID no formato ${ID_RULE[kind].hint}.`;
  return null;
}

/** Arquivo de vídeo de aula já existente no bucket privado (registrado, nunca enviado pelo app). */
export interface MediaAssetData {
  id: string;
  key: string;
  bytes: number;
  contentType: string | null;
  durationSec: number | null;
  width: number | null;
  height: number | null;
  verifiedAt: string;
}

export function parseMediaAsset(raw: unknown, id?: string): { asset: MediaAssetData | null; errors: string[] } {
  const e: string[] = [];
  if (!isObj(raw)) return { asset: null, errors: ["Arquivo precisa ser um objeto."] };
  const aid = typeof raw.id === "string" ? raw.id : id ?? "";
  if (!ASSET_ID_RE.test(aid)) e.push("ID no formato r2-nome-do-arquivo.");
  if (id && aid !== id) e.push("ID não pode mudar.");
  if (typeof raw.key !== "string" || !isSafeObjectKey(raw.key)) e.push("Caminho do arquivo no bucket inválido.");
  else if (!/\.mp4$/i.test(raw.key)) e.push("O arquivo precisa ser .mp4.");
  if (!Number.isSafeInteger(raw.bytes) || (raw.bytes as number) <= 0) e.push("Tamanho não conferido: use “Conferir no bucket”.");
  const optNum = (k: string) => (raw[k] === null || raw[k] === undefined ? null : typeof raw[k] === "number" && (raw[k] as number) > 0 ? (raw[k] as number) : (e.push(`${k} inválido.`), null));
  const durationSec = optNum("durationSec");
  const width = optNum("width");
  const height = optNum("height");
  if (typeof raw.verifiedAt !== "string" || Number.isNaN(Date.parse(raw.verifiedAt))) e.push("Arquivo ainda não conferido no bucket.");
  const contentType = typeof raw.contentType === "string" ? raw.contentType.slice(0, 80) : null;
  if (e.length) return { asset: null, errors: e };
  return { asset: { id: aid, key: raw.key as string, bytes: raw.bytes as number, contentType, durationSec, width, height, verifiedAt: raw.verifiedAt as string }, errors: [] };
}

/** Proposta de mudança na jornada da Dani: registrada e versionada; NUNCA aplicada sozinha (D192). */
export interface DaniProposal {
  id: string;
  title: string;
  target: string;
  current: string;
  proposed: string;
  reason: string;
}

export function parseDaniProposal(raw: unknown, id?: string): { proposal: DaniProposal | null; errors: string[] } {
  const e: string[] = [];
  if (!isObj(raw)) return { proposal: null, errors: ["Proposta precisa ser um objeto."] };
  const pid = typeof raw.id === "string" ? raw.id : id ?? "";
  if (id && pid !== id) e.push("ID não pode mudar.");
  const t = (k: string, min: number, max: number) => {
    const v = typeof raw[k] === "string" ? (raw[k] as string).trim() : "";
    if (v.length < min) e.push(`${k}: obrigatório.`);
    if (v.length > max) e.push(`${k}: até ${max} caracteres.`);
    return v;
  };
  const p = { id: pid, title: t("title", 3, 120), target: t("target", 2, 160), current: t("current", 0, 4000), proposed: t("proposed", 1, 4000), reason: t("reason", 3, 1500) };
  return e.length ? { proposal: null, errors: e } : { proposal: p, errors: [] };
}

function catalogWith(ctx: ValidateContext, kind: "modulo" | "aula", item: Record<string, unknown>): CatalogFile {
  const f = ctx.catalogFile;
  const replace = <T extends { id: string }>(list: T[]) => (list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? (item as unknown as T) : x)) : [...list, item as unknown as T]);
  return kind === "aula" ? { ...f, lessons: replace(f.lessons) } : { ...f, modules: replace(f.modules) };
}

/** Normaliza para publicar (a publicação na Gestão é a aprovação explícita). */
export function normalizeForPublish(kind: ContentKind, data: Record<string, unknown>): Record<string, unknown> {
  if (kind === "aula" || kind === "modulo") return { ...data, origin: "oficial" };
  if (kind === "produto") return { ...data, origin: "oficial", approval: "aprovado" };
  if (kind === "viral") return { ...data, status: "publicado" };
  return data;
}

/**
 * Valida um item. `forPublish` = regras completas + normalização; sem ele, só as pendências (o rascunho é
 * salvo mesmo com pendências, exceto ID/forma inválidos).
 */
export function validateContent(kind: ContentKind, id: string, raw: unknown, ctx: ValidateContext, forPublish: boolean): Validation {
  const idError = checkId(kind, id);
  if (idError) return { ok: false, errors: [idError], warnings: [] };
  if (!isObj(raw)) return { ok: false, errors: ["Conteúdo inválido."], warnings: [] };
  if (raw.id !== undefined && raw.id !== id) return { ok: false, errors: ["O ID não pode mudar (o progresso das alunas depende dele)."], warnings: [] };
  const data = forPublish ? normalizeForPublish(kind, { ...raw, id }) : { ...raw, id };
  let errors: string[] = [];
  let warnings: string[] = [];
  switch (kind) {
    case "aula":
    case "modulo": {
      const parsed = parseCatalogFile(catalogWith(ctx, kind, data), { requireOfficial: forPublish });
      errors = parsed.ok ? [] : parsed.errors;
      warnings = parsed.warnings;
      if (kind === "aula") {
        const media = data.media as { kind?: string; assetId?: string } | undefined;
        if (media?.kind === "proprio" && (typeof media.assetId !== "string" || !ctx.hasAsset(media.assetId))) errors.push("Vídeo: arquivo não encontrado entre os arquivos do bucket registrados.");
        if (media?.kind === "none") warnings.push("Aula sem vídeo: aparece como “vídeo em breve”.");
      }
      break;
    }
    case "produto": {
      const r = parseProduct(data, `produto(${id})`);
      errors = r.errors;
      warnings = r.warnings;
      if (forPublish && data.origin !== "oficial") errors.push("Só produto oficial é publicado.");
      break;
    }
    case "viral": {
      const r = parseViral(data, "vídeo");
      errors = r.errors;
      const mp = (data.product as { marketplaceId?: unknown } | null | undefined)?.marketplaceId;
      if (typeof mp === "string" && mp && !ctx.isOfficialProduct(mp)) errors.push("Produto vinculado não é um produto oficial publicado.");
      const rights = data.rights as { authorized?: unknown } | undefined;
      if (forPublish && rights?.authorized !== true) errors.push("Publicar exige autorização de uso do vídeo.");
      break;
    }
    case "preset":
      errors = parsePreset(data, id).errors;
      break;
    case "live":
      errors = parseLive(data, id).errors;
      break;
    case "midia":
      errors = parseMediaAsset(data, id).errors;
      break;
    case "card": {
      if (!ctx.cards) {
        errors = ["Cards da jornada indisponíveis para validação."];
        break;
      }
      const lessons = new Set(ctx.catalogFile.lessons.map((l) => l.id));
      const r = parseCardLink(data, id, { ...ctx.cards, lessonExists: (l) => lessons.has(l) });
      errors = r.errors;
      warnings = r.warnings;
      break;
    }
    case "dani":
      errors = parseDaniProposal(data, id).errors;
      if (forPublish) errors.push("Propostas da jornada da Dani não são aplicadas pela Gestão: exigem nova versão validada do motor (D192).");
      break;
  }
  return errors.length ? { ok: false, errors, warnings } : { ok: true, data, warnings };
}
