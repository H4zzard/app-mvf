"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AlertCircle, Gauge, Loader2 } from "lucide-react";
import { requestLessonPlayback } from "@/app/(app)/aulas/actions";
import { LESSON_PLAYBACK_MESSAGE } from "@/lib/aulas-r2/media";
import { cn } from "@/lib/cn";

type Phase = { kind: "requesting" } | { kind: "loading" } | { kind: "ready" } | { kind: "error"; message: string };

/** Renovação antes de vencer: margem de 60 s. */
const EXPIRY_MARGIN_MS = 60_000;
/** Gravação da posição enquanto toca (além de pausa, fim e saída da tela). */
const SAVE_EVERY_SEC = 30;
/** Atualização só na tela (Continuar assistindo, % assistido). */
const UI_EVERY_SEC = 5;
const SPEEDS = [0.75, 1, 1.25, 1.5, 1.75, 2] as const;

/**
 * Player da aula oficial (HTML5 <video>, controles nativos: play/pausa, volume, avanço, tela cheia,
 * barra de progresso e duração real; + velocidade). O vídeo vem DIRETO do R2 por URL temporária
 * (HTTP Range: o navegador baixa só o trecho que toca). A URL é pedida ao servidor pelo ID da aula;
 * vencendo, é renovada do mesmo ponto (o servidor reconfere o acesso). Nada é guardado no aparelho.
 */
export function LessonVideo({
  lessonId,
  title,
  poster,
  startAt,
  onPosition,
}: {
  lessonId: string;
  title: string;
  poster: string;
  /** Posição salva (segundos) para continuar de onde parou. */
  startAt: number;
  onPosition: (positionSec: number, durationSec: number | null, persist: boolean) => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const expiresAt = useRef<number | null>(null);
  const resume = useRef<{ time: number; play: boolean } | null>(startAt > 5 ? { time: startAt, play: false } : null);
  const retried = useRef(false);
  const lastSaved = useRef(0);
  const lastUi = useRef(0);
  const report = useRef(onPosition);
  useEffect(() => {
    report.current = onPosition;
  });
  const [src, setSrc] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>({ kind: "requesting" });
  const [speed, setSpeed] = useState(1);

  const load = useCallback(
    async (keepPosition: boolean) => {
      const v = videoRef.current;
      if (keepPosition && v && v.currentTime > 0) resume.current = { time: v.currentTime, play: !v.paused };
      setPhase({ kind: "requesting" });
      let r: Awaited<ReturnType<typeof requestLessonPlayback>>;
      try {
        r = await requestLessonPlayback(lessonId);
      } catch {
        setPhase({ kind: "error", message: LESSON_PLAYBACK_MESSAGE.error });
        return;
      }
      if (!r.ok) {
        setPhase({ kind: "error", message: LESSON_PLAYBACK_MESSAGE[r.code] });
        return;
      }
      expiresAt.current = r.expiresAt;
      setSrc(r.url);
      setPhase({ kind: "loading" });
    },
    [lessonId],
  );

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- busca externa iniciada pela abertura da aula
    void load(false);
    const video = videoRef.current;
    const save = () => {
      const v = videoRef.current;
      if (v && v.currentTime > 0) report.current(v.currentTime, Number.isFinite(v.duration) ? v.duration : null, true);
    };
    const onHide = () => {
      if (document.visibilityState === "hidden") save();
    };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", save);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", save);
      // Sair da aula: grava o ponto, pausa e libera a conexão (nada continua baixando).
      save();
      if (video) {
        video.pause();
        video.removeAttribute("src");
        video.load();
      }
    };
  }, [load]);

  const expired = () => expiresAt.current !== null && Date.now() > expiresAt.current - EXPIRY_MARGIN_MS;

  function onError() {
    // URL vencida ou rede instável: renova UMA vez, do mesmo ponto. Depois, “Tentar de novo”.
    if (!retried.current) {
      retried.current = true;
      void load(true);
      return;
    }
    setPhase({ kind: "error", message: LESSON_PLAYBACK_MESSAGE.error });
  }

  function onLoadedMetadata() {
    const v = videoRef.current;
    if (!v) return;
    v.playbackRate = speed;
    const r = resume.current;
    resume.current = null;
    if (r && Number.isFinite(v.duration) && r.time < v.duration - 10) {
      v.currentTime = r.time;
      if (r.play) void v.play().catch(() => {});
    }
  }

  function onTimeUpdate() {
    const v = videoRef.current;
    if (!v || v.paused) return;
    const dur = Number.isFinite(v.duration) ? v.duration : null;
    if (Math.abs(v.currentTime - lastSaved.current) >= SAVE_EVERY_SEC) {
      lastSaved.current = v.currentTime;
      lastUi.current = v.currentTime;
      onPosition(v.currentTime, dur, true);
    } else if (Math.abs(v.currentTime - lastUi.current) >= UI_EVERY_SEC) {
      lastUi.current = v.currentTime;
      onPosition(v.currentTime, dur, false);
    }
  }

  function persistNow(atEnd = false) {
    const v = videoRef.current;
    if (!v) return;
    const dur = Number.isFinite(v.duration) ? v.duration : null;
    const pos = atEnd && dur ? dur : v.currentTime;
    if (pos <= 0) return;
    lastSaved.current = pos;
    onPosition(pos, dur, true);
  }

  function changeSpeed(next: number) {
    setSpeed(next);
    if (videoRef.current) videoRef.current.playbackRate = next;
  }

  return (
    <div className="space-y-2">
      <div className="relative aspect-video w-full overflow-hidden rounded-2xl bg-player shadow-raised">
        <video
          ref={videoRef}
          src={src ?? undefined}
          poster={poster}
          controls
          playsInline
          preload="metadata"
          controlsList="nodownload"
          aria-label={`Vídeo da aula ${title}`}
          onLoadedMetadata={onLoadedMetadata}
          onCanPlay={() => setPhase((p) => (p.kind === "error" ? p : { kind: "ready" }))}
          onWaiting={() => setPhase((p) => (p.kind === "ready" ? { kind: "loading" } : p))}
          onPlaying={() => {
            retried.current = false;
            setPhase({ kind: "ready" });
          }}
          onPlay={() => {
            if (expired()) void load(true);
          }}
          onSeeking={() => {
            if (expired()) void load(true);
          }}
          onTimeUpdate={onTimeUpdate}
          onPause={() => persistNow()}
          onEnded={() => persistNow(true)}
          onRateChange={() => {
            const r = videoRef.current?.playbackRate;
            if (r && r !== speed) setSpeed(r);
          }}
          onError={src ? onError : undefined}
          className="size-full bg-player object-contain"
        />
        {phase.kind === "requesting" || phase.kind === "loading" ? (
          <div role="status" className="pointer-events-none absolute inset-0 grid place-items-center">
            <span className="flex items-center gap-2 rounded-full bg-wine/85 px-3 py-1.5 text-sm text-on-wine">
              <Loader2 aria-hidden className="size-4 animate-spin motion-reduce:animate-none" />
              Carregando vídeo…
            </span>
          </div>
        ) : null}
        {phase.kind === "error" ? (
          <div role="alert" className="absolute inset-0 grid place-items-center bg-wine/90 p-6 text-center text-on-wine">
            <div className="max-w-xs space-y-3">
              <AlertCircle aria-hidden className="mx-auto size-7" />
              <p className="text-sm">{phase.message}</p>
              <button
                type="button"
                onClick={() => {
                  retried.current = false;
                  void load(true);
                }}
                className="min-h-11 rounded-lg bg-canvas px-4 text-sm font-semibold text-accent"
              >
                Tentar de novo
              </button>
            </div>
          </div>
        ) : null}
      </div>
      <div className="flex flex-wrap items-center justify-end gap-1 sm:gap-1.5" role="group" aria-label="Velocidade do vídeo">
        <Gauge aria-hidden className="size-4 text-muted" />
        <span className="mr-1 text-xs text-muted max-sm:sr-only">Velocidade</span>
        {SPEEDS.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => changeSpeed(s)}
            aria-pressed={speed === s}
            className={cn(
              "min-h-10 min-w-11 rounded-lg px-1.5 text-xs font-semibold tabular-nums",
              speed === s ? "bg-brand text-paper shadow-sm" : "bg-card text-fg ring-1 ring-line hover:ring-brand/40",
            )}
          >
            {String(s).replace(".", ",")}×
          </button>
        ))}
      </div>
    </div>
  );
}
