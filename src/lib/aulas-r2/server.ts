import "server-only";
import { cache } from "react";
import rawManifest from "@/content/aulas-midia.json";
import { getViewer, type Viewer } from "@/lib/auth/viewer";
import { canPreviewModules, readConfig } from "@/lib/config/env";
import { RateLimiter } from "@/lib/auth/rate-limit";
import { officialCatalog } from "@/lib/catalog";
import { buildCatalog, createCatalogApi } from "@/lib/catalog/build";
import { effectiveAssets } from "@/lib/gestao-conteudo/effective";
import { effectiveCatalogForViewer, publishedOverlay } from "@/lib/gestao-conteudo/published";
import { readR2Config } from "./config";
import { aulasViewFor, decideLessonPlayback, parseMediaManifest, readAulasMode, type AulasView, type AulasViewer, type LessonPlaybackDeny } from "./media";
import { presignLessonUrl } from "./sign";
import { isMissingFunction, parseLessonState, type LessonStateSnapshot } from "./progress";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * Aulas oficiais no R2 — parte de SERVIDOR. O manifesto (ID → chave no bucket) só é importado aqui;
 * a URL assinada só sai depois de reconferir sessão, acesso ativo e o portão da área de aulas.
 */

const parsed = parseMediaManifest(rawManifest);
if (!parsed.ok) throw new Error(`Manifesto de mídia das aulas inválido (src/content/aulas-midia.json):\n- ${parsed.errors.join("\n- ")}`);
const manifest = parsed.manifest;

/** IDs dos arquivos do manifesto do repositório (a chave nunca sai deste módulo). */
export const baseMediaAssetIds = () => Object.keys(manifest.assets);

/**
 * Catálogo oficial EFETIVO (base + publicado na Gestão, D192) e manifesto efetivo (base + arquivos registrados
 * e publicados), por requisição. Demo/sem conta → base do repositório.
 */
export const effectiveOfficialCatalog = cache(async () => createCatalogApi(buildCatalog(await effectiveCatalogForViewer(), null)));
const effectiveManifest = cache(async () => ({ ...manifest, assets: effectiveAssets(manifest.assets, await publishedOverlay("midia")) }));

export function toAulasViewer(viewer: Viewer): AulasViewer {
  if (viewer.kind === "member") return { kind: "member", roles: viewer.roles, preview: canPreviewModules(readConfig(), viewer.email) };
  // Modo demo só existe com NODE_ENV=development (readConfig); a prévia real exige ainda a variável explícita.
  if (viewer.kind === "demo") return { kind: "demo", realPreview: readConfig().authMode === "demo" && process.env.MVF_AULAS_DEMO_REAIS === "true" };
  return { kind: viewer.kind };
}

/** Qual área de aulas a pessoa vê (por requisição). */
export const getAulasView = cache(async (): Promise<{ view: AulasView; viewer: Viewer }> => {
  const viewer = await getViewer();
  return { view: aulasViewFor(toAulasViewer(viewer), readAulasMode(process.env)), viewer };
});

/** R2 configurado com a credencial de LEITURA? (só nomes; valores nunca saem daqui) */
export function r2Status() {
  const r = readR2Config(process.env);
  return r.ok ? { ok: true as const } : { ok: false as const, missing: r.missing, invalid: r.invalid };
}

export type LessonPlaybackResult = { ok: true; url: string; expiresAt: number } | { ok: false; code: LessonPlaybackDeny | "rate_limited" };

/** No máximo 90 URLs a cada 10 min por conta (por instância): cobre trocas de aula e renovações. */
const limiter = new RateLimiter(90, 10 * 60_000);

export async function resolveLessonPlayback(view: AulasView, viewer: Viewer, lessonId: unknown, now = Date.now()): Promise<LessonPlaybackResult> {
  const r2 = readR2Config(process.env);
  const [catalogApi, effManifest] = await Promise.all([effectiveOfficialCatalog(), effectiveManifest()]);
  const decision = decideLessonPlayback({
    view,
    viewerKind: viewer.kind,
    lessonId,
    getLesson: catalogApi.getLesson,
    manifest: effManifest,
    r2Ready: r2.ok && r2.config.bucket === manifest.bucket,
  });
  if (decision.kind === "deny") return { ok: false, code: decision.code };
  if (!r2.ok) return { ok: false, code: "unavailable" };
  if (!limiter.take(viewer.kind === "member" ? viewer.userId : "demo-local")) return { ok: false, code: "rate_limited" };
  try {
    const url = await presignLessonUrl(r2.config, decision.key, decision.ttlSec);
    return { ok: true, url, expiresAt: now + decision.ttlSec * 1000 };
  } catch {
    // Sem chave, URL nem e-mail no log.
    console.error("[aulas] falha ao assinar URL", { lessonId: typeof lessonId === "string" ? lessonId : "?" });
    return { ok: false, code: "unavailable" };
  }
}

/** Duração real (manifesto) do vídeo de uma aula OFICIAL; null sem arquivo. Usado na jornada da Dani (D185). */
export function lessonDurationSec(lessonId: string): number | null {
  const l = officialCatalog.getLesson(lessonId);
  if (!l || l.id !== lessonId || l.origin !== "oficial" || l.media.kind !== "proprio") return null;
  return manifest.assets[l.media.assetId]?.durationSec ?? null;
}

/** Para a página da aula: existe arquivo no manifesto (efetivo) para esta aula oficial? */
export async function hasLessonAsset(assetId: string | undefined): Promise<boolean> {
  return !!assetId && !!(await effectiveManifest()).assets[assetId];
}

/**
 * Estado inicial do progresso (sessão da aluna, função `my_lesson_state`). Função ausente
 * (migration não aplicada) ou falha → `available: false` com o motivo; a tela avisa que não está
 * salvando (nunca finge). Assistir continua funcionando: o acesso ao vídeo é decidido à parte.
 */
export async function loadLessonState(): Promise<LessonStateSnapshot> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("my_lesson_state");
  if (error) {
    if (!isMissingFunction(error)) console.error("[aulas] falha ao ler progresso", { code: error.code ?? "?" });
    return { available: false, reason: isMissingFunction(error) ? "sem_funcao" : "erro", progress: [], favorites: [] };
  }
  const api = await effectiveOfficialCatalog();
  const known = (id: string) => api.getLesson(id)?.id === id;
  return { available: true, ...parseLessonState(data, known) };
}
