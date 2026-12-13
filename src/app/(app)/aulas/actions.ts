"use server";
/**
 * Aulas oficiais (R2): reprodução e progresso. Cada chamada REAUTORIZA no servidor:
 * sessão (getClaims) → acesso ativo (my_access: compra, liberação manual ou equipe) → portão da área
 * de aulas (MVF_AULAS_MODE) → aula existente no catálogo OFICIAL. O navegador manda só o ID da aula;
 * nunca caminho de arquivo, URL ou usuária. Falha fechado, sem detalhe técnico.
 */
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { effectiveOfficialCatalog, getAulasView, resolveLessonPlayback, type LessonPlaybackResult } from "@/lib/aulas-r2/server";
import { LESSON_ID_RE } from "@/lib/aulas-r2/media";
import { isMissingFunction, parsePositionInput } from "@/lib/aulas-r2/progress";

/** Aula oficial no catálogo EFETIVO (base + publicado na Gestão, D192). */
const isOfficialIn = (api: Awaited<ReturnType<typeof effectiveOfficialCatalog>>) => (id: string) => {
  const l = api.getLesson(id);
  return !!l && l.id === id && l.origin === "oficial";
};

export async function requestLessonPlayback(lessonId: unknown): Promise<LessonPlaybackResult> {
  try {
    const { view, viewer } = await getAulasView();
    return await resolveLessonPlayback(view, viewer, lessonId);
  } catch {
    return { ok: false, code: "unavailable" }; // falha de banco/Auth: fecha
  }
}

type WriteResult = { ok: true } | { ok: false; code: "forbidden" | "invalid" | "unavailable" };

async function memberClient(): Promise<{ ok: true; supabase: Awaited<ReturnType<typeof createSupabaseServerClient>> } | { ok: false; code: "forbidden" }> {
  const { view, viewer } = await getAulasView();
  if (view !== "real" || viewer.kind !== "member") return { ok: false, code: "forbidden" };
  return { ok: true, supabase: await createSupabaseServerClient() };
}

function failure(error: { code?: string; message?: string }): WriteResult {
  if (isMissingFunction(error)) return { ok: false, code: "unavailable" };
  if (error.code === "42501" || error.code === "28000") return { ok: false, code: "forbidden" };
  if (error.code === "22023") return { ok: false, code: "invalid" };
  console.error("[aulas] falha ao salvar progresso", { code: error.code ?? "?" });
  return { ok: false, code: "unavailable" };
}

export async function saveLessonPosition(lessonId: unknown, positionSec: unknown, durationSec: unknown): Promise<WriteResult> {
  try {
    const input = parsePositionInput(lessonId, positionSec, durationSec, isOfficialIn(await effectiveOfficialCatalog()));
    if (!input.ok) return { ok: false, code: "invalid" };
    const c = await memberClient();
    if (!c.ok) return c;
    const { error } = await c.supabase.rpc("lesson_progress_save", { p_lesson_id: input.lessonId, p_position_sec: input.positionSec, p_duration_sec: input.durationSec });
    return error ? failure(error) : { ok: true };
  } catch {
    return { ok: false, code: "unavailable" };
  }
}

export async function setLessonCompleted(lessonId: unknown, done: unknown): Promise<({ ok: true; completedAt: string | null }) | Exclude<WriteResult, { ok: true }>> {
  try {
    if (typeof lessonId !== "string" || !LESSON_ID_RE.test(lessonId) || !isOfficialIn(await effectiveOfficialCatalog())(lessonId) || typeof done !== "boolean") return { ok: false, code: "invalid" };
    const c = await memberClient();
    if (!c.ok) return c;
    const { data, error } = await c.supabase.rpc("lesson_set_completed", { p_lesson_id: lessonId, p_done: done });
    if (error) return failure(error) as Exclude<WriteResult, { ok: true }>;
    const completedAt = (data as { completed_at?: unknown } | null)?.completed_at;
    return { ok: true, completedAt: typeof completedAt === "string" ? completedAt : null };
  } catch {
    return { ok: false, code: "unavailable" };
  }
}

export async function setLessonFavorite(lessonId: unknown, on: unknown): Promise<WriteResult> {
  try {
    if (typeof lessonId !== "string" || !LESSON_ID_RE.test(lessonId) || !isOfficialIn(await effectiveOfficialCatalog())(lessonId) || typeof on !== "boolean") return { ok: false, code: "invalid" };
    const c = await memberClient();
    if (!c.ok) return c;
    const { error } = await c.supabase.rpc("lesson_favorite_set", { p_lesson_id: lessonId, p_on: on });
    return error ? failure(error) : { ok: true };
  } catch {
    return { ok: false, code: "unavailable" };
  }
}
