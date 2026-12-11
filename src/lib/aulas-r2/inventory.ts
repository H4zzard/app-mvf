/**
 * Inventário do bucket de aulas (puro). Recebe a listagem do R2 (chave, tamanho, tipo) e organiza
 * por pasta, sem alterar nomes (espaços, acentos e símbolos preservados). A ordem só usa a numeração
 * que EXISTE no nome do arquivo; sem número, a aula fica “ordem a revisar” (nada é inventado).
 */

export interface ListedObject {
  key: string;
  size: number;
  contentType: string | null;
  lastModified: string | null;
}

export interface InventoryFile extends ListedObject {
  folder: string;
  name: string;
  extension: string;
  isVideo: boolean;
  /** Número no início do nome (“01 - …”, “Aula 3 …”). null = sem numeração. */
  order: number | null;
}

export interface InventoryFolder {
  folder: string;
  files: InventoryFile[];
  videos: number;
  bytes: number;
  /** Algum vídeo sem número, ou números repetidos: a ordem precisa de revisão humana. */
  orderNeedsReview: boolean;
}

export const VIDEO_EXTENSIONS = new Set(["mp4", "m4v", "mov", "webm", "mkv"]);

/** Franquia gratuita de armazenamento do R2 (Standard): 10 GB-mês por CONTA, não por bucket. */
export const R2_FREE_STORAGE_BYTES = 10 * 1000 ** 3;
/** Meta operacional pedida: manter a conta abaixo de 9 GB. */
export const OPERATIONAL_LIMIT_BYTES = 9 * 1000 ** 3;

export function describeKey(o: ListedObject): InventoryFile {
  const slash = o.key.lastIndexOf("/");
  const folder = slash >= 0 ? o.key.slice(0, slash) : "";
  const name = slash >= 0 ? o.key.slice(slash + 1) : o.key;
  const dot = name.lastIndexOf(".");
  const extension = dot > 0 ? name.slice(dot + 1).toLowerCase() : "";
  const isVideo = VIDEO_EXTENSIONS.has(extension) || (o.contentType ?? "").startsWith("video/");
  const m = name.match(/^\s*(?:aula\s*)?(\d{1,3})(?!\d)/i);
  return { ...o, folder, name, extension, isVideo, order: m ? Number(m[1]) : null };
}

const collator = new Intl.Collator("pt-BR", { numeric: true, sensitivity: "base" });

export function buildInventory(objects: ListedObject[]): { folders: InventoryFolder[]; totalBytes: number; totalObjects: number; totalVideos: number; folderMarkers: string[] } {
  // “Pastas” vazias criadas pelo painel aparecem como chave terminada em “/” com 0 bytes.
  const folderMarkers = objects.filter((o) => o.key.endsWith("/") && o.size === 0).map((o) => o.key);
  const files = objects.filter((o) => !(o.key.endsWith("/") && o.size === 0)).map(describeKey);
  const byFolder = new Map<string, InventoryFile[]>();
  for (const f of files) byFolder.set(f.folder, [...(byFolder.get(f.folder) ?? []), f]);
  const folders = [...byFolder.entries()]
    .sort(([a], [b]) => collator.compare(a, b))
    .map(([folder, list]) => {
      const sorted = [...list].sort((a, b) => (a.order ?? Infinity) - (b.order ?? Infinity) || collator.compare(a.name, b.name));
      const videos = sorted.filter((f) => f.isVideo);
      const nums = videos.map((v) => v.order);
      const orderNeedsReview = nums.some((n) => n === null) || new Set(nums).size !== nums.length;
      return { folder, files: sorted, videos: videos.length, bytes: sorted.reduce((s, f) => s + f.size, 0), orderNeedsReview };
    });
  return {
    folders,
    totalBytes: files.reduce((s, f) => s + f.size, 0),
    totalObjects: files.length,
    totalVideos: files.filter((f) => f.isVideo).length,
    folderMarkers,
  };
}

export function formatBytes(n: number): string {
  if (n >= 1000 ** 3) return `${(n / 1000 ** 3).toFixed(2)} GB`;
  if (n >= 1000 ** 2) return `${(n / 1000 ** 2).toFixed(1)} MB`;
  if (n >= 1000) return `${(n / 1000).toFixed(0)} kB`;
  return `${n} B`;
}

export function formatDuration(sec: number): string {
  const s = Math.round(sec);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  return h ? `${h}h${String(m).padStart(2, "0")}m${String(r).padStart(2, "0")}s` : `${m}m${String(r).padStart(2, "0")}s`;
}
