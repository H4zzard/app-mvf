/**
 * Atualização automática do app NO NAVEGADOR (D179). Estado único da aba; quem decide é a política
 * pura (`policy.ts`). Nunca apaga cookies, localStorage, sessionStorage ou IndexedDB do site: só
 * caches `mvf-*` (pelo service worker) e marcadores técnicos da aba (sessionStorage).
 */
import { useSyncExternalStore } from "react";
import { busyReasons, onBusyChange, setBusy } from "./busy";
import { afterLoad, allowChunkReload, decideUpdate, isChunkLoadError, markReloadFor, triedReloadFor, type TabStore, type UpdateTrigger } from "./policy";
import { currentBuild, parseVersionInfo, type AppBuild, type VersionInfo } from "./version";

export type UpdateStatus =
  | "inicial"
  | "verificando"
  | "atualizada"
  | "disponivel"
  | "aguardando"
  | "aplicando"
  | "sem_conexao"
  | "erro"
  | "bloqueada";

export interface UpdateSnapshot {
  status: UpdateStatus;
  current: AppBuild;
  remote: VersionInfo | null;
  /** A aba acabou de recarregar para esta versão (mostrar “App atualizado” uma vez). */
  justUpdated: boolean;
  online: boolean;
  /** Falha ao carregar arquivos que não se resolveu com uma recarga. */
  fileError: boolean;
}

const CHECK_TIMEOUT_MS = 8000;
export const PERIODIC_CHECK_MS = 10 * 60 * 1000;
const SW_ACTIVATE_TIMEOUT_MS = 4000;

let snapshot: UpdateSnapshot = { status: "inicial", current: currentBuild(), remote: null, justUpdated: false, online: true, fileError: false };
const SERVER_SNAPSHOT = snapshot;
const listeners = new Set<() => void>();
let pendingTrigger: UpdateTrigger | null = null;
let inFlight: Promise<void> | null = null;
let started = false;

function set(next: Partial<UpdateSnapshot>) {
  snapshot = { ...snapshot, ...next };
  listeners.forEach((l) => l());
}

/* sessionStorage pode falhar (Safari privado): cai para memória, sem erro. */
const memory = new Map<string, string>();
const tabStore: TabStore = {
  getItem: (k) => {
    try {
      return window.sessionStorage.getItem(k);
    } catch {
      return memory.get(k) ?? null;
    }
  },
  setItem: (k, v) => {
    try {
      window.sessionStorage.setItem(k, v);
    } catch {
      memory.set(k, v);
    }
  },
  removeItem: (k) => {
    try {
      window.sessionStorage.removeItem(k);
    } catch {
      memory.delete(k);
    }
  },
};

/** O que está em andamento agora (registro + texto sendo digitado + marcação explícita na tela). */
export function currentBusy(): string[] {
  const reasons = busyReasons();
  if (typeof document !== "undefined") {
    const el = document.activeElement as HTMLInputElement | HTMLTextAreaElement | HTMLElement | null;
    const typing =
      el &&
      ((el instanceof HTMLTextAreaElement && el.value.trim() !== "") ||
        (el instanceof HTMLInputElement && /^(text|search|email|tel|url|number)$/.test(el.type) && el.value.trim() !== "") ||
        el.isContentEditable);
    if (typing) reasons.push("digitando");
    if (document.querySelector("[data-mvf-unsaved]")) reasons.push("nao_salvo");
  }
  return reasons;
}

function serviceWorkerWanted(): boolean {
  return process.env.NODE_ENV === "production" || process.env.NEXT_PUBLIC_MVF_SW_DEV === "true";
}

async function swRegistration(): Promise<ServiceWorkerRegistration | undefined> {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return undefined;
  try {
    return await navigator.serviceWorker.getRegistration("/");
  } catch {
    return undefined;
  }
}

async function removeServiceWorker() {
  const reg = await swRegistration();
  await reg?.unregister().catch(() => false);
  if (typeof caches !== "undefined") {
    const keys = await caches.keys().catch(() => [] as string[]);
    await Promise.all(keys.filter((k) => k.startsWith("mvf-")).map((k) => caches.delete(k)));
  }
}

async function fetchVersion(): Promise<VersionInfo | null> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), CHECK_TIMEOUT_MS);
  try {
    const res = await fetch(`/api/versao?t=${Date.now()}`, { cache: "no-store", credentials: "omit", signal: ctrl.signal, headers: { accept: "application/json" } });
    if (!res.ok) return null;
    return parseVersionInfo(await res.json());
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

/** Verifica se há versão nova (real: pergunta ao servidor sem cache). */
export function checkForUpdate(trigger: UpdateTrigger): Promise<void> {
  if (inFlight) return inFlight;
  inFlight = (async () => {
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      set({ online: false, status: snapshot.status === "disponivel" ? "disponivel" : "sem_conexao" });
      return;
    }
    if (trigger === "manual" || trigger === "verificacao") set({ status: "verificando" });
    const info = await fetchVersion();
    if (!info) {
      set({ status: navigator.onLine === false ? "sem_conexao" : trigger === "manual" || trigger === "verificacao" ? "erro" : snapshot.status });
      return;
    }
    const reg = info.sw === "desligado" ? undefined : await swRegistration();
    if (info.sw === "desligado") await removeServiceWorker();
    else await reg?.update().catch(() => undefined);
    if (info.build.id === snapshot.current.id) {
      // A página já roda a versão nova (ex.: abriu depois da publicação): ativa o service worker novo
      // sem recarregar, para os arquivos da versão anterior saírem do aparelho.
      if (reg) {
        await waitFor(() => !reg.installing, SW_ACTIVATE_TIMEOUT_MS);
        if (reg.waiting && currentBusy().length === 0) reg.waiting.postMessage({ type: "SKIP_WAITING" });
      }
      set({ remote: info, status: "atualizada", online: true });
      return;
    }
    set({ remote: info, status: snapshot.status === "aguardando" ? "aguardando" : "disponivel", online: true });
    maybeApply(trigger);
  })().finally(() => {
    inFlight = null;
  });
  return inFlight;
}

/** Decide e (se for o caso) aplica. Chamado na verificação, na navegação, ao sair e no botão. */
export function maybeApply(trigger: UpdateTrigger): void {
  const remote = snapshot.remote;
  const available = !!remote && remote.build.id !== snapshot.current.id;
  const decision = decideUpdate({
    available,
    busy: currentBusy().length > 0,
    hidden: typeof document !== "undefined" && document.visibilityState === "hidden",
    online: typeof navigator === "undefined" || navigator.onLine !== false,
    trigger,
    alreadyTried: available && triedReloadFor(tabStore, remote!.build.id),
  });
  if (decision === "aplicar") void apply(remote!.build.id);
  else if (decision === "adiar") {
    // Espera terminar. Pedido da aluna continua valendo; o resto volta a ser “avisar”.
    pendingTrigger = trigger === "manual" ? "manual" : "periodica";
    set({ status: "aguardando" });
  } else if (decision === "avisar") set({ status: "disponivel" });
  else if (decision === "bloqueada") set({ status: "bloqueada" });
  else if (decision === "sem_conexao") set({ status: "sem_conexao", online: false });
}

function waitFor(cond: () => boolean, ms: number): Promise<boolean> {
  return new Promise((resolve) => {
    if (cond()) return resolve(true);
    const started_ = Date.now();
    const id = setInterval(() => {
      if (cond()) {
        clearInterval(id);
        resolve(true);
      } else if (Date.now() - started_ > ms) {
        clearInterval(id);
        resolve(false);
      }
    }, 100);
  });
}

async function apply(target: string) {
  if (snapshot.status === "aplicando") return;
  set({ status: "aplicando" });
  const reg = await swRegistration();
  if (reg) {
    await reg.update().catch(() => undefined);
    await waitFor(() => !reg.installing, SW_ACTIVATE_TIMEOUT_MS);
    if (reg.waiting) {
      const changed = new Promise<boolean>((resolve) => {
        navigator.serviceWorker.addEventListener("controllerchange", () => resolve(true), { once: true });
        setTimeout(() => resolve(false), SW_ACTIVATE_TIMEOUT_MS);
      });
      reg.waiting.postMessage({ type: "SKIP_WAITING" });
      await changed;
    }
  }
  // Última conferência: algo começou a ser salvo enquanto o service worker ativava? Espera.
  if (currentBusy().length > 0) {
    pendingTrigger = "periodica";
    set({ status: "aguardando" });
    return;
  }
  markReloadFor(tabStore, target);
  window.location.reload();
}

/** Botão “Atualizar aplicativo” (Perfil ou aviso). */
export function applyNow(): void {
  maybeApply("manual");
}

/** Falha ao carregar um arquivo do app: confere a versão e recarrega no máximo uma vez a cada 5 min. */
export function recoverFromFileError(err: unknown): boolean {
  if (!isChunkLoadError(err)) return false;
  if (allowChunkReload(tabStore, Date.now())) {
    window.location.reload();
  } else {
    set({ fileError: true });
  }
  return true;
}

function refreshMedia() {
  const playing = [...document.querySelectorAll("video, audio")].some((m) => !(m as HTMLMediaElement).paused && !(m as HTMLMediaElement).ended);
  setBusy("video", playing);
}

/** Liga tudo uma vez por aba. Devolve a limpeza. */
export function startAppUpdates(): () => void {
  if (started) return () => undefined;
  started = true;
  const cleanups: Array<() => void> = [];
  const on = <K extends keyof WindowEventMap>(target: Window, type: K, fn: (e: WindowEventMap[K]) => void, opts?: AddEventListenerOptions) => {
    target.addEventListener(type, fn, opts);
    cleanups.push(() => target.removeEventListener(type, fn, opts));
  };

  if (afterLoad(tabStore, snapshot.current.id) === "atualizado") set({ justUpdated: true });
  set({ online: navigator.onLine !== false });

  if ("serviceWorker" in navigator) {
    if (serviceWorkerWanted()) {
      navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => undefined);
    } else {
      // Desenvolvimento: nada de service worker antigo segurando arquivos.
      void removeServiceWorker();
    }
  }

  on(window, "online", () => {
    set({ online: true, status: snapshot.status === "sem_conexao" ? "inicial" : snapshot.status });
    void checkForUpdate("conexao");
  });
  on(window, "offline", () => set({ online: false }));
  const onVisibility = () => {
    if (document.visibilityState === "visible") void checkForUpdate("retorno");
    else if (snapshot.status === "disponivel") maybeApply("periodica");
  };
  document.addEventListener("visibilitychange", onVisibility);
  cleanups.push(() => document.removeEventListener("visibilitychange", onVisibility));

  const timer = setInterval(() => {
    if (document.visibilityState === "visible") void checkForUpdate("periodica");
  }, PERIODIC_CHECK_MS);
  cleanups.push(() => clearInterval(timer));

  // Vídeo tocando (players nativos) adia a atualização.
  for (const type of ["play", "pause", "ended", "emptied"]) {
    document.addEventListener(type, refreshMedia, true);
    cleanups.push(() => document.removeEventListener(type, refreshMedia, true));
  }

  // Terminou o que estava em andamento: tenta de novo o que foi adiado.
  cleanups.push(
    onBusyChange(() => {
      if (snapshot.status !== "aguardando" || !pendingTrigger) return;
      setTimeout(() => {
        if (snapshot.status === "aguardando" && pendingTrigger && currentBusy().length === 0) {
          const t = pendingTrigger;
          pendingTrigger = null;
          maybeApply(t);
        }
      }, 300);
    }),
  );
  // Texto digitado/marcação de “não salvo” não avisam: confere de tempos em tempos enquanto aguarda.
  const idlePoll = setInterval(() => {
    if (snapshot.status === "aguardando" && pendingTrigger && currentBusy().length === 0) {
      const t = pendingTrigger;
      pendingTrigger = null;
      maybeApply(t);
    }
  }, 2000);
  cleanups.push(() => clearInterval(idlePoll));

  on(window, "error", (e) => {
    recoverFromFileError(e.error ?? e.message);
  });
  on(window, "unhandledrejection", (e) => {
    recoverFromFileError(e.reason);
  });

  void checkForUpdate("abertura");
  return () => {
    started = false;
    cleanups.forEach((c) => c());
  };
}

export function dismissJustUpdated() {
  set({ justUpdated: false });
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function useAppUpdate(): UpdateSnapshot {
  return useSyncExternalStore(subscribe, () => snapshot, () => SERVER_SNAPSHOT);
}
