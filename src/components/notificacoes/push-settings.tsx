"use client";

/**
 * Notificações no Perfil (D206): ligar e desligar NESTE aparelho. A situação do aparelho só existe no navegador
 * (permissão + inscrição), então é lida depois de montar. “Ligada” só aparece depois que o servidor confirma.
 */
import { useEffect, useState } from "react";
import { BellRing } from "lucide-react";
import { pushSubscribeAction, pushUnsubscribeAction } from "@/app/(app)/notificacoes-actions";
import type { PushSupport } from "@/lib/notificacoes/rules";
import { cn } from "@/lib/cn";
import { currentSubscription, deviceInfo, requestPermission, subscribeDevice, unsubscribeDevice } from "./push-browser";

type State = { kind: "carregando" } | { kind: "suporte"; support: Exclude<PushSupport, "ok"> } | { kind: "bloqueada" } | { kind: "pronta"; on: boolean };

const ERROR = "Não conseguimos mudar agora. Tente de novo em instantes.";

export function PushSettings({ publicKey }: { publicKey: string | null }) {
  const [state, setState] = useState<State>({ kind: "carregando" });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!publicKey) return;
    let alive = true;
    void (async () => {
      const info = deviceInfo();
      const ready = info.support === "ok" && info.permission !== "denied";
      const sub = ready ? await currentSubscription() : null;
      if (!alive) return;
      if (info.support !== "ok") setState({ kind: "suporte", support: info.support });
      else if (info.permission === "denied") setState({ kind: "bloqueada" });
      else setState({ kind: "pronta", on: Boolean(sub) && info.permission === "granted" });
    })();
    return () => {
      alive = false;
    };
  }, [publicKey]);

  function turnOn() {
    const asked = requestPermission(); // direto no toque (o iPhone exige)
    setBusy(true);
    setMessage(null);
    void (async () => {
      const permission = await asked;
      if (permission === "denied") setState({ kind: "bloqueada" });
      else if (permission === "granted" && publicKey) {
        const input = await subscribeDevice(publicKey, deviceInfo().platform).catch(() => null);
        const saved = input ? await pushSubscribeAction(input) : null;
        if (saved?.ok) setState({ kind: "pronta", on: true });
        else setMessage(ERROR);
      }
      setBusy(false);
    })();
  }

  function turnOff() {
    setBusy(true);
    setMessage(null);
    void (async () => {
      const endpoint = await unsubscribeDevice();
      const r = endpoint ? await pushUnsubscribeAction(endpoint) : { ok: true as const };
      if (r.ok) setState({ kind: "pronta", on: false });
      else setMessage(ERROR);
      setBusy(false);
    })();
  }

  let note: string;
  if (!publicKey) note = "Em breve.";
  else if (state.kind === "carregando") note = "Conferindo este aparelho…";
  else if (state.kind === "suporte")
    note =
      state.support === "ios_instalar"
        ? "No iPhone, as notificações chegam com o app instalado: no Safari, toque em Compartilhar › Adicionar à Tela de Início e abra o MVF pelo ícone."
        : "Este navegador não recebe notificações. Use o app instalado no celular ou o Chrome.";
  else if (state.kind === "bloqueada") note = "Bloqueadas neste aparelho. Para receber, libere as notificações do MVF nos ajustes do celular ou do navegador.";
  else note = state.on ? "Ligadas neste aparelho. Avisos da equipe, lives e novidades." : "Desligadas neste aparelho.";

  const toggle = state.kind === "pronta" && publicKey;
  const on = state.kind === "pronta" && state.on;
  return (
    <li className="flex min-h-14 items-center gap-3 px-4 py-2">
      <BellRing aria-hidden className="size-[18px] shrink-0 text-muted" />
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium text-fg">Notificações</span>
        <span className="block text-xs text-muted" aria-live="polite">
          {message ?? note}
        </span>
      </span>
      {toggle ? (
        <button
          type="button"
          role="switch"
          aria-checked={on}
          aria-label="Notificações neste aparelho"
          disabled={busy}
          onClick={on ? turnOff : turnOn}
          className="grid min-h-11 min-w-14 shrink-0 place-items-center disabled:opacity-60"
        >
          <span className={cn("relative h-7 w-12 rounded-full transition-colors", on ? "bg-brand" : "bg-line-strong")}>
            <span className={cn("absolute left-0 top-1 size-5 rounded-full bg-paper shadow transition-transform", on ? "translate-x-6" : "translate-x-1")} />
          </span>
        </button>
      ) : null}
    </li>
  );
}
