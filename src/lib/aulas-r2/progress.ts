/**
 * Progresso das aulas oficiais — parte PURA: formato devolvido ao navegador, leitura da resposta do
 * banco (`my_lesson_state`) e validação das intenções vindas do navegador (ID + números).
 */
import { LESSON_ID_RE } from "./media.ts";

export interface LessonProgressRow {
  lessonId: string;
  positionSec: number;
  durationSec: number | null;
  watchedPct: number;
  completedAt: string | null;
  lastWatchedAt: string;
}

export type LessonStateSnapshot =
  | { available: true; progress: LessonProgressRow[]; favorites: string[] }
  | { available: false; reason: "sem_funcao" | "erro"; progress: []; favorites: [] };

const num = (v: unknown, max: number) => (typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(0, Math.floor(v))) : 0);

/** Lê o JSON do banco. Só aulas que existem no catálogo oficial voltam ao navegador. */
export function parseLessonState(raw: unknown, knownLesson: (id: string) => boolean): { progress: LessonProgressRow[]; favorites: string[] } {
  const o = (raw ?? {}) as { progress?: unknown; favorites?: unknown };
  const progress: LessonProgressRow[] = [];
  for (const r of Array.isArray(o.progress) ? o.progress : []) {
    const x = r as Record<string, unknown>;
    const id = typeof x.lesson_id === "string" ? x.lesson_id : "";
    if (!LESSON_ID_RE.test(id) || !knownLesson(id)) continue;
    progress.push({
      lessonId: id,
      positionSec: num(x.position_sec, 86400),
      durationSec: typeof x.duration_sec === "number" && x.duration_sec > 0 ? Math.floor(x.duration_sec) : null,
      watchedPct: num(x.watched_pct, 100),
      completedAt: typeof x.completed_at === "string" ? x.completed_at : null,
      lastWatchedAt: typeof x.last_watched_at === "string" ? x.last_watched_at : new Date(0).toISOString(),
    });
  }
  const favorites = (Array.isArray(o.favorites) ? o.favorites : []).filter((id): id is string => typeof id === "string" && LESSON_ID_RE.test(id) && knownLesson(id));
  return { progress, favorites };
}

/** Intenção de salvar posição: só ID conhecido e números plausíveis. */
export function parsePositionInput(lessonId: unknown, positionSec: unknown, durationSec: unknown, knownLesson: (id: string) => boolean):
  | { ok: true; lessonId: string; positionSec: number; durationSec: number | null }
  | { ok: false } {
  if (typeof lessonId !== "string" || !LESSON_ID_RE.test(lessonId) || !knownLesson(lessonId)) return { ok: false };
  if (typeof positionSec !== "number" || !Number.isFinite(positionSec) || positionSec < 0 || positionSec > 86400) return { ok: false };
  if (durationSec !== null && (typeof durationSec !== "number" || !Number.isFinite(durationSec) || durationSec <= 0 || durationSec > 86400)) return { ok: false };
  return { ok: true, lessonId, positionSec: Math.floor(positionSec), durationSec: durationSec === null ? null : Math.round(durationSec) };
}

/** Função ausente no banco (migration ainda não aplicada): PostgREST PGRST202 / Postgres 42883. */
export function isMissingFunction(error: { code?: string; message?: string } | null | undefined): boolean {
  return !!error && (error.code === "PGRST202" || error.code === "42883");
}
