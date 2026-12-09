"use client";

/**
 * Sinal LEVE de “existe um plano MVF SCALE nesta aba” (Etapa 05), para o menu e o Início
 * escolherem o destino sem importar o motor em todas as páginas. Escrito só pela sessão do plano
 * (`scale-session.ts`), que por sua vez só existe atrás do portão de desenvolvimento. Em memória:
 * some ao recarregar, como o plano.
 */
import { useSyncExternalStore } from "react";
import type { ScaleBoot } from "@/lib/plano-scale/boot";

let present = false;
const listeners = new Set<() => void>();

export function setScalePresence(value: boolean) {
  if (present === value) return;
  present = value;
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function useScalePresence(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => present,
    () => false,
  );
}

/* ---------------- Estado inicial vindo do servidor (Etapa 06) ---------------- */


export interface OfferedBoot {
  /** Conta dona do estado (troca de conta na mesma aba zera a sessão). */
  owner: string;
  boot: ScaleBoot;
  seq: number;
}

let offered: OfferedBoot | null = null;
const bootListeners = new Set<(b: OfferedBoot) => void>();

/** Chamado pelo layout (via `ScaleBootOffer`). Não importa o motor. */
export function offerScaleBoot(owner: string, boot: ScaleBoot) {
  if (offered && offered.owner === owner && offered.boot === boot) return;
  offered = { owner, boot, seq: (offered?.seq ?? 0) + 1 };
  if (boot.mode === "persistido") setScalePresence(boot.record !== null);
  bootListeners.forEach((l) => l(offered!));
}

export function currentScaleBoot(): OfferedBoot | null {
  return offered;
}

export function onScaleBoot(l: (b: OfferedBoot) => void) {
  bootListeners.add(l);
  return () => bootListeners.delete(l);
}

/** Modo entregue pelo servidor (null = MVF SCALE desligado para esta conta). Leve: sem motor. */
export function useScaleOffered(): { mode: ScaleBoot["mode"]; invite: boolean; started: boolean } | null {
  const b = useSyncExternalStore(
    (l) => onScaleBoot(() => l()),
    () => offered?.boot ?? null,
    () => null,
  );
  if (!b) return null;
  return { mode: b.mode, invite: b.mode === "persistido" && b.invite, started: b.mode === "persistido" && b.triage !== null };
}
