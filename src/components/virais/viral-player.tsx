"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AlertCircle, Bookmark, BookmarkCheck, Loader2, RotateCcw, RotateCw, ShoppingBag, WandSparkles, X } from "lucide-react";
import { requestViralPlayback } from "@/app/(app)/videos-virais/actions";
import { PLAYBACK_MESSAGE } from "@/lib/virais/media";
import { formatDate, formatDuration, formatGmvFull } from "@/lib/virais/format";
import type { ViralCard } from "@/lib/virais/types";
import { STATUS_LABEL } from "./viral-card";
import { cn } from "@/lib/cn";

type Phase = { kind: "requesting" } | { kind: "loading" } | { kind: "ready" } | { kind: "error"; message: string };

/** Antes de expirar, a URL é renovada no próximo play/avanço (margem de 30 s). */
const EXPIRY_MARGIN_MS = 30_000;

/**
 * Player dentro do MVF (HTML5 <video>, controles nativos: play/pausa, som, progresso, tela cheia).
 * Celular: tela dedicada (modo foco). Desktop: janela central com os detalhes ao lado.
 * A URL é pedida ao servidor SÓ ao abrir; um único vídeo por vez; ao fechar, pausa e libera.
 */
export function ViralPlayer({
  card,
  saved,
  onToggleSave,
  onModel,
  studioAvailable,
  showStatus,
  onClose,
}: {
  card: ViralCard;
  saved: boolean;
  onToggleSave: () => void;
  onModel: () => void;
  studioAvailable: boolean;
  showStatus: boolean;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const expiresAt = useRef<number | null>(null);
  const resume = useRef<{ time: number; play: boolean } | null>(null);
  const retried = useRef(false);
  const [src, setSrc] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>({ kind: "requesting" });
  const titleId = `viral-player-${card.id}`;

  /** Pede (ou renova) a URL temporária ao servidor, guardando o ponto atual para continuar dele. */
  const load = useCallback(
    async (keepPosition: boolean) => {
      const v = videoRef.current;
      resume.current = keepPosition && v ? { time: v.currentTime, play: !v.paused } : null;
      setPhase({ kind: "requesting" });
      const r = await requestViralPlayback(card.id);
      if (!r.ok) {
        setPhase({ kind: "error", message: PLAYBACK_MESSAGE[r.code] });
        return;
      }
      expiresAt.current = r.expiresAt;
      // Mesma URL (ex.: arquivo local): o atributo não muda, então força nova tentativa de carga.
      if (v && v.getAttribute("src") === r.url) v.load();
      setSrc(r.url);
      setPhase({ kind: "loading" });
    },
    [card.id],
  );

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
    // Primeira carga: o efeito só dispara a busca assíncrona (o estado muda depois da resposta).
    // eslint-disable-next-line react-hooks/set-state-in-effect -- busca externa iniciada pela abertura
    void load(false);
    const video = videoRef.current;
    return () => {
      // Fechar = pausar e liberar a conexão (nada continua baixando em segundo plano).
      if (video) {
        video.pause();
        video.removeAttribute("src");
        video.load();
      }
      dialog?.close();
    };
  }, [load]);

  const expired = () => expiresAt.current !== null && Date.now() > expiresAt.current - EXPIRY_MARGIN_MS;

  function onError() {
    // URL vencida ou falha de rede: renova UMA vez, do mesmo ponto. Depois, erro com “Tentar de novo”.
    if (!retried.current) {
      retried.current = true;
      void load(true);
      return;
    }
    setPhase({ kind: "error", message: PLAYBACK_MESSAGE.error });
  }

  function onLoadedMetadata() {
    const v = videoRef.current;
    if (!v) return;
    if (resume.current) {
      v.currentTime = Math.min(resume.current.time, Math.max(0, v.duration - 0.5));
      if (resume.current.play) void v.play().catch(() => {});
      resume.current = null;
    } else void v.play().catch(() => {}); // a aluna tocou em assistir; se o navegador bloquear, o botão de play aparece
  }

  function seekBy(delta: number) {
    const v = videoRef.current;
    if (!v || phase.kind !== "ready") return;
    if (expired()) {
      void load(true).then(() => {
        if (resume.current) resume.current.time = Math.max(0, resume.current.time + delta);
      });
      return;
    }
    v.currentTime = Math.min(Math.max(0, v.currentTime + delta), v.duration || v.currentTime + delta);
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={() => {
        if (!dialogRef.current?.open) onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) dialogRef.current?.close();
      }}
      className={cn(
        "fixed m-0 max-h-none max-w-none overflow-y-auto bg-wine p-0 text-on-wine mvf-on-wine",
        "inset-0 h-dvh w-full",
        "lg:inset-auto lg:left-1/2 lg:top-1/2 lg:h-[min(88dvh,860px)] lg:w-[min(1000px,94vw)] lg:-translate-x-1/2 lg:-translate-y-1/2 lg:overflow-hidden lg:rounded-3xl lg:bg-canvas lg:text-fg lg:shadow-raised",
      )}
    >
      <div className="flex min-h-full flex-col lg:grid lg:h-full lg:grid-cols-[auto_minmax(0,1fr)]">
        {/* Vídeo */}
        <div className="relative flex flex-col bg-wine lg:h-full">
          <div className="flex items-center justify-between gap-2 px-2 pt-[max(0.5rem,env(safe-area-inset-top))] lg:hidden">
            <p className="truncate pl-2 text-sm font-semibold">{card.title}</p>
            <button type="button" onClick={() => dialogRef.current?.close()} className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-wine-soft" aria-label="Fechar vídeo">
              <X aria-hidden className="size-5" />
            </button>
          </div>
          <div className="relative mx-auto aspect-[9/16] h-[min(72dvh,calc(100vw*16/9))] max-w-full lg:h-[calc(min(88dvh,860px)-3.75rem)]">
            <video
              ref={videoRef}
              src={src ?? undefined}
              poster={card.thumbnailUrl ?? undefined}
              controls
              playsInline
              preload="metadata"
              controlsList="nodownload"
              aria-label={`Vídeo ${card.title}`}
              onLoadedMetadata={onLoadedMetadata}
              onCanPlay={() => setPhase((p) => (p.kind === "error" ? p : { kind: "ready" }))}
              onWaiting={() => setPhase((p) => (p.kind === "ready" ? { kind: "loading" } : p))}
              onPlaying={() => setPhase({ kind: "ready" })}
              onPlay={() => {
                if (expired()) void load(true);
              }}
              onError={src ? onError : undefined}
              className="size-full bg-wine object-contain"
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
              <div role="alert" className="absolute inset-0 grid place-items-center bg-wine/90 p-6 text-center">
                <div className="max-w-xs space-y-3">
                  <AlertCircle aria-hidden className="mx-auto size-7" />
                  <p className="text-sm">{phase.message}</p>
                  <button
                    type="button"
                    onClick={() => {
                      retried.current = false;
                      void load(true);
                    }}
                    className="min-h-11 rounded-lg bg-canvas px-4 text-sm font-semibold text-brand"
                  >
                    Tentar de novo
                  </button>
                </div>
              </div>
            ) : null}
          </div>
          <div className="flex items-center justify-center gap-3 px-4 py-2 lg:h-15 lg:py-0">
            <button type="button" onClick={() => seekBy(-5)} disabled={phase.kind !== "ready"} className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-wine-soft px-4 text-sm font-semibold text-on-wine disabled:opacity-55">
              <RotateCcw aria-hidden className="size-4" />
              <span>5 s</span>
              <span className="sr-only">para trás</span>
            </button>
            <button type="button" onClick={() => seekBy(5)} disabled={phase.kind !== "ready"} className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-wine-soft px-4 text-sm font-semibold text-on-wine disabled:opacity-55">
              <span>5 s</span>
              <span className="sr-only">para frente</span>
              <RotateCw aria-hidden className="size-4" />
            </button>
          </div>
        </div>

        {/* Detalhes */}
        <div className="mvf-light flex flex-col rounded-t-3xl bg-canvas text-fg lg:min-h-0 lg:overflow-y-auto lg:rounded-none">
          <div className="hidden items-start justify-between gap-3 px-6 pt-5 lg:flex">
            <h2 id={titleId} className="font-serif text-xl font-semibold">
              {card.title}
            </h2>
            <button type="button" onClick={() => dialogRef.current?.close()} className="grid size-11 shrink-0 place-items-center rounded-full text-muted hover:bg-blush" aria-label="Fechar vídeo">
              <X aria-hidden className="size-5" />
            </button>
          </div>
          <h2 className="sr-only lg:hidden">{card.title}</h2>
          <div className="space-y-4 px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-5 lg:px-6 lg:pt-3">
            {showStatus && card.status !== "publicado" ? (
              <p className="rounded-lg bg-surface px-3 py-2 text-xs text-muted ring-1 ring-line">
                {STATUS_LABEL[card.status]}: aparece só na demonstração local até ser publicado.
              </p>
            ) : null}

            <section aria-label="GMV" className="rounded-2xl bg-surface p-4 ring-1 ring-line">
              <p className="text-xs font-semibold uppercase tracking-wider text-subtle">GMV do vídeo</p>
              {card.gmv ? (
                <>
                  <p className="mt-0.5 font-serif text-2xl font-semibold tabular-nums">{formatGmvFull(card.gmv.cents, card.gmv.approximate)}</p>
                  <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
                    <dt className="text-muted">Origem</dt>
                    <dd className="font-medium">{card.gmv.source ?? "Não informada"}</dd>
                    <dt className="text-muted">Referência</dt>
                    <dd className="font-medium">{card.gmv.referenceDate ? formatDate(card.gmv.referenceDate) : "Não informada"}</dd>
                  </dl>
                </>
              ) : (
                <p className="mt-0.5 text-sm font-medium text-muted">GMV não informado</p>
              )}
              <p className="mt-2 text-xs text-muted">
                GMV é o faturamento bruto das vendas atribuídas ao vídeo. Não é lucro nem comissão, e não indica quanto você vai vender.
              </p>
            </section>

            <p className="text-xs text-muted">Duração: {formatDuration(card.durationSec)}</p>

            {card.caption ? (
              <section>
                <h3 className="text-sm font-semibold">Legenda original</h3>
                <p className="mt-1 whitespace-pre-line break-words text-sm text-fg/85">{card.caption}</p>
              </section>
            ) : null}

            {card.product ? (
              <section className="flex items-center gap-3 rounded-2xl border border-line p-3">
                <span className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-xl bg-blush text-brand">
                  {card.product.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element -- imagem pequena já otimizada
                    <img src={card.product.imageUrl} alt="" width={112} height={112} className="size-full object-cover" />
                  ) : (
                    <ShoppingBag aria-hidden className="size-5" />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold uppercase tracking-wider text-subtle">{card.product.marketplaceId ? "Produto no Marketplace MVF" : "Produto do vídeo"}</p>
                  <p className="break-words text-sm font-semibold">{card.product.name}</p>
                  {card.product.price ? (
                    <p className="text-sm font-semibold tabular-nums text-brand">
                      {card.product.price}
                      {card.product.priceVerifiedAt ? <span className="ml-1 text-xs font-normal text-muted">· informado em {formatDate(card.product.priceVerifiedAt)}</span> : null}
                    </p>
                  ) : null}
                  {card.product.marketplaceId ? (
                    <Link href={`/marketplace/${card.product.marketplaceId}`} className="mt-1 inline-flex min-h-10 items-center text-sm font-semibold text-brand hover:underline">
                      Ver no Marketplace
                    </Link>
                  ) : (
                    <p className="text-xs text-muted">Referência de conteúdo; não está no Marketplace MVF.</p>
                  )}
                </div>
              </section>
            ) : null}

            {card.credit ? <p className="text-xs text-muted">Crédito: {card.credit}</p> : null}

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={onToggleSave}
                aria-pressed={saved}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-line-strong px-4 text-sm font-semibold text-fg hover:bg-blush"
              >
                {saved ? <BookmarkCheck aria-hidden className="size-4 text-brand" /> : <Bookmark aria-hidden className="size-4" />}
                {saved ? "Salvo" : "Salvar"}
              </button>
              <button
                type="button"
                onClick={onModel}
                disabled={!studioAvailable}
                className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-lg bg-brand px-4 text-sm font-semibold text-on-wine hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-55"
              >
                <WandSparkles aria-hidden className="size-4" />
                Modelar vídeo
              </button>
            </div>
            {studioAvailable ? null : <p className="text-center text-xs text-muted">O Estúdio IA ainda não está liberado: em breve.</p>}
            <p className="text-xs text-muted">Os salvos ficam só nesta sessão.</p>
          </div>
        </div>
      </div>
    </dialog>
  );
}
