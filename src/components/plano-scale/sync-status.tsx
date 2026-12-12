"use client";

import { AlertCircle, Check, Loader2, RefreshCw, X } from "lucide-react";
import { dismissSyncNotice, flushDraft, type SyncState } from "./scale-session";

/**
 * Situação do autosalvamento (só conta real). “Salvo na sua conta” só depois de o servidor
 * confirmar; erro e conflito ficam visíveis até ela agir. Nada de sucesso falso.
 */
export function SyncStatus({ sync }: { sync: SyncState }) {
  if (sync.status === "erro") {
    return (
      <div role="alert" className="mb-4 flex items-start gap-2 rounded-xl border border-brand/40 bg-blush px-3 py-2 text-sm text-fg">
        <AlertCircle aria-hidden className="mt-0.5 size-4 shrink-0 text-accent" />
        <p className="min-w-0 flex-1">{sync.message}</p>
        <button type="button" onClick={() => void flushDraft()} className="-my-1 inline-flex min-h-10 shrink-0 items-center gap-1 rounded-full px-3 font-semibold text-accent hover:bg-blush-strong">
          <RefreshCw aria-hidden className="size-3.5" />
          Tentar de novo
        </button>
      </div>
    );
  }
  if (sync.status === "conflito") {
    return (
      <div role="alert" className="mb-4 flex items-start gap-2 rounded-xl border border-line-strong bg-surface px-3 py-2 text-sm text-fg">
        <AlertCircle aria-hidden className="mt-0.5 size-4 shrink-0 text-accent" />
        <p className="min-w-0 flex-1">{sync.message}</p>
        <button type="button" onClick={dismissSyncNotice} aria-label="Fechar aviso" className="-my-1 grid size-10 shrink-0 place-items-center rounded-full text-accent hover:bg-blush">
          <X aria-hidden className="size-4" />
        </button>
      </div>
    );
  }
  if (sync.status === "novo") return null;
  return (
    <p aria-live="polite" className="mb-3 flex min-h-5 items-center gap-1.5 text-xs text-muted">
      {sync.status === "salvando" ? (
        <>
          <Loader2 aria-hidden className="size-3.5 animate-spin motion-reduce:animate-none" />
          Salvando…
        </>
      ) : (
        <>
          <Check aria-hidden className="size-3.5 text-accent" />
          Respostas salvas na sua conta
        </>
      )}
    </p>
  );
}
