/**
 * Limitador simples em memória (por instância do servidor), complementar aos
 * limites do próprio Supabase Auth (1 link/60 s por e-mail por padrão).
 * Em múltiplas instâncias, cada uma tem seu contador — aceitável como camada extra.
 * Módulo puro (relógio injetável).
 */
export class RateLimiter {
  private hits = new Map<string, number[]>();
  /** Chaves que já foram RECUSADAS na janela atual (são as últimas a sair na poda). */
  private denied = new Set<string>();
  private readonly limit: number;
  private readonly windowMs: number;
  private readonly now: () => number;
  private readonly maxKeys: number;

  constructor(limit: number, windowMs: number, now: () => number = Date.now, maxKeys = 10_000) {
    this.limit = limit;
    this.windowMs = windowMs;
    this.now = now;
    this.maxKeys = maxKeys;
  }

  /** Quantas chaves estão guardadas (para testes e diagnóstico). */
  get size(): number {
    return this.hits.size;
  }

  /**
   * Mantém o mapa limitado SEM desbloquear ninguém à toa: antes apagava tudo (`clear()`), e quem
   * enchesse o mapa com chaves novas zerava os bloqueios. Ordem: chaves vencidas → chaves antigas
   * que nunca foram recusadas → só em último caso as recusadas mais antigas (exige limit × maxKeys tentativas).
   */
  private prune(t: number) {
    const target = Math.floor(this.maxKeys * 0.9); // folga: não percorre o mapa a cada pedido
    const drop = (k: string) => {
      this.hits.delete(k);
      this.denied.delete(k);
    };
    for (const [k, list] of this.hits) if (!list.some((x) => x > t - this.windowMs)) drop(k);
    for (const k of this.hits.keys()) {
      if (this.hits.size <= target) return;
      if (!this.denied.has(k)) drop(k);
    }
    for (const k of this.hits.keys()) {
      if (this.hits.size <= target) return;
      drop(k);
    }
  }

  /** Registra a tentativa e diz se está dentro do limite. */
  take(key: string): boolean {
    const t = this.now();
    const recent = (this.hits.get(key) ?? []).filter((x) => x > t - this.windowMs);
    if (recent.length >= this.limit) {
      this.hits.set(key, recent);
      this.denied.add(key);
      return false;
    }
    recent.push(t);
    this.hits.set(key, recent);
    this.denied.delete(key);
    if (this.hits.size > this.maxKeys) this.prune(t); // evita crescimento ilimitado
    return true;
  }
}
