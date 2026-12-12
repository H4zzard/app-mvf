"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { CloudOff, RefreshCw, X } from "lucide-react";
import { applyNow, dismissJustUpdated, maybeApply, startAppUpdates, useAppUpdate } from "@/lib/app-update/client";

/**
 * Atualização automática do app (D179). Liga as verificações (abertura, volta do segundo plano,
 * conexão, a cada 10 min) e mostra avisos discretos no topo. Nunca recarrega no meio de algo
 * importante; nunca cobre o menu inferior.
 */
export function AppUpdater() {
  const u = useAppUpdate();
  const pathname = usePathname();
  const first = useRef(true);

  useEffect(() => startAppUpdates(), []);

  // Navegou para outra tela: é um bom momento para aplicar a versão nova (se nada estiver salvando).
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    maybeApply("navegacao");
  }, [pathname]);

  useEffect(() => {
    if (!u.justUpdated) return;
    const t = setTimeout(dismissJustUpdated, 5000);
    return () => clearTimeout(t);
  }, [u.justUpdated]);

  let content: React.ReactNode = null;
  if (!u.online) {
    content = (
      <>
        <CloudOff aria-hidden className="size-4 shrink-0" />
        <span className="min-w-0">Sem internet. O que ainda não foi salvo pode se perder; o app confere atualizações quando a conexão voltar.</span>
      </>
    );
  } else if (u.fileError) {
    content = (
      <>
        <RefreshCw aria-hidden className="size-4 shrink-0" />
        <span className="min-w-0">Parte do app não carregou. Feche e abra o app de novo.</span>
      </>
    );
  } else if (u.status === "disponivel") {
    content = (
      <>
        <RefreshCw aria-hidden className="size-4 shrink-0" />
        <span className="min-w-0">Nova atualização disponível.</span>
        <button type="button" onClick={applyNow} className="min-h-9 shrink-0 rounded-full bg-brand px-3 text-xs font-semibold text-paper hover:bg-brand-hover">
          Atualizar
        </button>
      </>
    );
  } else if (u.status === "aguardando") {
    content = (
      <>
        <RefreshCw aria-hidden className="size-4 shrink-0" />
        <span className="min-w-0">Atualização pronta. Vamos aplicar assim que terminar de salvar.</span>
      </>
    );
  } else if (u.status === "aplicando") {
    content = (
      <>
        <RefreshCw aria-hidden className="size-4 shrink-0 animate-spin motion-reduce:animate-none" />
        <span className="min-w-0">Atualizando o app…</span>
      </>
    );
  } else if (u.status === "bloqueada") {
    content = (
      <>
        <RefreshCw aria-hidden className="size-4 shrink-0" />
        <span className="min-w-0">Para terminar a atualização, feche e abra o app.</span>
      </>
    );
  } else if (u.justUpdated) {
    content = (
      <>
        <RefreshCw aria-hidden className="size-4 shrink-0" />
        <span className="min-w-0">App atualizado.</span>
        <button type="button" onClick={dismissJustUpdated} aria-label="Fechar aviso" className="grid size-8 shrink-0 place-items-center rounded-full hover:bg-blush">
          <X aria-hidden className="size-3.5" />
        </button>
      </>
    );
  }

  return (
    <div
      aria-live="polite"
      data-mvf-update={u.status}
      data-mvf-build={u.current.id}
      className="pointer-events-none fixed inset-x-0 top-0 z-[60] flex justify-center px-3 pt-[max(0.5rem,env(safe-area-inset-top))]"
    >
      {content ? (
        <div role="status" className="pointer-events-auto flex max-w-md items-center gap-2 rounded-2xl border border-brand/25 bg-blush px-3 py-2 text-xs leading-snug text-accent shadow-card">
          {content}
        </div>
      ) : null}
    </div>
  );
}
