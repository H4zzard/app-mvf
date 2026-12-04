/**
 * Formatação em português do Brasil (GMV, duração, datas). Puro.
 * Nunca estima: só formata o que foi informado.
 */

const nf = (max: number) => new Intl.NumberFormat("pt-BR", { maximumFractionDigits: max, minimumFractionDigits: 0 });

/** “R$ 228 mil”, “R$ 12,5 mil”, “R$ 1,2 mi”, “R$ 950”. Para os cards. */
export function formatGmvCompact(cents: number): string {
  const reais = cents / 100;
  if (reais >= 1_000_000) return `R$ ${nf(1).format(Math.floor(reais / 100_000) / 10)} mi`;
  if (reais >= 1_000) {
    const mil = reais / 1_000;
    return `R$ ${nf(mil < 100 ? 1 : 0).format(mil < 100 ? Math.floor(mil * 10) / 10 : Math.floor(mil))} mil`;
  }
  return `R$ ${nf(0).format(Math.floor(reais))}`;
}

/** “R$ 228.000,00” (espaço comum, para leitura e testes estáveis). */
export function formatBrl(cents: number): string {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(cents / 100).replace(/\s/g, " ");
}

/** Valor completo nos detalhes; arredondado vira “cerca de”. */
export function formatGmvFull(cents: number, approximate: boolean): string {
  return approximate ? `cerca de ${formatBrl(cents)}` : formatBrl(cents);
}

/** “0:46”, “1:08”. */
export function formatDuration(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** “45 segundos”, “1 minuto e 8 segundos” (leitores de tela). */
export function durationLabel(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  const sp = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
  if (!m) return sp(r, "segundo", "segundos");
  return r ? `${sp(m, "minuto", "minutos")} e ${sp(r, "segundo", "segundos")}` : sp(m, "minuto", "minutos");
}

/** “2026-12-04” → “04/12/2026”. */
export function formatDate(iso: string): string {
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}

/**
 * Lê o GMV como a equipe escreve: “R$228mil”, “R$ 534 mil”, “1,2 mi”, “228.000”, “228000,50”.
 * Sufixo “mil”/“mi” marca o valor como arredondado. Devolve `null` se não for um valor válido.
 */
export function parseGmvInput(input: string): { amountCents: number; approximate: boolean } | null {
  const t = input.trim().toLowerCase().replace(/^r\$\s*/, "").replace(/\s+/g, "");
  const m = t.match(/^(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?(mil|mi|milh(?:ão|ao|ões|oes))?$/);
  if (!m) return null;
  const whole = Number(m[1].replace(/\./g, ""));
  const frac = m[2] ? Number(m[2].padEnd(2, "0")) / 100 : 0;
  const value = whole + frac;
  const mult = !m[3] ? 1 : m[3] === "mil" ? 1_000 : 1_000_000;
  const cents = Math.round(value * mult * 100);
  if (!Number.isSafeInteger(cents) || cents <= 0) return null;
  return { amountCents: cents, approximate: mult > 1 };
}
