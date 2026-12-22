import { Lock, Radio } from "lucide-react";
import { cn } from "@/lib/cn";
import type { LiveStatus } from "@/lib/lives/rules";

/** Selo “AO VIVO” piscando (para quem usa “reduzir movimento”, fica parado). */
export function LiveNowBadge({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-md bg-brand px-2 py-1 text-[11px] font-bold uppercase tracking-wider text-paper shadow-raised", className)}>
      <span aria-hidden className="mvf-live-blink size-2 rounded-full bg-paper" />
      <span className="mvf-live-blink">Ao vivo</span>
    </span>
  );
}

/**
 * Miniatura da live em 16:9. Ao vivo: selo piscando no canto superior direito. Sem acesso: cadeado discreto no canto
 * superior esquerdo (a live continua visível para todas).
 */
export function LiveThumb({ src, status, locked, className }: { src: string; status: LiveStatus; locked?: boolean; className?: string }) {
  return (
    <div className={cn("relative aspect-video overflow-hidden rounded-xl border border-line bg-surface", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element -- miniatura do Storage, conferida no servidor */}
      <img src={src} alt="" loading="lazy" className={cn("size-full object-cover", status === "encerrada" && "opacity-80")} />
      {status === "ao_vivo" ? <LiveNowBadge className="absolute right-2 top-2" /> : null}
      {locked ? (
        <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-md bg-canvas/85 px-2 py-1 text-[11px] font-semibold text-fg">
          <Lock aria-hidden className="size-3" /> SCALE
        </span>
      ) : null}
      {status === "agendada" ? (
        <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-md bg-canvas/85 px-2 py-1 text-[11px] font-semibold text-fg">
          <Radio aria-hidden className="size-3" /> Agendada
        </span>
      ) : null}
    </div>
  );
}
