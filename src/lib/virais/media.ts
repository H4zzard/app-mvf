/**
 * Camada de resolução de mídia (parte PURA): regras de chave, prazo da URL temporária e a decisão
 * de quem pode receber qual URL. A execução (assinar no Supabase) fica em `server.ts`.
 *
 * Provedores:
 *  - supabase: bucket PRIVADO; URL assinada curta, gerada no servidor depois da autorização.
 *  - r2: preparado no contrato; ainda NÃO implementado (responde “indisponível”, nunca finge).
 *  - local: arquivo em /public (miniaturas versionadas) ou, só na demo local, em /public/media-local
 *    (fora do Git) para testar o player sem Storage.
 */
import type { MediaRef, ViralVideo } from "./types.ts";

/** Limite por arquivo do Supabase Free. */
export const MAX_VIDEO_BYTES = 50 * 1024 * 1024;
export const DEFAULT_BUCKET = "videos-virais";
/** Pasta (dentro de /public) dos vídeos da demo local. Está no .gitignore. */
export const LOCAL_MEDIA_DIR = "media-local";

const KEY_RE = /^[a-z0-9][a-z0-9_-]*(?:\/[a-z0-9][a-z0-9_.-]*)*$/;
const BUCKET_RE = /^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/;
export const VIRAL_ID_RE = /^[a-z0-9][a-z0-9-]{2,63}$/;

/** Chave relativa e segura: sem “..”, sem barra inicial, sem URL, sem espaços. */
export function isSafeKey(key: unknown): key is string {
  return typeof key === "string" && key.length <= 200 && KEY_RE.test(key) && !key.includes("..") && !key.includes("//");
}

export function checkMediaRef(ref: MediaRef, ext: readonly string[]): string[] {
  const errs: string[] = [];
  if (!isSafeKey(ref.key)) errs.push(`chave de arquivo inválida (“${String(ref.key)}”): use minúsculas, números, - _ . e /, sem “..”`);
  else if (!ext.some((e) => ref.key.endsWith(e))) errs.push(`chave “${ref.key}” precisa terminar em ${ext.join(" ou ")}`);
  if (ref.provider === "local") {
    if (ref.bucket !== null) errs.push("arquivo local não usa bucket (deixe null)");
  } else if (typeof ref.bucket !== "string" || !BUCKET_RE.test(ref.bucket)) errs.push(`bucket inválido para ${ref.provider}`);
  return errs;
}

/**
 * Prazo da URL temporária do vídeo: o bastante para assistir, pausar e rever (10× a duração),
 * nunca menos de 15 min nem mais de 1 h. Expirou? O player pede outra (sem perder o ponto).
 */
export function signedUrlTtlSec(durationSec: number): number {
  return Math.min(3600, Math.max(900, Math.ceil(durationSec * 10)));
}

/** URL pública de um arquivo LOCAL (servido de /public). */
export const localUrl = (key: string) => `/${key}`;
/** Onde a demo local procura o vídeo de um item hospedado em Storage. */
export const localMirrorKey = (ref: MediaRef) => `${LOCAL_MEDIA_DIR}/${ref.bucket ?? "local"}/${ref.key}`;

export type ViewerKind = "demo" | "member" | "anonymous" | "denied" | "unconfigured";

/** Quem vê o quê: alunas só PUBLICADOS; a demo local vê também rascunho/revisão (rotulados). */
export function isVisibleTo(v: Pick<ViralVideo, "status">, viewer: ViewerKind): boolean {
  if (viewer === "member") return v.status === "publicado";
  if (viewer === "demo") return v.status !== "arquivado";
  return false;
}

export type PlaybackDecision =
  | { kind: "sign"; provider: "supabase"; bucket: string; key: string; ttlSec: number }
  | { kind: "local"; url: string }
  | { kind: "deny"; code: "unauthenticated" | "forbidden" | "invalid" | "not_found" | "unavailable" };

/**
 * Decide a reprodução SÓ com o ID (nunca com caminho vindo do navegador): valida o ID, busca o item
 * no catálogo autorizado, confere sessão, matrícula ativa e status publicado. Falha fechado.
 */
export function decidePlayback(input: {
  viewer: ViewerKind;
  id: unknown;
  find: (id: string) => ViralVideo | undefined;
  /** Supabase com chave de servidor configurada. */
  storageReady: boolean;
}): PlaybackDecision {
  const { viewer } = input;
  if (viewer === "anonymous" || viewer === "unconfigured") return { kind: "deny", code: "unauthenticated" };
  if (viewer === "denied") return { kind: "deny", code: "forbidden" };
  if (typeof input.id !== "string" || !VIRAL_ID_RE.test(input.id)) return { kind: "deny", code: "invalid" };
  const video = input.find(input.id);
  if (!video || !isVisibleTo(video, viewer)) return { kind: "deny", code: "not_found" };
  const ref = video.video;
  // Demo local: nunca chama Storage; usa a cópia local (se não existir, o player mostra o erro).
  if (viewer === "demo") return { kind: "local", url: localUrl(ref.provider === "local" ? ref.key : localMirrorKey(ref)) };
  if (ref.provider === "supabase") {
    if (!input.storageReady || !ref.bucket) return { kind: "deny", code: "unavailable" };
    return { kind: "sign", provider: "supabase", bucket: ref.bucket, key: ref.key, ttlSec: signedUrlTtlSec(video.video.durationSec) };
  }
  // r2 ainda não implementado; local não é usado por alunas (vídeo não vai para o Git).
  return { kind: "deny", code: "unavailable" };
}

/** Mensagens da tela para cada recusa (sem detalhe técnico). */
export const PLAYBACK_MESSAGE: Record<Extract<PlaybackDecision, { kind: "deny" }>["code"] | "rate_limited" | "error", string> = {
  unauthenticated: "Sua sessão terminou. Entre de novo para assistir.",
  forbidden: "Seu acesso não está ativo no momento.",
  invalid: "Vídeo não encontrado.",
  not_found: "Este vídeo não está disponível.",
  unavailable: "O vídeo está temporariamente indisponível. Tente mais tarde.",
  rate_limited: "Muitos pedidos em pouco tempo. Aguarde alguns minutos e tente de novo.",
  error: "Não foi possível carregar o vídeo.",
};
