/**
 * Importação em lote de Vídeos Virais (CSV ou JSON) → PRÉVIA validada. Puro.
 *
 * Cada linha liga UM arquivo MP4 aos seus dados (GMV, produto, legenda, categoria…) pelo `id`.
 * Os fatos do arquivo (tamanho, hash, duração, resolução, compatibilidade) são medidos pelo CLI e
 * entram aqui prontos: nada é digitado à mão. Célula vazia = mantém o valor atual; “-” = apaga.
 */
import { parseCsv } from "../catalog/csv.ts";
import { parseGmvInput } from "./format.ts";
import { DEFAULT_BUCKET, MAX_VIDEO_BYTES, VIRAL_ID_RE } from "./media.ts";
import { isIsoDate, parseViral } from "./schema.ts";
import type { ViralVideo } from "./types.ts";

export const IMPORT_COLUMNS = [
  "id",
  "arquivo",
  "gmv",
  "gmv_origem",
  "gmv_data",
  "legenda",
  "categoria",
  "produto",
  "produto_preco",
  "produto_preco_data",
  "produto_imagem",
  "produto_marketplace_id",
  "formato",
  "status",
  "autorizado",
  "credito",
] as const;

export type ImportRow = Partial<Record<(typeof IMPORT_COLUMNS)[number], string>>;

/** Fatos medidos do MP4 (CLI). */
export interface VideoFacts {
  bytes: number;
  sha256: string;
  width: number;
  height: number;
  durationSec: number;
  compatible: boolean;
  issues: string[];
}

export interface ImportFacts {
  /** Fatos do arquivo de cada linha (pelo valor da coluna `arquivo`); ausente = arquivo não encontrado. */
  videos: Record<string, VideoFacts | undefined>;
  /** Miniatura já disponível (chave local em /public), por id. */
  thumbnails: Record<string, string | undefined>;
  /** Imagem do produto disponível (chave local em /public), pelo valor de `produto_imagem`. */
  productImages: Record<string, string | undefined>;
  /** Data de hoje (AAAA-MM-DD) para `addedAt` de vídeos novos. */
  today: string;
}

export function rowsFromCsv(text: string): { rows: ImportRow[]; errors: string[] } {
  const table = parseCsv(text.replace(/^﻿/, ""));
  if (!table.length) return { rows: [], errors: ["CSV vazio"] };
  const header = table[0].map((h) => h.trim().toLowerCase());
  const unknown = header.filter((h) => h && !IMPORT_COLUMNS.includes(h as never));
  const errors = unknown.map((h) => (/criador|creator|arroba|perfil|handle|username/.test(h) ? `coluna “${h}”: dados do criador não entram no catálogo` : `coluna desconhecida “${h}”`));
  if (!header.includes("id")) errors.push("CSV sem a coluna id");
  const rows = table
    .slice(1)
    .filter((r) => r.some((c) => c.trim()))
    .map((r) => Object.fromEntries(header.map((h, i) => [h, (r[i] ?? "").trim()]).filter(([h]) => IMPORT_COLUMNS.includes(h as never))) as ImportRow);
  return { rows, errors };
}

export function rowsFromJson(raw: unknown): { rows: ImportRow[]; errors: string[] } {
  const list = Array.isArray(raw) ? raw : raw && typeof raw === "object" && Array.isArray((raw as { videos?: unknown }).videos) ? (raw as { videos: unknown[] }).videos : null;
  if (!list) return { rows: [], errors: ["JSON precisa ser uma lista de linhas (ou { videos: [...] })"] };
  const errors: string[] = [];
  const rows = list.map((item, i) => {
    if (!item || typeof item !== "object") {
      errors.push(`linha ${i + 1}: precisa ser um objeto`);
      return {};
    }
    const row: ImportRow = {};
    for (const [k, v] of Object.entries(item)) {
      if (!IMPORT_COLUMNS.includes(k as never)) errors.push(`linha ${i + 1}: campo desconhecido “${k}”`);
      else row[k as keyof ImportRow] = v === null ? "-" : String(v).trim();
    }
    return row;
  });
  return { rows, errors };
}

const CLEAR = "-";
const has = (v: string | undefined): v is string => v !== undefined && v !== "";

/** Preço “R$ 13,80” / “13,80” / “13.80” → centavos. */
export function parsePriceInput(input: string): number | null {
  const t = input.trim().replace(/^r\$\s*/i, "").replace(/\s/g, "");
  const m = t.match(/^(\d{1,3}(?:\.\d{3})+|\d+)(?:[,.](\d{1,2}))?$/);
  if (!m) return null;
  const cents = Number(m[1].replace(/\./g, "")) * 100 + (m[2] ? Number(m[2].padEnd(2, "0")) : 0);
  return cents > 0 && Number.isSafeInteger(cents) ? cents : null;
}

const BOOL: Record<string, boolean> = { sim: true, s: true, true: true, "1": true, nao: false, não: false, n: false, false: false, "0": false };

export interface ImportPreview {
  ok: boolean;
  errors: string[];
  /** Catálogo resultante (existentes atualizados + novos), já validado. */
  videos: ViralVideo[];
  changes: { id: string; action: "novo" | "atualizado" | "sem mudança"; fields: string[] }[];
}

/**
 * Aplica as linhas sobre o catálogo atual e valida o resultado inteiro.
 * Nada é gravado aqui: o CLI só grava com `--write` e sem erros.
 */
export function previewViralImport(rows: ImportRow[], existing: ViralVideo[], facts: ImportFacts): ImportPreview {
  const errors: string[] = [];
  const byId = new Map(existing.map((v) => [v.id, structuredClone(v) as ViralVideo]));
  const changes: ImportPreview["changes"] = [];
  const seenIds = new Set<string>();
  const seenFiles = new Map<string, string>();
  let nextOrder = Math.max(0, ...existing.map((v) => v.order)) + 1;

  rows.forEach((row, i) => {
    const at = `linha ${i + 2}`;
    const id = (row.id ?? "").trim();
    if (!VIRAL_ID_RE.test(id)) {
      errors.push(`${at}: id inválido ou vazio (ex.: viral-010)`);
      return;
    }
    if (seenIds.has(id)) errors.push(`${at}: id ${id} repetido na planilha`);
    seenIds.add(id);
    const current = byId.get(id);
    const fields: string[] = [];
    const draft: Record<string, unknown> = current
      ? (structuredClone(current) as unknown as Record<string, unknown>)
      : { id, title: `Viral ${id.replace(/^viral-0*/, "") || id}`, status: "rascunho", order: nextOrder++, addedAt: facts.today, thumbnail: null, gmv: null, caption: null, category: null, product: null, script: null, format: null, rights: { authorized: false, credit: null, note: null } };

    // Arquivo
    if (has(row.arquivo)) {
      const f = facts.videos[row.arquivo];
      if (!f) errors.push(`${at} (${id}): arquivo não encontrado: ${row.arquivo}`);
      else {
        if (f.bytes > MAX_VIDEO_BYTES) errors.push(`${at} (${id}): arquivo com ${(f.bytes / 1048576).toFixed(1)} MB passa do limite de 50 MB`);
        if (!f.compatible) errors.push(`${at} (${id}): formato incompatível: ${f.issues.join("; ")}`);
        const other = seenFiles.get(f.sha256);
        if (other && other !== id) errors.push(`${at} (${id}): o mesmo arquivo já está na linha de ${other}`);
        seenFiles.set(f.sha256, id);
        const twin = existing.find((v) => v.video.sha256 === f.sha256 && v.id !== id);
        if (twin) errors.push(`${at} (${id}): este arquivo já está cadastrado como ${twin.id}`);
        draft.video = { provider: "supabase", bucket: DEFAULT_BUCKET, key: `videos/${id}.mp4`, bytes: f.bytes, sha256: f.sha256, width: f.width, height: f.height, durationSec: f.durationSec };
        fields.push("vídeo");
      }
    } else if (!current) errors.push(`${at} (${id}): vídeo novo precisa da coluna arquivo`);

    const thumb = facts.thumbnails[id];
    if (thumb && !(draft.thumbnail as { key?: string } | null)?.key) {
      draft.thumbnail = { provider: "local", bucket: null, key: thumb, origin: "fornecida" };
      fields.push("miniatura");
    }

    // GMV
    const gmv = (draft.gmv as Record<string, unknown> | null) ?? null;
    if (row.gmv === CLEAR) {
      draft.gmv = null;
      fields.push("GMV");
    } else if (has(row.gmv)) {
      const g = parseGmvInput(row.gmv);
      if (!g) errors.push(`${at} (${id}): GMV inválido “${row.gmv}” (ex.: R$ 228 mil, 228000, 1,2 mi)`);
      else {
        draft.gmv = { amountCents: g.amountCents, currency: "BRL", approximate: g.approximate, referenceDate: gmv?.referenceDate ?? null, source: gmv?.source ?? null };
        fields.push("GMV");
      }
    }
    if (has(row.gmv_origem) || has(row.gmv_data)) {
      const g = draft.gmv as Record<string, unknown> | null;
      if (!g) errors.push(`${at} (${id}): origem/data do GMV sem valor de GMV`);
      else {
        if (has(row.gmv_origem)) g.source = row.gmv_origem === CLEAR ? null : row.gmv_origem;
        if (has(row.gmv_data)) {
          if (row.gmv_data !== CLEAR && !isIsoDate(row.gmv_data)) errors.push(`${at} (${id}): gmv_data precisa ser AAAA-MM-DD`);
          g.referenceDate = row.gmv_data === CLEAR ? null : row.gmv_data;
        }
        fields.push("origem/data do GMV");
      }
    }

    // Textos simples
    if (has(row.legenda)) {
      draft.caption = row.legenda === CLEAR ? null : row.legenda;
      fields.push("legenda");
    }
    if (has(row.categoria)) {
      draft.category = row.categoria === CLEAR ? null : row.categoria;
      fields.push("categoria");
    }
    if (has(row.formato)) {
      draft.format = row.formato === CLEAR ? null : row.formato;
      fields.push("formato");
    }
    if (has(row.status)) {
      draft.status = row.status;
      fields.push("status");
    }
    if (has(row.autorizado) || has(row.credito)) {
      const r = draft.rights as Record<string, unknown>;
      if (has(row.autorizado)) {
        const b = BOOL[row.autorizado.toLowerCase()];
        if (b === undefined) errors.push(`${at} (${id}): autorizado deve ser sim ou não`);
        else r.authorized = b;
      }
      if (has(row.credito)) r.credit = row.credito === CLEAR ? null : row.credito;
      fields.push("autorização/crédito");
    }

    // Produto
    const touchesProduct = ["produto", "produto_preco", "produto_preco_data", "produto_imagem", "produto_marketplace_id"].some((k) => has(row[k as keyof ImportRow]));
    if (row.produto === CLEAR) {
      draft.product = null;
      fields.push("produto");
    } else if (touchesProduct) {
      const p = (draft.product as Record<string, unknown> | null) ?? { name: "", image: null, priceCents: null, priceVerifiedAt: null, marketplaceId: null };
      if (has(row.produto)) p.name = row.produto;
      if (has(row.produto_preco)) {
        if (row.produto_preco === CLEAR) {
          p.priceCents = null;
          p.priceVerifiedAt = null;
        } else {
          const cents = parsePriceInput(row.produto_preco);
          if (cents === null) errors.push(`${at} (${id}): preço inválido “${row.produto_preco}”`);
          else {
            p.priceCents = cents;
            p.priceVerifiedAt = has(row.produto_preco_data) && row.produto_preco_data !== CLEAR ? row.produto_preco_data : facts.today;
          }
        }
      } else if (has(row.produto_preco_data)) p.priceVerifiedAt = row.produto_preco_data === CLEAR ? null : row.produto_preco_data;
      if (has(row.produto_imagem)) {
        if (row.produto_imagem === CLEAR) p.image = null;
        else {
          const key = facts.productImages[row.produto_imagem];
          if (!key) errors.push(`${at} (${id}): imagem do produto não encontrada: ${row.produto_imagem}`);
          else p.image = { provider: "local", bucket: null, key, origin: "fornecida" };
        }
      }
      if (has(row.produto_marketplace_id)) p.marketplaceId = row.produto_marketplace_id === CLEAR ? null : row.produto_marketplace_id;
      draft.product = p;
      fields.push("produto");
    }

    const parsed = parseViral(draft, `${at} (${id})`);
    errors.push(...parsed.errors);
    if (parsed.video) byId.set(id, parsed.video);
    changes.push({ id, action: current ? (fields.length ? "atualizado" : "sem mudança") : "novo", fields });
  });

  const videos = [...byId.values()].sort((a, b) => a.order - b.order);
  return { ok: errors.length === 0, errors, videos, changes };
}
