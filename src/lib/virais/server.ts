import "server-only";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { readConfig } from "@/lib/config/env";
import { RateLimiter } from "@/lib/auth/rate-limit";
import type { Viewer } from "@/lib/auth/viewer";
import { createViralCatalog, publicImageUrl, toViralCard, viralCatalog } from "./index";
import { effectiveProductCatalog, effectiveViralsForViewer } from "@/lib/gestao-conteudo/published";
import { decidePlayback, type PlaybackDecision, type ViewerKind } from "./media";
import type { ImageAsset, ViralCard } from "./types";

/**
 * Resolução de mídia no SERVIDOR. A chave de serviço só é usada aqui, depois da autorização e com
 * o caminho tirado do catálogo (nunca do navegador). O vídeo vai direto do Storage para a aluna:
 * nenhum byte de vídeo passa pela Vercel.
 */

/** Prazo das URLs de IMAGEM hospedadas em Storage (miniaturas/produto fora de /public). */
const IMAGE_TTL_SEC = 6 * 60 * 60;

export const viewerKind = (v: Viewer): ViewerKind => v.kind;

const storageReady = () => {
  const c = readConfig();
  return !!c.supabase && !!c.serviceRoleKey;
};

/** Imagens: locais saem direto; as do Storage são assinadas em lote (só para quem já pode ver a página). */
async function imageUrls(refs: (ImageAsset | null)[]): Promise<(string | null)[]> {
  const out = refs.map((r) => publicImageUrl(r));
  const remote = refs.map((r, i) => ({ r, i })).filter((x): x is { r: ImageAsset; i: number } => !!x.r && x.r.provider === "supabase" && !!x.r.bucket);
  if (!remote.length || !storageReady()) return out;
  const admin = createSupabaseAdminClient();
  if (!admin) return out;
  const byBucket = new Map<string, { r: ImageAsset; i: number }[]>();
  for (const x of remote) byBucket.set(x.r.bucket as string, [...(byBucket.get(x.r.bucket as string) ?? []), x]);
  for (const [bucket, items] of byBucket) {
    const { data, error } = await admin.storage.from(bucket).createSignedUrls(items.map((x) => x.r.key), IMAGE_TTL_SEC);
    if (error || !data) continue; // sem imagem → fallback visual (nunca quebra a página)
    data.forEach((d, k) => {
      if (d.signedUrl && !d.error) out[items[k].i] = d.signedUrl;
    });
  }
  return out;
}

/** Cards que este visitante pode ver (alunas: só publicados). */
/** Catálogo de virais desta requisição: base + publicado na Gestão (D192) para contas reais; demo = base. */
async function catalogFor(viewer: ViewerKind) {
  return viewer === "member" ? createViralCatalog(await effectiveViralsForViewer()) : viralCatalog;
}

export async function viralCardsFor(viewer: ViewerKind): Promise<ViralCard[]> {
  const [catalog, products] = await Promise.all([catalogFor(viewer), effectiveProductCatalog()]);
  const videos = catalog.visibleTo(viewer);
  const thumbs = await imageUrls(videos.map((v) => v.thumbnail));
  const productImages = await imageUrls(videos.map((v) => v.product?.image ?? null));
  return videos.map((v, i) => toViralCard(v, { thumbnail: thumbs[i], productImage: productImages[i] }, products));
}

export type PlaybackResult =
  | { ok: true; url: string; expiresAt: number | null }
  | { ok: false; code: Extract<PlaybackDecision, { kind: "deny" }>["code"] | "rate_limited" };

/** No máximo 60 pedidos de URL a cada 10 min por aluna (por instância). */
const limiter = new RateLimiter(60, 10 * 60_000);

export async function resolvePlayback(viewer: Viewer, id: unknown, now = Date.now()): Promise<PlaybackResult> {
  const catalog = await catalogFor(viewerKind(viewer));
  const decision = decidePlayback({ viewer: viewerKind(viewer), id, find: catalog.get, storageReady: storageReady() });
  if (decision.kind === "deny") return { ok: false, code: decision.code };
  if (decision.kind === "local") return { ok: true, url: decision.url, expiresAt: null };

  const who = viewer.kind === "member" ? viewer.userId : "anon";
  if (!limiter.take(who)) return { ok: false, code: "rate_limited" };
  const admin = createSupabaseAdminClient();
  if (!admin) return { ok: false, code: "unavailable" };
  const { data, error } = await admin.storage.from(decision.bucket).createSignedUrl(decision.key, decision.ttlSec);
  if (error || !data?.signedUrl) {
    console.error("[virais] falha ao assinar URL", { id: typeof id === "string" ? id : "?", status: (error as { status?: number } | null)?.status ?? null });
    return { ok: false, code: "unavailable" };
  }
  return { ok: true, url: data.signedUrl, expiresAt: now + decision.ttlSec * 1000 };
}
