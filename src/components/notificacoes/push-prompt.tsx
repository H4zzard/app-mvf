"use client";

/**
 * Convite de notificações (D206): aparece UMA vez por conta (o banco registra a resposta), só onde o aparelho consegue
 * receber e com a permissão ainda não decidida. Um botão só, “Aceitar notificações”; recusar = o X pequeno no canto
 * superior esquerdo (pedido do operador), que também tem nome acessível e alvo de toque de 44 px. Depois, só no Perfil.
 * Também renova, em silêncio, a inscrição de quem já ativou (o endereço do aparelho pode mudar).
 */
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { BellRing, X } from "lucide-react";
import { pushPromptAction, pushSubscribeAction } from "@/app/(app)/notificacoes-actions";
import { shouldPrompt } from "@/lib/notificacoes/rules";
import { currentSubscription, deviceInfo, requestPermission, subscribeDevice, toInput } from "./push-browser";

export function PushPrompt({ publicKey, prompted }: { publicKey: string; prompted: boolean }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const decided = useRef(prompted);
  const synced = useRef(false);
  const ref = useRef<HTMLDialogElement>(null);
  const acceptRef = useRef<HTMLButtonElement>(null);

  // Quem já tem notificações ligadas neste aparelho: renova a inscrição uma vez por abertura do app.
  useEffect(() => {
    if (synced.current) return;
    synced.current = true;
    const info = deviceInfo();
    if (info.support !== "ok" || info.permission !== "granted") return;
    void currentSubscription().then((sub) => {
      const input = sub ? toInput(sub, info.platform) : null;
      if (input) void pushSubscribeAction(input);
    });
  }, []);

  useEffect(() => {
    if (decided.current || open) return;
    const info = deviceInfo();
    if (!shouldPrompt({ prompted: decided.current, permission: info.permission, support: info.support, pathname })) return;
    // Pequena espera: a tela carrega primeiro e o convite não disputa com a navegação.
    const t = setTimeout(() => setOpen(true), 1200);
    return () => clearTimeout(t);
  }, [pathname, open]);

  useEffect(() => {
    const d = ref.current;
    if (open && d && !d.open) {
      d.showModal();
      // Foco no botão principal (o X é discreto de propósito e não deve abrir destacado).
      acceptRef.current?.focus({ focusVisible: false } as FocusOptions);
    }
  }, [open]);

  function finish(outcome: "aceitou" | "negou" | "fechou") {
    decided.current = true;
    void pushPromptAction(outcome);
    ref.current?.close();
    setOpen(false);
  }

  function accept() {
    // A permissão é pedida direto no toque (o iPhone exige).
    const asked = requestPermission();
    setBusy(true);
    void (async () => {
      const permission = await asked;
      if (permission === "granted") {
        const info = deviceInfo();
        const input = await subscribeDevice(publicKey, info.platform).catch(() => null);
        if (input) await pushSubscribeAction(input);
      }
      setBusy(false);
      finish(permission === "granted" ? "aceitou" : permission === "denied" ? "negou" : "fechou");
    })();
  }

  if (!open) return null;
  return (
    <dialog
      ref={ref}
      aria-labelledby="push-prompt-title"
      aria-describedby="push-prompt-text"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) finish("fechou");
      }}
      className="mvf-sheet m-auto w-[min(24rem,calc(100vw-2rem))] max-w-none rounded-3xl border border-line bg-card p-0 text-fg shadow-raised"
    >
      <div className="relative px-6 pb-6 pt-10 text-center">
        <button
          type="button"
          onClick={() => finish("fechou")}
          disabled={busy}
          aria-label="Agora não"
          className="absolute left-1.5 top-1.5 grid size-11 place-items-center rounded-full text-line-strong transition-colors hover:text-subtle focus-visible:text-muted"
        >
          <X aria-hidden className="size-3.5" strokeWidth={2.25} />
        </button>
        <span aria-hidden className="mx-auto grid size-14 place-items-center rounded-2xl bg-blush text-accent">
          <BellRing className="size-7" />
        </span>
        <h2 id="push-prompt-title" className="mt-4 font-serif text-xl font-semibold leading-snug text-fg">
          Fique por dentro de tudo
        </h2>
        <p id="push-prompt-text" className="mt-2 text-sm leading-relaxed text-muted">
          Receba no seu celular os avisos da equipe, as lives que vão começar e as novidades do app, mesmo com o app fechado.
        </p>
        <button
          type="button"
          ref={acceptRef}
          onClick={accept}
          disabled={busy}
          className="mt-5 inline-flex min-h-12 w-full items-center justify-center rounded-2xl bg-brand px-5 text-base font-semibold text-paper transition-opacity hover:opacity-90 disabled:opacity-60"
        >
          {busy ? "Ativando…" : "Aceitar notificações"}
        </button>
      </div>
    </dialog>
  );
}
