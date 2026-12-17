"use client";

import { useEffect, useRef } from "react";
import { Check, ExternalLink, ShieldCheck, Sparkles, X } from "lucide-react";
import { buttonClasses } from "@/components/ui/button";
import {
  formatPlanPrice,
  POSTIQ_OFFER,
  POSTIQ_TITLE,
  type PostIqTrigger,
} from "@/config/postiq-oferta";
import { cn } from "@/lib/cn";

/**
 * Pop-up de assinatura da PostIQ (D198). Janela no centro da tela (nunca tela cheia): no celular os planos ficam um
 * abaixo do outro e o conteúdo rola por dentro; do tablet em diante, lado a lado. <dialog> nativo: foco preso, Esc e
 * clique fora fecham. Monte só enquanto estiver aberto e feche no `useLayoutEffect` de limpeza da tela (<Activity>).
 * “Assinar” abre o cadastro do site da PostIQ em nova aba; nada da aluna é enviado.
 */
export function PostIqOfferDialog({
  trigger,
  onClose,
}: {
  trigger: PostIqTrigger;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => dialog?.close();
  }, []);

  const o = POSTIQ_OFFER;
  return (
    <dialog
      ref={ref}
      aria-labelledby="postiq-title"
      aria-describedby="postiq-pitch"
      onClose={() => {
        // StrictMode/reaberturas: um "close" atrasado chega com o diálogo já aberto de novo — ignorar.
        if (!ref.current?.open) onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) ref.current?.close();
      }}
      className="mvf-sheet m-auto w-[min(64rem,calc(100vw-1.5rem))] max-w-none rounded-3xl border border-line bg-canvas p-0 text-fg shadow-raised"
    >
      <div className="flex max-h-[min(88dvh,56rem)] flex-col">
        <div className="flex items-start gap-3 px-4 pb-3 pt-4 sm:px-6 sm:pt-6">
          <span
            aria-hidden
            className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand text-paper sm:size-11"
          >
            <Sparkles className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <h2
              id="postiq-title"
              className="font-serif text-lg font-semibold leading-snug text-fg sm:text-xl"
            >
              {POSTIQ_TITLE[trigger]}
            </h2>
            <p id="postiq-pitch" className="mt-1 text-sm text-muted">
              {o.pitch} É um aplicativo à parte, com assinatura mensal.
            </p>
          </div>
          <button
            type="button"
            onClick={() => ref.current?.close()}
            aria-label="Fechar"
            className="-mr-1 -mt-1 grid size-11 shrink-0 place-items-center rounded-full text-muted hover:bg-blush hover:text-fg"
          >
            <X aria-hidden className="size-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain px-4 pb-4 sm:px-6">
          <section
            aria-labelledby="postiq-included"
            className="rounded-2xl border border-line bg-surface p-4"
          >
            <h3 id="postiq-included" className="text-sm font-semibold text-fg">
              Em todos os planos
            </h3>
            <ul className="mt-2.5 grid gap-x-6 gap-y-2.5 sm:grid-cols-2">
              {o.benefits.map((b) => (
                <li key={b.title} className="flex gap-2.5 text-sm">
                  <Check
                    aria-hidden
                    className="mt-0.5 size-4 shrink-0 text-accent"
                  />
                  <span className="min-w-0">
                    <span className="block font-medium text-fg">{b.title}</span>
                    <span className="block text-xs text-muted">{b.detail}</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>

          <ul
            className="mt-4 grid gap-3 sm:grid-cols-3"
            aria-label="Planos da PostIQ"
          >
            {o.plans.map((p) => (
              <li
                key={p.id}
                className={cn(
                  "relative flex min-w-0 flex-col rounded-2xl border bg-card p-4 sm:p-5",
                  p.recommended
                    ? "border-brand ring-1 ring-brand"
                    : "border-line",
                )}
              >
                {p.recommended ? (
                  <span className="absolute -top-2.5 left-4 rounded-full bg-brand px-2.5 py-0.5 text-[0.7rem] font-semibold text-paper">
                    Recomendado
                  </span>
                ) : null}
                <h3 className="font-serif text-lg font-semibold text-fg">
                  {p.name}
                </h3>
                <p className="mt-0.5 text-sm text-muted">{p.description}</p>
                <p className="mt-3 flex items-baseline gap-1">
                  <span className="text-2xl font-bold tabular-nums tracking-tight text-fg sm:text-[1.7rem]">
                    {formatPlanPrice(p.monthlyCents)}
                  </span>
                  <span className="text-sm text-muted">/mês</span>
                </p>
                <p className="mt-2 flex gap-2 text-sm text-fg">
                  <Check
                    aria-hidden
                    className="mt-0.5 size-4 shrink-0 text-accent"
                  />
                  <span>
                    {formatPlanPrice(p.monthlyCents)} de saldo por mês para
                    gerar vídeos
                  </span>
                </p>
                <div className="mt-auto pt-4">
                  <a
                    href={o.signupUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={cn(
                      buttonClasses(
                        p.recommended ? "primary" : "secondary",
                        "md",
                      ),
                      "w-full",
                    )}
                    aria-label={`Assinar o plano ${p.name} da PostIQ (abre o site da PostIQ em nova aba)`}
                  >
                    Assinar {p.name}
                    <ExternalLink aria-hidden className="size-4" />
                  </a>
                </div>
              </li>
            ))}
          </ul>

          <p className="mt-3 text-xs text-muted">
            {o.usageNote} Valores do site da PostIQ, conferidos em{" "}
            {o.verifiedAt.split("-").reverse().join("/")}. A assinatura é feita
            no site da PostIQ.
          </p>
        </div>

        <div className="flex flex-col items-center justify-between gap-2 border-t border-line px-4 py-3 text-sm sm:flex-row sm:px-6">
          <p className="flex items-center gap-2 text-muted">
            <ShieldCheck aria-hidden className="size-4 shrink-0 text-accent" />
            {o.cancelNote}
          </p>
          <a
            href={o.loginUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center gap-1 font-semibold text-accent hover:underline"
          >
            Já tenho conta na PostIQ
            <ExternalLink aria-hidden className="size-3.5" />
          </a>
        </div>
      </div>
    </dialog>
  );
}
