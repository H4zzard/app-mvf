/**
 * Turmas (D201): MVF ou MVF SCALE, decididas pelo PRODUTO da Kiwify da compra ativa (ou escolhido pela equipe ao criar
 * a conta manual na Gestão, que grava o mesmo ID de produto). Módulo PURO, lido pelo servidor, pela migration e pelos
 * testes. IDs informados pelo operador em 22/12/2026 (links do painel da Kiwify). A migration
 * `20261222120000_comunidade_e_turmas.sql` grava os MESMOS IDs em `turma_products` (há teste).
 */
export type TurmaId = "mvf" | "scale";

export interface Turma {
  id: TurmaId;
  label: string;
  /** Nome do produto na Kiwify (só para a equipe reconhecer). */
  productName: string;
  productIds: readonly string[];
}

export const TURMAS: readonly Turma[] = [
  // SCALE primeiro: quem tem os dois produtos é da turma SCALE.
  { id: "scale", label: "MVF SCALE", productName: "Acompanhamento MVF SCALE", productIds: ["3b23cf60-e512-11f0-85d7-73a1fe40d39f"] },
  { id: "mvf", label: "MVF", productName: "MVF", productIds: ["73e13b60-f6cb-11f0-ad0a-a7eee4c88b39"] },
];

export const TURMA_LABEL: Record<TurmaId, string> = { mvf: "MVF", scale: "MVF SCALE" };

export const isTurmaId = (v: unknown): v is TurmaId => v === "mvf" || v === "scale";

/** Produto que a conta manual recebe para a turma escolhida. */
export const productForTurma = (t: TurmaId) => TURMAS.find((x) => x.id === t)!.productIds[0];

/** Turma pelos produtos das compras ATIVAS. Produto desconhecido (ou “manual” antigo) = nenhuma turma. SCALE vence. */
export function turmaFromProducts(activeProductIds: readonly string[]): TurmaId | null {
  for (const t of TURMAS) if (t.productIds.some((p) => activeProductIds.includes(p))) return t.id;
  return null;
}
