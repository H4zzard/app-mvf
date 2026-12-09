import "server-only";
import { FIRST_ACCESS_SIGNED_TTL_SEC, FIRST_ACCESS_VIDEOS, isSafeLocalSrc, isSafeStorageKey, type FirstAccessVideoId, type ResolvedVideoSource } from "@/config/primeiro-acesso";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

/**
 * Resolve os vídeos do primeiro acesso NO SERVIDOR, só para quem já passou pelo portão.
 * Bucket privado → URL assinada de curta duração (nunca pública, nunca guardada). Falha → `null`
 * (a tela diz que o vídeo não carregou; nada de URL inventada).
 */
export async function resolveFirstAccessVideos(): Promise<Record<FirstAccessVideoId, ResolvedVideoSource | null>> {
  const out = {} as Record<FirstAccessVideoId, ResolvedVideoSource | null>;
  for (const v of FIRST_ACCESS_VIDEOS) {
    const s = v.source;
    if (!s) {
      out[v.id] = null;
    } else if (s.provider === "local") {
      out[v.id] = isSafeLocalSrc(s.src) ? { src: s.src, poster: s.poster, captions: s.captions } : null;
    } else {
      const admin = createSupabaseAdminClient();
      if (!admin || !isSafeStorageKey(s.key)) {
        out[v.id] = null;
        continue;
      }
      const { data, error } = await admin.storage.from(s.bucket).createSignedUrl(s.key, FIRST_ACCESS_SIGNED_TTL_SEC);
      if (error || !data?.signedUrl) console.error("[primeiro-acesso] falha ao assinar vídeo", { id: v.id });
      out[v.id] = data?.signedUrl ? { src: data.signedUrl, poster: s.poster, captions: s.captions } : null;
    }
  }
  return out;
}
