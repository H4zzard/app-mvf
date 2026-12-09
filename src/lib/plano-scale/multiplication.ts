/**
 * Calculadora da multiplicação de vídeos (B23, PDF p. 14). Pura e determinística: sem IA, sem
 * rede, sem `Date`. Todos os números vêm de `MULTIPLICATION_PLANS` (fonte estruturada única do
 * catálogo); nada é repetido aqui.
 *
 * É um cálculo de PLANEJAMENTO: escolher uma meta não conclui tarefa, não dá XP e não significa
 * que algum vídeo foi gravado.
 */
import { FULL_BLOCK, MULTIPLICATION_PLANS } from "./catalog.ts";

export type PerDay = (typeof MULTIPLICATION_PLANS)[number]["perDay"];

/** Botões do seletor, na ordem do PDF: 1, 2, 3, 5, 10, 20, 30 e 40 vídeos por dia. */
export const PER_DAY_OPTIONS: readonly PerDay[] = MULTIPLICATION_PLANS.map((r) => r.perDay);

export const isPerDay = (v: unknown): v is PerDay => typeof v === "number" && (PER_DAY_OPTIONS as readonly number[]).includes(v);

export interface Combination {
  hooks: number;
  developments: number;
  /** Ganchos x desenvolvimentos. */
  combos: number;
  /** Trechos gravados para gerar as combinações (ganchos + desenvolvimentos). */
  segments: number;
  free: number;
  broll: number;
  /** Vídeos de uma combinação completa (combos + livres + B-roll). */
  total: number;
}

export interface MultiplicationResult {
  perDay: PerDay;
  weeklyGoal: number;
  /** “Como montar”, texto do PDF. */
  formula: string;
  /** 0 = montagem direta (até 5 por dia); > 0 = número de blocos completos. */
  blocks: number;
  /** A combinação desenhada: a montagem direta ou UM bloco completo. */
  unit: Combination;
  /** Produção total da semana (“Vídeos prontos”). */
  totalProduced: number;
  /** Reserva para imprevistos = produção total − meta semanal (nunca negativa no PDF). */
  reserve: number;
  /** Totais da semana (somando os blocos). */
  totals: { hooks: number; developments: number; combos: number; segments: number; free: number; broll: number };
}

function combination(hooks: number, developments: number, free: number, broll: number): Combination {
  const combos = hooks * developments;
  return { hooks, developments, combos, segments: hooks + developments, free, broll, total: combos + free + broll };
}

/** Bloco completo (6 x 3 + 2 livres + 2 B-roll = 22), calculado a partir de `FULL_BLOCK`. */
export const FULL_BLOCK_COMBINATION: Combination = combination(FULL_BLOCK.hooks, FULL_BLOCK.developments, FULL_BLOCK.free, FULL_BLOCK.broll);

export function multiply(perDay: PerDay): MultiplicationResult {
  const row = MULTIPLICATION_PLANS.find((r) => r.perDay === perDay);
  if (!row) throw new Error(`Meta diária fora da tabela: ${String(perDay)}`);
  const weeklyGoal = row.perDay * 7;
  const blocks = row.blocks;
  const unit = blocks > 0 ? FULL_BLOCK_COMBINATION : combination(row.hooks, row.developments, row.free, row.broll);
  const n = blocks > 0 ? blocks : 1;
  const totalProduced = unit.total * n;
  return {
    perDay: row.perDay,
    weeklyGoal,
    formula: row.formula,
    blocks,
    unit,
    totalProduced,
    reserve: totalProduced - weeklyGoal,
    totals: {
      hooks: unit.hooks * n,
      developments: unit.developments * n,
      combos: unit.combos * n,
      segments: unit.segments * n,
      free: unit.free * n,
      broll: unit.broll * n,
    },
  };
}

/** Frase acessível da combinação (não depende de cor nem do desenho). 100% IA: “gerando” em vez de “gravando”. */
export function describeCombination(c: Combination, verb: "gravando" | "gerando" = "gravando"): string {
  const plural = (n: number, s: string, p: string) => `${n} ${n === 1 ? s : p}`;
  const extras = [c.free ? plural(c.free, "vídeo livre", "vídeos livres") : "", c.broll ? plural(c.broll, "B-roll", "B-rolls") : ""].filter(Boolean);
  return `${plural(c.hooks, "gancho", "ganchos")} combinados com ${plural(c.developments, "desenvolvimento", "desenvolvimentos")} produzem ${plural(
    c.combos,
    "vídeo",
    "vídeos",
  )}, ${verb} ${plural(c.segments, "trecho", "trechos")}${extras.length ? `; mais ${extras.join(" e ")}` : ""}: ${plural(c.total, "vídeo", "vídeos")} no total.`;
}
