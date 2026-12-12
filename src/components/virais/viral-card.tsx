"use client";

import { useId, useState } from "react";
import { Bookmark, BookmarkCheck, Film, Play, ShoppingBag, WandSparkles } from "lucide-react";
import { durationLabel, formatDuration, formatGmvCompact } from "@/lib/virais/format";
import type { ViralCard as ViralCardData } from "@/lib/virais/types";
import { cn } from "@/lib/cn";

export const STATUS_LABEL: Record<ViralCardData["status"], string> = {
  rascunho: "Rascunho",
  revisao: "Em revisão",
  publicado: "Publicado",
  arquivado: "Arquivado",
};

/**
 * Card vertical: miniatura 9:16 (quadro real do vídeo), GMV, legenda (2 linhas), produto e
 * “Modelar vídeo”. Nenhum vídeo é baixado aqui: só a miniatura, com carregamento preguiçoso.
 */
export function ViralCard({
  card,
  saved,
  onPlay,
  onToggleSave,
  onModel,
  studioAvailable,
  showStatus,
}: {
  card: ViralCardData;
  saved: boolean;
  onPlay: () => void;
  onToggleSave: () => void;
  onModel: () => void;
  studioAvailable: boolean;
  showStatus: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const captionId = useId();
  const soonId = useId();

  return (
    <li className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-line bg-card shadow-card" data-viral-card={card.id}>
      <div className="relative aspect-[9/16] w-full overflow-hidden bg-blush">
        {card.thumbnailUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- WebP já otimizado; evita custo do otimizador de imagens
          <img
            src={card.thumbnailUrl}
            alt=""
            width={576}
            height={1024}
            loading="lazy"
            decoding="async"
            className="absolute inset-0 size-full object-cover"
          />
        ) : (
          <span aria-hidden className="absolute inset-0 grid place-items-center text-accent/50">
            <Film className="size-8" />
          </span>
        )}
        <button
          type="button"
          onClick={onPlay}
          aria-haspopup="dialog"
          aria-label={`Assistir ${card.title} (${durationLabel(card.durationSec)})`}
          className="group absolute inset-0 grid place-items-center focus-visible:outline-offset-[-4px]"
        >
          <span className="grid size-12 place-items-center rounded-full bg-wine/80 text-on-wine shadow-raised ring-1 ring-on-wine/30 transition-transform group-hover:scale-105 motion-reduce:transition-none">
            <Play aria-hidden className="ml-0.5 size-5 fill-current" />
          </span>
        </button>
        {showStatus && card.status !== "publicado" ? (
          <span className="pointer-events-none absolute left-2 top-2 rounded-md bg-canvas/90 px-1.5 py-0.5 text-[0.7rem] font-semibold text-accent">
            {STATUS_LABEL[card.status]}
          </span>
        ) : null}
        <span className="pointer-events-none absolute bottom-2 left-2 rounded-md bg-wine/80 px-1.5 py-0.5 text-xs font-semibold tabular-nums text-on-wine">
          {formatDuration(card.durationSec)}
        </span>
        <button
          type="button"
          onClick={onToggleSave}
          aria-pressed={saved}
          aria-label={saved ? `Remover ${card.title} dos salvos` : `Salvar ${card.title}`}
          className="absolute right-0.5 top-0.5 grid size-11 place-items-center rounded-full"
        >
          <span className={cn("grid size-8 place-items-center rounded-full shadow-card", saved ? "bg-canvas text-accent" : "bg-wine/70 text-on-wine")}>
            {saved ? <BookmarkCheck aria-hidden className="size-4" /> : <Bookmark aria-hidden className="size-4" />}
          </span>
        </button>
      </div>

      <div className="flex flex-1 flex-col gap-2 p-2.5 sm:p-3">
        <div>
          <p className="text-[0.7rem] font-semibold uppercase tracking-wider text-subtle">GMV</p>
          {card.gmv ? (
            <p className="font-serif text-lg font-semibold leading-tight tabular-nums text-fg sm:text-xl">{formatGmvCompact(card.gmv.cents)}</p>
          ) : (
            <p className="text-sm font-medium text-muted">GMV não informado</p>
          )}
        </div>

        {card.caption ? (
          <div className="text-xs leading-snug text-fg/85">
            <p id={captionId} className={cn("whitespace-pre-line break-words", !expanded && "line-clamp-2")}>
              {card.caption}
            </p>
            <button
              type="button"
              onClick={() => setExpanded((e) => !e)}
              aria-expanded={expanded}
              aria-controls={captionId}
              className="-ml-1 inline-flex min-h-8 items-center rounded px-1 font-semibold text-accent"
            >
              {expanded ? "ver menos" : "ver mais"}
            </button>
          </div>
        ) : null}

        {card.product ? (
          <div className="flex min-w-0 items-center gap-2 rounded-xl bg-surface p-1.5 ring-1 ring-line">
            <span className="grid size-9 shrink-0 place-items-center overflow-hidden rounded-lg bg-blush text-accent">
              {card.product.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element -- imagem pequena já otimizada
                <img src={card.product.imageUrl} alt="" width={72} height={72} loading="lazy" decoding="async" className="size-full object-cover" />
              ) : (
                <ShoppingBag aria-hidden className="size-4" />
              )}
            </span>
            <span className="min-w-0 flex-1">
              <span className="line-clamp-2 break-words text-xs font-medium leading-snug text-fg" title={card.product.name}>
                {card.product.name}
              </span>
              {card.product.price ? <span className="block text-xs font-semibold tabular-nums text-accent">{card.product.price}</span> : null}
            </span>
          </div>
        ) : null}

        <div className="mt-auto pt-1">
          <button
            type="button"
            onClick={onModel}
            disabled={!studioAvailable}
            aria-describedby={studioAvailable ? undefined : soonId}
            className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-lg bg-brand px-2 text-sm font-semibold text-on-wine transition-colors hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-55"
          >
            <WandSparkles aria-hidden className="size-4 shrink-0 max-[359px]:hidden" />
            Modelar vídeo
          </button>
          {studioAvailable ? null : (
            <p id={soonId} className="mt-1 text-center text-[0.7rem] text-muted">
              Estúdio IA em breve
            </p>
          )}
        </div>
      </div>
    </li>
  );
}
