"use client";

/**
 * Contexto da área de aulas, decidido NO SERVIDOR (`src/app/(app)/aulas/layout.tsx`):
 *  - "demo": demonstração local (catálogo oficial + aulas de EXEMPLO rotuladas; progresso em memória);
 *  - "real": alunas com acesso — SÓ aulas oficiais, vídeo do R2 por URL assinada e progresso no Supabase.
 *
 * Progresso real: posição, % assistido, concluídas e favoritas. Fonte de verdade = banco (funções
 * `lesson_*`). Nada vai para o armazenamento do aparelho. Sem banco pronto (migration não aplicada ou
 * falha), a tela diz que o progresso não está sendo salvo — nunca finge que salvou.
 */
import { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";
import { catalog, officialCatalog } from "@/lib/catalog";
import { buildCatalog, createCatalogApi, type CatalogApi } from "@/lib/catalog/build";
import type { CatalogFile } from "@/types/catalog";
import { memberArea, type MemberArea } from "@/demo/member-area";
import { useDemo } from "@/components/demo/demo-provider";
import { saveLessonPosition, setLessonCompleted, setLessonFavorite } from "@/app/(app)/aulas/actions";
import type { LessonStateSnapshot, LessonProgressRow } from "@/lib/aulas-r2/progress";

export type AulasMode = "demo" | "real";

export interface LessonState {
  /** memoria = demo; servidor = Supabase; indisponivel = não está salvando (motivo na tela). */
  persistence: "memoria" | "servidor" | "indisponivel";
  isLessonDone: (id: string) => boolean;
  /** Concluir/desmarcar AULA. Nunca conclui ação prática do plano. */
  setLessonDone: (id: string, done: boolean) => void;
  progressOf: (id: string) => LessonProgressRow | undefined;
  /** Atualiza a posição; `persist` grava no servidor (o player chama a cada ~30 s, pausa, fim e saída). */
  reportPosition: (id: string, positionSec: number, durationSec: number | null, persist: boolean) => void;
  isFavorite: (id: string) => boolean;
  toggleFavorite: (id: string) => void;
  /** Aulas por última vez assistida (mais recente primeiro). */
  recentIds: string[];
  favoriteIds: string[];
  /** Aviso honesto quando algo não foi salvo (sem detalhe técnico). */
  notice: string | null;
}

interface AulasContextValue {
  mode: AulasMode;
  api: CatalogApi;
  area: MemberArea;
  state: LessonState;
}

const Ctx = createContext<AulasContextValue | null>(null);

const DEMO_AREA = memberArea(catalog);
const REAL_AREA = memberArea(officialCatalog, { onlyWithLessons: true });

export function useAulas(): AulasContextValue {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAulas fora da área de aulas");
  return v;
}

/* --------------------------------- Demo --------------------------------- */

export function DemoAulasProvider({ catalogMode = "demo", children }: { catalogMode?: AulasMode; children: React.ReactNode }) {
  const demo = useDemo();
  const [progress, setProgress] = useState<Record<string, LessonProgressRow>>({});
  // Prévia real local: concluídas em memória (o estado da demo só conhece as aulas de exemplo).
  const [doneReal, setDoneReal] = useState<string[]>([]);
  const isLessonDone = useCallback((id: string) => (catalogMode === "real" ? doneReal.includes(id) : demo.isLessonDone(id)), [catalogMode, doneReal, demo]);
  const setLessonDone = useCallback(
    (id: string, done: boolean) => (catalogMode === "real" ? setDoneReal((d) => (done ? [...d.filter((x) => x !== id), id] : d.filter((x) => x !== id))) : demo.setLessonDone(id, done)),
    [catalogMode, demo],
  );
  const [favorites, setFavorites] = useState<string[]>([]);
  const state = useMemo<LessonState>(
    () => ({
      persistence: "memoria",
      isLessonDone,
      setLessonDone,
      progressOf: (id) => progress[id],
      reportPosition: (id, positionSec, durationSec) =>
        setProgress((p) => ({ ...p, [id]: mergePosition(p[id], id, positionSec, durationSec) })),
      isFavorite: (id) => favorites.includes(id),
      toggleFavorite: (id) => setFavorites((f) => (f.includes(id) ? f.filter((x) => x !== id) : [id, ...f])),
      recentIds: recentOf(progress),
      favoriteIds: favorites,
      notice: null,
    }),
    [isLessonDone, setLessonDone, progress, favorites],
  );
  const value = catalogMode === "real" ? { mode: "real" as const, api: officialCatalog, area: REAL_AREA, state } : { mode: "demo" as const, api: catalog, area: DEMO_AREA, state };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/* --------------------------------- Real --------------------------------- */

const SAVE_FAILED = "Não foi possível salvar agora. Seu progresso volta a ser salvo quando a conexão normalizar.";

export function RealAulasProvider({ initial, catalogFile, children }: { initial: LessonStateSnapshot; catalogFile?: CatalogFile; children: React.ReactNode }) {
  const available = initial.available;
  // Catálogo efetivo vindo do servidor (base + publicado na Gestão); sem ele, o oficial do repositório.
  const { api, area } = useMemo(() => {
    if (!catalogFile) return { api: officialCatalog, area: REAL_AREA };
    const a = createCatalogApi(buildCatalog(catalogFile, null));
    return { api: a, area: memberArea(a, { onlyWithLessons: true }) };
  }, [catalogFile]);
  const [progress, setProgress] = useState<Record<string, LessonProgressRow>>(() => Object.fromEntries(initial.progress.map((p) => [p.lessonId, p])));
  const [favorites, setFavorites] = useState<string[]>(initial.favorites);
  const [notice, setNotice] = useState<string | null>(available ? null : initial.reason === "erro" ? "Não foi possível carregar seu progresso agora. Os vídeos funcionam normalmente." : "Seu progresso nas aulas ainda não está sendo salvo. Os vídeos funcionam normalmente.");
  const inflight = useRef(false);

  const fail = useCallback(() => setNotice(SAVE_FAILED), []);

  const setLessonDone = useCallback(
    (id: string, done: boolean) => {
      if (!available) return;
      const before = progress[id];
      setProgress((p) => ({ ...p, [id]: { ...(p[id] ?? emptyRow(id)), completedAt: done ? new Date().toISOString() : null } }));
      void setLessonCompleted(id, done).catch(() => ({ ok: false as const })).then((r) => {
        if (r.ok) {
          setNotice(null);
          setProgress((p) => ({ ...p, [id]: { ...(p[id] ?? emptyRow(id)), completedAt: r.completedAt } }));
        } else {
          setProgress((p) => {
            const next = { ...p };
            if (before) next[id] = before;
            else delete next[id];
            return next;
          });
          fail();
        }
      });
    },
    [available, progress, fail],
  );

  const pending = useRef<{ id: string; pos: number; dur: number | null } | null>(null);
  const flush = useCallback(async () => {
    if (inflight.current) return;
    inflight.current = true;
    try {
      // Envia sempre a posição MAIS RECENTE; o que chegar durante o envio sai na volta seguinte.
      while (pending.current) {
        const next = pending.current;
        pending.current = null;
        try {
          const r = await saveLessonPosition(next.id, next.pos, next.dur);
          if (r.ok) setNotice(null);
          else fail();
        } catch {
          fail();
        }
      }
    } finally {
      inflight.current = false;
    }
  }, [fail]);

  const reportPosition = useCallback(
    (id: string, positionSec: number, durationSec: number | null, persist: boolean) => {
      setProgress((p) => ({ ...p, [id]: mergePosition(p[id], id, positionSec, durationSec) }));
      if (!available || !persist) return;
      pending.current = { id, pos: Math.floor(Math.max(0, positionSec)), dur: durationSec ? Math.round(durationSec) : null };
      void flush();
    },
    [available, flush],
  );

  const toggleFavorite = useCallback(
    (id: string) => {
      if (!available) return;
      const on = !favorites.includes(id);
      setFavorites((f) => (on ? [id, ...f] : f.filter((x) => x !== id)));
      void setLessonFavorite(id, on).catch(() => ({ ok: false as const })).then((r) => {
        if (r.ok) return setNotice(null);
        setFavorites((f) => (on ? f.filter((x) => x !== id) : [id, ...f]));
        fail();
      });
    },
    [available, favorites, fail],
  );

  const state = useMemo<LessonState>(
    () => ({
      persistence: available ? "servidor" : "indisponivel",
      isLessonDone: (id) => !!progress[id]?.completedAt,
      setLessonDone,
      progressOf: (id) => progress[id],
      reportPosition,
      isFavorite: (id) => favorites.includes(id),
      toggleFavorite,
      recentIds: recentOf(progress),
      favoriteIds: favorites,
      notice,
    }),
    [available, progress, favorites, notice, setLessonDone, reportPosition, toggleFavorite],
  );
  return <Ctx.Provider value={{ mode: "real", api, area, state }}>{children}</Ctx.Provider>;
}

/* ------------------------------- Auxiliares ------------------------------- */

function emptyRow(lessonId: string): LessonProgressRow {
  return { lessonId, positionSec: 0, durationSec: null, watchedPct: 0, completedAt: null, lastWatchedAt: new Date().toISOString() };
}

function mergePosition(prev: LessonProgressRow | undefined, lessonId: string, positionSec: number, durationSec: number | null): LessonProgressRow {
  const base = prev ?? emptyRow(lessonId);
  const dur = durationSec && durationSec > 0 ? durationSec : base.durationSec;
  const pct = dur ? Math.min(100, Math.floor((Math.max(0, positionSec) * 100) / dur)) : 0;
  return { ...base, positionSec: Math.max(0, positionSec), durationSec: dur, watchedPct: Math.max(base.watchedPct, pct), lastWatchedAt: new Date().toISOString() };
}

function recentOf(progress: Record<string, LessonProgressRow>): string[] {
  return Object.values(progress)
    .filter((p) => p.positionSec > 0 || p.watchedPct > 0)
    .sort((a, b) => b.lastWatchedAt.localeCompare(a.lastWatchedAt))
    .map((p) => p.lessonId);
}
