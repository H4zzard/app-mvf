/**
 * Gestão real de conteúdo (D192) — tipos e estado editorial. Módulo PURO (imports relativos `.ts`).
 *
 * Um item = (kind, id). No banco (`content_items`): `published` (o que as alunas veem, só com state
 * 'publicado'), `draft` (alteração pendente, nunca chega às alunas), `revision` (revisão otimista).
 */

export const CONTENT_KINDS = ["modulo", "aula", "midia", "produto", "viral", "preset", "live", "dani", "card"] as const;
export type ContentKind = (typeof CONTENT_KINDS)[number];
export const isContentKind = (v: unknown): v is ContentKind => typeof v === "string" && (CONTENT_KINDS as readonly string[]).includes(v);

/** Tipos que as alunas podem ler (publicado). Propostas da jornada da Dani nunca. */
export const STUDENT_KINDS: readonly ContentKind[] = ["modulo", "aula", "midia", "produto", "viral", "preset", "live", "card"];

export const KIND_LABEL: Record<ContentKind, string> = {
  modulo: "Módulo",
  aula: "Aula",
  midia: "Arquivo de vídeo",
  produto: "Produto",
  viral: "Vídeo viral",
  preset: "Preset de roteiro",
  live: "Live",
  dani: "Proposta da jornada",
  card: "Associações do card",
};

export const KIND_AREA: Record<ContentKind, string> = {
  modulo: "/gestao/cursos",
  aula: "/gestao/cursos",
  midia: "/gestao/cursos",
  produto: "/gestao/produtos",
  viral: "/gestao/virais",
  preset: "/gestao/roteiros",
  live: "/gestao/lives",
  dani: "/gestao/jornada",
  card: "/gestao/jornada",
};

export const ITEM_ID_RE = /^[a-z0-9][a-z0-9-]{0,79}$/;

export type ItemState = "rascunho" | "publicado" | "despublicado";
/** Estado mostrado na Gestão (inclui “alteração pendente” e “erro de publicação”). */
export type EditorialState = "rascunho" | "pendente" | "publicado" | "despublicado" | "erro";

export const EDITORIAL_LABEL: Record<EditorialState, string> = {
  rascunho: "Rascunho",
  pendente: "Alteração pendente",
  publicado: "Publicado",
  despublicado: "Despublicado",
  erro: "Erro de publicação",
};

export const EDITORIAL_MEANING: Record<EditorialState, string> = {
  rascunho: "Ainda não foi publicado: as alunas não veem.",
  pendente: "Publicado, com uma alteração salva que as alunas ainda NÃO veem.",
  publicado: "É o que as alunas veem agora.",
  despublicado: "Saiu do app das alunas. A última versão publicada continua guardada.",
  erro: "A última tentativa de publicar foi recusada pela validação. Corrija e publique de novo.",
};

export interface ContentRow {
  kind: ContentKind;
  id: string;
  state: ItemState;
  published: Record<string, unknown> | null;
  publishedVersion: number;
  publishedAt: string | null;
  draft: Record<string, unknown> | null;
  draftAt: string | null;
  lastError: string | null;
  origin: "seed" | "gestao";
  revision: number;
  updatedAt: string | null;
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown) => (typeof v === "string" ? v : null);
const int = (v: unknown, d = 0) => (Number.isInteger(v) ? (v as number) : d);

export function toContentRow(raw: unknown): ContentRow | null {
  if (!isObj(raw) || !isContentKind(raw.kind) || typeof raw.id !== "string" || !ITEM_ID_RE.test(raw.id)) return null;
  const state = raw.state === "publicado" || raw.state === "despublicado" ? raw.state : "rascunho";
  return {
    kind: raw.kind,
    id: raw.id,
    state,
    published: isObj(raw.published) ? raw.published : null,
    publishedVersion: int(raw.published_version),
    publishedAt: str(raw.published_at),
    draft: isObj(raw.draft) ? raw.draft : null,
    draftAt: str(raw.draft_at),
    lastError: str(raw.last_error),
    origin: raw.origin === "seed" ? "seed" : "gestao",
    revision: int(raw.revision, 1),
    updatedAt: str(raw.updated_at),
  };
}

export const toContentRows = (raw: unknown): ContentRow[] => (Array.isArray(raw) ? raw.map(toContentRow).filter((r): r is ContentRow => !!r) : []);

export function editorialState(r: Pick<ContentRow, "state" | "draft" | "lastError">): EditorialState {
  if (r.lastError) return "erro";
  if (r.state === "publicado") return r.draft ? "pendente" : "publicado";
  if (r.state === "despublicado") return "despublicado";
  return "rascunho";
}

/** Dado em edição: o rascunho, senão o publicado. */
export const workingData = (r: Pick<ContentRow, "draft" | "published">) => r.draft ?? r.published;

export interface HistoryEntry {
  id: number;
  action: "base" | "rascunho" | "descartar" | "publicar" | "despublicar" | "restaurar" | "erro";
  version: number;
  data: Record<string, unknown> | null;
  previous: Record<string, unknown> | null;
  note: string | null;
  actorEmail: string | null;
  createdAt: string;
}

export const HISTORY_LABEL: Record<HistoryEntry["action"], string> = {
  base: "Base inicial importada",
  rascunho: "Rascunho salvo",
  descartar: "Rascunho descartado",
  publicar: "Publicado",
  despublicar: "Despublicado",
  restaurar: "Versão restaurada como rascunho",
  erro: "Publicação recusada",
};

export function toHistory(raw: unknown): HistoryEntry[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((x) => {
    if (!isObj(x) || !Number.isInteger(x.id) || typeof x.action !== "string" || !(x.action in HISTORY_LABEL)) return [];
    return [
      {
        id: x.id as number,
        action: x.action as HistoryEntry["action"],
        version: int(x.version),
        data: isObj(x.data) ? x.data : null,
        previous: isObj(x.previous) ? x.previous : null,
        note: str(x.note),
        actorEmail: str(x.actor_email),
        createdAt: str(x.created_at) ?? "",
      },
    ];
  });
}

/** Leitura das alunas: publicados + itens da base que foram tirados do ar. */
export interface PublishedOverlay {
  items: { id: string; data: Record<string, unknown>; version: number }[];
  hidden: string[];
}

export function toOverlay(raw: unknown): PublishedOverlay | null {
  if (!isObj(raw) || !Array.isArray(raw.items) || !Array.isArray(raw.hidden)) return null;
  return {
    items: raw.items.flatMap((i) => (isObj(i) && typeof i.id === "string" && isObj(i.data) ? [{ id: i.id, data: i.data, version: int(i.version, 1) }] : [])),
    hidden: raw.hidden.filter((h): h is string => typeof h === "string"),
  };
}

/**
 * Mescla a base do repositório (JSON versionado) com o publicado no banco — UMA lista, sem catálogo paralelo:
 * - item no banco e publicado → versão do banco;
 * - item da base tirado do ar (despublicado / só rascunho) → some;
 * - item da base que o banco ainda não conhece → continua o do arquivo (antes da base inicial ser importada);
 * - item novo criado na Gestão e publicado → entra.
 * `adapt` valida/normaliza o dado do banco; dado inválido é ignorado (nunca quebra a tela das alunas).
 */
export function mergeOverlay<T extends { id: string }>(base: readonly T[], overlay: PublishedOverlay | null, adapt: (data: Record<string, unknown>, id: string) => T | null): T[] {
  if (!overlay) return [...base];
  const hidden = new Set(overlay.hidden);
  const pub = new Map<string, T>();
  for (const i of overlay.items) {
    const v = adapt(i.data, i.id);
    if (v && v.id === i.id) pub.set(i.id, v);
  }
  const out: T[] = [];
  const seen = new Set<string>();
  for (const b of base) {
    seen.add(b.id);
    if (pub.has(b.id)) out.push(pub.get(b.id) as T);
    else if (!hidden.has(b.id) && !overlay.items.some((i) => i.id === b.id)) out.push(b);
  }
  for (const [id, v] of pub) if (!seen.has(id)) out.push(v);
  return out;
}

/** Diferença campo a campo (primeiro nível) entre duas versões, para a revisão. */
export function changedFields(before: Record<string, unknown> | null, after: Record<string, unknown> | null): string[] {
  const keys = new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})]);
  return [...keys].filter((k) => JSON.stringify(before?.[k] ?? null) !== JSON.stringify(after?.[k] ?? null)).sort();
}

/** O que as alunas veem, calculado a partir das linhas da Gestão (mesma regra de `content_published`). */
export function overlayFromRows(rows: readonly ContentRow[]): PublishedOverlay {
  return {
    items: rows.filter((r) => r.state === "publicado" && r.published).map((r) => ({ id: r.id, data: r.published as Record<string, unknown>, version: r.publishedVersion })),
    hidden: rows.filter((r) => r.state !== "publicado" && r.origin === "seed").map((r) => r.id),
  };
}

/** Linha da fila de revisão. */
export interface QueueRow {
  kind: ContentKind;
  id: string;
  title: string;
  state: ItemState;
  hasDraft: boolean;
  draftAt: string | null;
  lastError: string | null;
  publishedVersion: number;
  updatedAt: string | null;
}

export function toQueue(raw: unknown): QueueRow[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((x) => {
    if (!isObj(x) || !isContentKind(x.kind) || typeof x.id !== "string") return [];
    return [
      {
        kind: x.kind,
        id: x.id,
        title: str(x.title) ?? x.id,
        state: x.state === "publicado" || x.state === "despublicado" ? x.state : "rascunho",
        hasDraft: x.has_draft === true,
        draftAt: str(x.draft_at),
        lastError: str(x.last_error),
        publishedVersion: int(x.published_version),
        updatedAt: str(x.updated_at),
      } satisfies QueueRow,
    ];
  });
}
