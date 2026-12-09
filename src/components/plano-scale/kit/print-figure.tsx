"use client";

import { useLayoutEffect, useState } from "react";
import Image from "next/image";
import { ImageOff, ZoomIn } from "lucide-react";
import { scalePrintsFor, type ScalePrint } from "@/lib/plano-scale/prints";
import { Sheet } from "@/components/ui/sheet";
import { cn } from "@/lib/cn";

/**
 * Print REAL do passo (manifesto `scale-prints.json`, só aprovados). Sem print: pendência discreta
 * e honesta — nunca uma tela desenhada no lugar. Toque amplia (diálogo nativo, Esc fecha).
 */
export function PrintFigure({ itemId, compact }: { itemId: string; compact?: boolean }) {
  const prints = scalePrintsFor(itemId);
  const [zoom, setZoom] = useState<ScalePrint | null>(null);
  useLayoutEffect(() => () => setZoom(null), []);

  if (!prints.length) {
    return (
      <p className={cn("flex items-center gap-2 rounded-xl border border-dashed border-line-strong px-3 py-2 text-xs text-muted", compact && "py-1.5")}>
        <ImageOff aria-hidden className="size-4 shrink-0 text-subtle" />
        Print deste passo pendente de cadastro pela equipe.
      </p>
    );
  }
  return (
    <>
      <ol className="flex gap-3 overflow-x-auto pb-1" aria-label="Prints do passo">
        {prints.map((p, i) => (
          <li key={p.src} className="w-40 shrink-0 sm:w-48">
            <figure>
              <button type="button" onClick={() => setZoom(p)} aria-label={`Ampliar print ${i + 1}: ${p.alt}`} className="relative block w-full overflow-hidden rounded-xl border border-line bg-card">
                <PrintImage print={p} />
                <ZoomIn aria-hidden className="absolute right-1.5 bottom-1.5 size-5 rounded-full bg-paper/90 p-0.5 text-brand" />
              </button>
              {p.caption ? <figcaption className="mt-1 text-xs text-muted">{p.caption}</figcaption> : null}
            </figure>
          </li>
        ))}
      </ol>
      {zoom ? (
        <Sheet title={zoom.caption || "Print do passo"} eyebrow={`${zoom.screen} · ${zoom.capturedAt.split("-").reverse().join("/")}`} onClose={() => setZoom(null)} size="lg">
          <PrintImage print={zoom} large />
          {zoom.tapHint?.label ? <p className="mt-2 text-sm text-fg">{`Toque em: ${zoom.tapHint.label}`}</p> : null}
        </Sheet>
      ) : null}
    </>
  );
}

function PrintImage({ print, large }: { print: ScalePrint; large?: boolean }) {
  return (
    <span className={cn("relative mx-auto block aspect-[9/19.5] w-full", large ? "max-w-sm" : "")}>
      <Image src={print.src} alt={print.alt} fill sizes={large ? "384px" : "192px"} className="object-contain" />
      {print.tapHint ? (
        <span
          aria-hidden
          className="absolute size-9 -translate-x-1/2 -translate-y-1/2 rounded-full border-4 border-brand bg-brand/20 motion-safe:animate-pulse"
          style={{ left: `${print.tapHint.x}%`, top: `${print.tapHint.y}%` }}
        />
      ) : null}
    </span>
  );
}
