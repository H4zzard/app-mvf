/**
 * Validação do catálogo de Vídeos Virais. Puro (sem rede, sem disco).
 *
 * Regras:
 *  - chaves desconhecidas são recusadas (impede nome/arroba/perfil do criador e URLs coladas);
 *  - GMV inteiro em centavos; publicar exige origem e data de referência;
 *  - publicar exige uso autorizado e miniatura; preço só com data de conferência;
 *  - nada de URL (assinada ou não) no catálogo: só chaves de arquivo.
 */
import { MAX_VIDEO_BYTES, VIRAL_ID_RE, checkMediaRef } from "./media.ts";
import { VIRALS_SCHEMA_VERSION, type ImageAsset, type ViralVideo, type ViralsFile } from "./types.ts";

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
/** Nome do produto de referência: aceita o título completo do TikTok Shop (o card corta em 2 linhas). */
export const PRODUCT_NAME_MAX = 160;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
export const isIsoDate = (v: unknown): v is string => typeof v === "string" && DATE_RE.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) && new Date(`${v}T00:00:00Z`).toISOString().startsWith(v);

const STATUSES = ["rascunho", "revisao", "publicado", "arquivado"] as const;
const FORMATS = ["aparecendo", "avatar_ia", "maos_produto"] as const;
const PROVIDERS = ["supabase", "r2", "local"] as const;
const IMAGE_EXT = [".webp", ".jpg", ".jpeg", ".png"] as const;

/** Campos de criador nunca entram (pedido do produto e privacidade). */
const CREATOR_KEYS = /^(creator|criador|criadora|autor|author|handle|arroba|username|user|perfil|profile|avatar|foto)/i;

const KEYS = {
  video: ["id", "title", "status", "order", "addedAt", "video", "thumbnail", "gmv", "caption", "category", "product", "script", "format", "rights"],
  videoAsset: ["provider", "bucket", "key", "bytes", "sha256", "width", "height", "durationSec"],
  image: ["provider", "bucket", "key", "origin"],
  gmv: ["amountCents", "currency", "approximate", "referenceDate", "source"],
  product: ["name", "image", "priceCents", "priceVerifiedAt", "marketplaceId"],
  script: ["kind", "text", "authorized"],
  rights: ["authorized", "credit", "note"],
} as const;

function unknownKeys(o: Obj, allowed: readonly string[], where: string, errs: string[]) {
  for (const k of Object.keys(o)) {
    if (allowed.includes(k)) continue;
    errs.push(CREATOR_KEYS.test(k) ? `${where}: dados do criador não entram no catálogo (remova “${k}”)` : `${where}: campo desconhecido “${k}”`);
  }
}

const text = (v: unknown, max: number) => (typeof v === "string" && v.trim().length > 0 && v.trim().length <= max ? v.trim() : null);
const optText = (o: Obj, k: string, max: number, where: string, errs: string[]): string | null => {
  if (o[k] === null || o[k] === undefined) return null;
  const t = text(o[k], max);
  if (t === null) errs.push(`${where}: “${k}” precisa ser texto de até ${max} caracteres ou null`);
  return t;
};
/** Arroba, link ou e-mail num texto que vai para a tela. */
const exposesPerson = (s: string) => /(^|[\s(])@[\w.]{2,}/.test(s) || /https?:\/\/|www\.|tiktok\.com|instagram\.com/i.test(s) || /[\w.+-]+@[\w-]+\.[\w.]+/.test(s);

function parseImage(v: unknown, where: string, errs: string[]): ImageAsset | null {
  if (v === null || v === undefined) return null;
  if (!isObj(v)) {
    errs.push(`${where}: precisa ser objeto ou null`);
    return null;
  }
  unknownKeys(v, KEYS.image, where, errs);
  if (!PROVIDERS.includes(v.provider as never)) errs.push(`${where}: provedor inválido`);
  if (v.origin !== "fornecida" && v.origin !== "quadro-do-video") errs.push(`${where}: origin deve ser “fornecida” ou “quadro-do-video”`);
  const ref = { provider: v.provider as ImageAsset["provider"], bucket: (v.bucket ?? null) as string | null, key: v.key as string, origin: v.origin as ImageAsset["origin"] };
  for (const e of checkMediaRef(ref, IMAGE_EXT)) errs.push(`${where}: ${e}`);
  return ref;
}

export function parseViral(raw: unknown, where = "vídeo"): { video: ViralVideo | null; errors: string[] } {
  const errs: string[] = [];
  if (!isObj(raw)) return { video: null, errors: [`${where}: precisa ser um objeto`] };
  const id = typeof raw.id === "string" ? raw.id : "";
  const at = id ? `${where} ${id}` : where;
  unknownKeys(raw, KEYS.video, at, errs);
  if (!VIRAL_ID_RE.test(id)) errs.push(`${at}: id inválido (minúsculas, números e hífen; ex.: viral-001)`);
  const title = text(raw.title, 80);
  if (!title) errs.push(`${at}: título interno obrigatório (até 80 caracteres)`);
  if (!STATUSES.includes(raw.status as never)) errs.push(`${at}: status deve ser ${STATUSES.join(", ")}`);
  if (!Number.isInteger(raw.order) || (raw.order as number) < 0) errs.push(`${at}: order precisa ser inteiro ≥ 0`);
  if (!isIsoDate(raw.addedAt)) errs.push(`${at}: addedAt precisa ser data AAAA-MM-DD`);

  // Vídeo
  const va = raw.video;
  if (!isObj(va)) errs.push(`${at}: video obrigatório`);
  else {
    unknownKeys(va, KEYS.videoAsset, `${at}.video`, errs);
    if (!PROVIDERS.includes(va.provider as never)) errs.push(`${at}.video: provedor inválido (${PROVIDERS.join(", ")})`);
    for (const e of checkMediaRef({ provider: va.provider as never, bucket: (va.bucket ?? null) as string | null, key: va.key as string }, [".mp4"])) errs.push(`${at}.video: ${e}`);
    if (!Number.isInteger(va.bytes) || (va.bytes as number) <= 0) errs.push(`${at}.video: bytes precisa ser inteiro > 0 (rode “npm run virais -- inspect”)`);
    else if ((va.bytes as number) > MAX_VIDEO_BYTES) errs.push(`${at}.video: arquivo passa de 50 MB (limite do Supabase Free)`);
    if (typeof va.sha256 !== "string" || !/^[0-9a-f]{64}$/.test(va.sha256)) errs.push(`${at}.video: sha256 inválido`);
    for (const k of ["width", "height"] as const) if (!Number.isInteger(va[k]) || (va[k] as number) <= 0) errs.push(`${at}.video: ${k} inválido`);
    if (typeof va.durationSec !== "number" || !(va.durationSec > 0) || va.durationSec > 600) errs.push(`${at}.video: durationSec precisa estar entre 0 e 600`);
  }
  const thumbnail = parseImage(raw.thumbnail, `${at}.thumbnail`, errs);

  // GMV
  let gmv: ViralVideo["gmv"] = null;
  if (raw.gmv !== null && raw.gmv !== undefined) {
    const g = raw.gmv;
    if (!isObj(g)) errs.push(`${at}.gmv: precisa ser objeto ou null`);
    else {
      unknownKeys(g, KEYS.gmv, `${at}.gmv`, errs);
      if (!Number.isSafeInteger(g.amountCents) || (g.amountCents as number) <= 0) errs.push(`${at}.gmv: amountCents precisa ser inteiro em centavos > 0`);
      if (g.currency !== "BRL") errs.push(`${at}.gmv: moeda precisa ser BRL`);
      if (typeof g.approximate !== "boolean") errs.push(`${at}.gmv: approximate precisa ser true/false`);
      if (g.referenceDate !== null && !isIsoDate(g.referenceDate)) errs.push(`${at}.gmv: referenceDate precisa ser AAAA-MM-DD ou null`);
      const source = optText(g, "source", 120, `${at}.gmv`, errs);
      gmv = { amountCents: g.amountCents as number, currency: "BRL", approximate: g.approximate as boolean, referenceDate: (g.referenceDate ?? null) as string | null, source };
    }
  }

  const caption = optText(raw, "caption", 2200, at, errs);
  if (caption && exposesPerson(caption)) errs.push(`${at}: a legenda tem arroba, link ou e-mail; remova antes de cadastrar`);
  const category = optText(raw, "category", 40, at, errs);

  // Produto
  let product: ViralVideo["product"] = null;
  if (raw.product !== null && raw.product !== undefined) {
    const p = raw.product;
    if (!isObj(p)) errs.push(`${at}.product: precisa ser objeto ou null`);
    else {
      unknownKeys(p, KEYS.product, `${at}.product`, errs);
      // Títulos do TikTok Shop costumam ser longos; o card corta em 2 linhas e o Estúdio usa só os 60 primeiros.
      const name = text(p.name, PRODUCT_NAME_MAX);
      if (!name) errs.push(`${at}.product: nome obrigatório (até ${PRODUCT_NAME_MAX} caracteres)`);
      const image = parseImage(p.image, `${at}.product.image`, errs);
      if (p.priceCents !== null && (!Number.isSafeInteger(p.priceCents) || (p.priceCents as number) <= 0)) errs.push(`${at}.product: priceCents precisa ser inteiro > 0 ou null`);
      if (p.priceVerifiedAt !== null && !isIsoDate(p.priceVerifiedAt)) errs.push(`${at}.product: priceVerifiedAt precisa ser AAAA-MM-DD ou null`);
      if (p.priceCents !== null && p.priceVerifiedAt === null) errs.push(`${at}.product: preço só com data de conferência (priceVerifiedAt)`);
      if (p.marketplaceId !== null && (typeof p.marketplaceId !== "string" || !p.marketplaceId)) errs.push(`${at}.product: marketplaceId precisa ser texto ou null`);
      product = { name: name ?? "", image, priceCents: (p.priceCents ?? null) as number | null, priceVerifiedAt: (p.priceVerifiedAt ?? null) as string | null, marketplaceId: (p.marketplaceId ?? null) as string | null };
    }
  }

  // Roteiro / transcrição
  let script: ViralVideo["script"] = null;
  if (raw.script !== null && raw.script !== undefined) {
    const s = raw.script;
    if (!isObj(s)) errs.push(`${at}.script: precisa ser objeto ou null`);
    else {
      unknownKeys(s, KEYS.script, `${at}.script`, errs);
      if (s.kind !== "transcricao" && s.kind !== "roteiro") errs.push(`${at}.script: kind deve ser transcricao ou roteiro`);
      const t = text(s.text, 4000);
      if (!t) errs.push(`${at}.script: texto obrigatório (até 4000 caracteres)`);
      if (s.authorized !== true) errs.push(`${at}.script: só entra com uso autorizado (authorized: true)`);
      if (t && exposesPerson(t)) errs.push(`${at}.script: tem arroba, link ou e-mail; remova antes de cadastrar`);
      script = { kind: s.kind as "transcricao" | "roteiro", text: t ?? "", authorized: true };
    }
  }

  if (raw.format !== null && raw.format !== undefined && !FORMATS.includes(raw.format as never)) errs.push(`${at}: format deve ser ${FORMATS.join(", ")} ou null`);

  // Direitos
  const r = raw.rights;
  let rights: ViralVideo["rights"] = { authorized: false, credit: null, note: null };
  if (!isObj(r)) errs.push(`${at}: rights obrigatório ({ authorized, credit, note })`);
  else {
    unknownKeys(r, KEYS.rights, `${at}.rights`, errs);
    if (typeof r.authorized !== "boolean") errs.push(`${at}.rights: authorized precisa ser true/false`);
    rights = { authorized: r.authorized === true, credit: optText(r, "credit", 120, `${at}.rights`, errs), note: optText(r, "note", 300, `${at}.rights`, errs) };
  }

  // Portão de publicação
  if (raw.status === "publicado") {
    if (!rights.authorized) errs.push(`${at}: para publicar, confirme a autorização de uso (rights.authorized: true)`);
    if (!thumbnail) errs.push(`${at}: para publicar, cadastre a miniatura`);
    if (gmv && (!gmv.source || !gmv.referenceDate)) errs.push(`${at}: para publicar com GMV, informe a origem (gmv.source) e a data de referência (gmv.referenceDate)`);
  }

  if (errs.length) return { video: null, errors: errs };
  const v = va as Obj;
  return {
    video: {
      id,
      title: title as string,
      status: raw.status as ViralVideo["status"],
      order: raw.order as number,
      addedAt: raw.addedAt as string,
      video: {
        provider: v.provider as ViralVideo["video"]["provider"],
        bucket: (v.bucket ?? null) as string | null,
        key: v.key as string,
        bytes: v.bytes as number,
        sha256: v.sha256 as string,
        width: v.width as number,
        height: v.height as number,
        durationSec: v.durationSec as number,
      },
      thumbnail,
      gmv,
      caption,
      category,
      product,
      script,
      format: (raw.format ?? null) as ViralVideo["format"],
      rights,
    },
    errors: [],
  };
}

export interface ParseOptions {
  /** Confere se o produto vinculado existe e é OFICIAL no Marketplace. */
  isOfficialProduct?: (id: string) => boolean;
}

export function parseViralsFile(raw: unknown, opts: ParseOptions = {}): { ok: true; file: ViralsFile; errors: [] } | { ok: false; errors: string[] } {
  const errs: string[] = [];
  if (!isObj(raw)) return { ok: false, errors: ["arquivo precisa ser um objeto JSON"] };
  unknownKeys(raw, ["schemaVersion", "updatedAt", "videos"], "arquivo", errs);
  if (raw.schemaVersion !== VIRALS_SCHEMA_VERSION) errs.push(`schemaVersion precisa ser ${VIRALS_SCHEMA_VERSION}`);
  if (!isIsoDate(raw.updatedAt)) errs.push("updatedAt precisa ser AAAA-MM-DD");
  if (!Array.isArray(raw.videos)) return { ok: false, errors: [...errs, "videos precisa ser uma lista"] };

  const videos: ViralVideo[] = [];
  raw.videos.forEach((item, i) => {
    const r = parseViral(item, `vídeo #${i + 1}`);
    errs.push(...r.errors);
    if (r.video) videos.push(r.video);
  });

  const dup = <T>(list: T[], label: string, show: (t: T) => string = String) => {
    const seen = new Set<string>();
    for (const t of list) {
      const k = show(t);
      if (seen.has(k)) errs.push(`${label} repetido: ${k}`);
      seen.add(k);
    }
  };
  dup(videos.map((v) => v.id), "id");
  dup(videos.map((v) => `${v.video.provider}:${v.video.bucket ?? ""}/${v.video.key}`), "arquivo de vídeo");
  dup(videos.map((v) => v.video.sha256), "conteúdo de vídeo (mesmo arquivo com dois IDs)");
  dup(videos.filter((v) => v.thumbnail).map((v) => `${v.thumbnail!.provider}:${v.thumbnail!.key}`), "miniatura");
  if (opts.isOfficialProduct) {
    for (const v of videos) {
      const id = v.product?.marketplaceId;
      if (id && !opts.isOfficialProduct(id)) errs.push(`vídeo ${v.id}: produto ${id} não é um produto OFICIAL do Marketplace (produto externo: deixe marketplaceId null)`);
    }
  }
  if (errs.length) return { ok: false, errors: errs };
  return { ok: true, file: { schemaVersion: VIRALS_SCHEMA_VERSION, updatedAt: raw.updatedAt as string, videos }, errors: [] };
}

/** Pendências (não bloqueiam rascunho; ajudam a equipe a completar). */
export function viralGaps(v: ViralVideo): string[] {
  const gaps: string[] = [];
  if (!v.rights.authorized) gaps.push("autorização de uso");
  if (!v.thumbnail) gaps.push("miniatura");
  if (!v.gmv) gaps.push("GMV");
  else {
    if (!v.gmv.source) gaps.push("origem do GMV");
    if (!v.gmv.referenceDate) gaps.push("data de referência do GMV");
  }
  if (!v.caption) gaps.push("legenda");
  if (!v.category) gaps.push("categoria");
  if (!v.product) gaps.push("produto");
  return gaps;
}
