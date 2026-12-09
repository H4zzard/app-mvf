/**
 * Política de atualização do app (D179). Pura e testável: decide QUANDO aplicar uma versão nova,
 * protege contra laço de recarga e reconhece falhas de carregamento de arquivos (ChunkLoadError).
 * Sem React, sem rede; o armazenamento da sessão da aba é injetado.
 */

/** O que disparou a verificação/aplicação. */
/** `verificacao` = botão “Verificar atualizações” (só mostra); `manual` = botão “Atualizar aplicativo” (aplica). */
export type UpdateTrigger = "abertura" | "retorno" | "conexao" | "periodica" | "navegacao" | "verificacao" | "manual" | "falha_arquivo";

export interface UpdateFacts {
  /** Versão nova confirmada pelo servidor. */
  available: boolean;
  /** Há gravação pendente, geração do plano, envio, vídeo tocando ou texto sendo digitado. */
  busy: boolean;
  /** Aba em segundo plano. */
  hidden: boolean;
  online: boolean;
  trigger: UpdateTrigger;
  /** Esta aba já recarregou para esta versão (guarda contra laço). */
  alreadyTried: boolean;
}

/**
 * - `aplicar`: ativa o service worker novo e recarrega UMA vez.
 * - `adiar`: há algo importante em andamento; tenta de novo quando terminar.
 * - `avisar`: em uso, nada em andamento: mostra “Nova atualização disponível” e aplica na próxima
 *   navegação, ao sair do app ou no botão (nunca recarrega no meio da leitura/vídeo).
 * - `bloqueada`: já recarregou para esta versão e ela não pegou: não insiste (sem laço).
 */
export type UpdateDecision = "nada" | "aplicar" | "adiar" | "avisar" | "bloqueada" | "sem_conexao";

export function decideUpdate(f: UpdateFacts): UpdateDecision {
  if (!f.available) return "nada";
  if (!f.online) return "sem_conexao";
  // O botão da aluna pode tentar de novo; o automático nunca insiste (sem laço).
  if (f.alreadyTried && f.trigger !== "manual") return "bloqueada";
  if (f.busy) return "adiar";
  if (f.trigger === "manual" || f.trigger === "abertura" || f.trigger === "navegacao" || f.trigger === "falha_arquivo") return "aplicar";
  if (f.hidden) return "aplicar";
  return "avisar";
}

/** Armazenamento da ABA (sessionStorage), injetado. Nunca dado da aluna: só marcadores técnicos. */
export interface TabStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export const RELOAD_KEY = "mvf-atualizacao";
export const CHUNK_KEY = "mvf-falha-arquivo";
/** Intervalo mínimo entre duas recargas por falha de arquivo. */
export const CHUNK_RELOAD_GAP_MS = 5 * 60 * 1000;

/** Já recarregamos esta aba para ESTA versão? */
export function triedReloadFor(store: TabStore, target: string): boolean {
  return store.getItem(RELOAD_KEY) === target;
}

export function markReloadFor(store: TabStore, target: string): void {
  store.setItem(RELOAD_KEY, target);
}

/**
 * Depois de carregar: se a aba recarregou para a versão que está rodando, a atualização pegou
 * (mostra “App atualizado” uma vez e limpa o marcador). Se recarregou para outra, mantém o marcador
 * (evita laço quando o servidor ainda entrega a versão antiga).
 */
export function afterLoad(store: TabStore, running: string): "atualizado" | "normal" {
  const target = store.getItem(RELOAD_KEY);
  if (target && target === running) {
    store.removeItem(RELOAD_KEY);
    return "atualizado";
  }
  return "normal";
}

/** Mensagens/erros de arquivo de outro build (pedaço de JS/CSS que sumiu). */
export function isChunkLoadError(err: unknown): boolean {
  const text =
    typeof err === "string"
      ? err
      : err && typeof err === "object"
        ? `${(err as { name?: unknown }).name ?? ""} ${(err as { message?: unknown }).message ?? ""}`
        : "";
  return /ChunkLoadError|Loading (CSS )?chunk [\w-]+ failed|Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module/i.test(text);
}

/** Recarregar por falha de arquivo? No máximo uma vez a cada `CHUNK_RELOAD_GAP_MS` por aba. */
export function allowChunkReload(store: TabStore, now: number): boolean {
  const last = Number(store.getItem(CHUNK_KEY) ?? "0");
  if (Number.isFinite(last) && now - last < CHUNK_RELOAD_GAP_MS) return false;
  store.setItem(CHUNK_KEY, String(now));
  return true;
}
