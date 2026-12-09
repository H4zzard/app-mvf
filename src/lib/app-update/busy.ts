/**
 * Registro de “trabalho importante em andamento” (D179). A atualização do app espera tudo isso
 * terminar: rascunho da triagem não gravado, gravação, geração do plano, comandos do plano, envio
 * para a Nina, vídeo tocando. Sem React; só memória da aba.
 */
type Check = () => boolean;

const checks = new Map<string, Check>();
const running = new Map<string, number>();
const listeners = new Set<() => void>();

const notify = () => listeners.forEach((l) => l());

/** Fonte consultável (ex.: “há rascunho pendente?”). Devolve a função que remove a fonte. */
export function registerBusySource(key: string, check: Check): () => void {
  checks.set(key, check);
  return () => {
    if (checks.get(key) === check) checks.delete(key);
  };
}

/** Marca uma operação em andamento enquanto a promessa não termina. */
export async function whileBusy<T>(key: string, op: () => Promise<T>): Promise<T> {
  running.set(key, (running.get(key) ?? 0) + 1);
  notify();
  try {
    return await op();
  } finally {
    const n = (running.get(key) ?? 1) - 1;
    if (n <= 0) running.delete(key);
    else running.set(key, n);
    notify();
  }
}

/** Liga/desliga um estado (ex.: vídeo tocando). */
export function setBusy(key: string, on: boolean): void {
  if (on) running.set(key, Math.max(1, running.get(key) ?? 0));
  else running.delete(key);
  notify();
}

/** Motivos atuais (vazio = livre para atualizar). */
export function busyReasons(): string[] {
  const out = [...running.keys()];
  for (const [key, check] of checks) {
    try {
      if (check()) out.push(key);
    } catch {
      out.push(key);
    }
  }
  return out;
}

export function onBusyChange(l: () => void): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

/** Só para testes. */
export function resetBusyForTests(): void {
  checks.clear();
  running.clear();
  listeners.clear();
}
