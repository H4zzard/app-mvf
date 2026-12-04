/**
 * Filtros e ordenação da biblioteca. Puro.
 * Um filtro só aparece quando há dados reais que o tornam útil (≥ 2 valores distintos).
 */
import type { ViralCard } from "./types.ts";

export type ViralSort = "recentes" | "gmv_desc" | "gmv_asc";

export interface ViralQuery {
  onlySaved: boolean;
  category: string | null;
  product: string | null;
  sort: ViralSort;
}

export const DEFAULT_VIRAL_QUERY: ViralQuery = { onlySaved: false, category: null, product: null, sort: "recentes" };

export const SORT_LABEL: Record<ViralSort, string> = {
  recentes: "Mais recentes",
  gmv_desc: "Maior GMV",
  gmv_asc: "Menor GMV",
};

type Item = Pick<ViralCard, "id" | "order" | "addedAt" | "gmv" | "category" | "product">;

const distinct = (values: (string | null | undefined)[]) =>
  [...new Set(values.filter((v): v is string => typeof v === "string" && v.length > 0))].sort((a, b) => a.localeCompare(b, "pt-BR"));

/** Opções que fazem sentido com os dados atuais. */
export function viralFilterOptions(items: Item[]) {
  const categories = distinct(items.map((i) => i.category));
  const products = distinct(items.map((i) => i.product?.name));
  const withGmv = items.filter((i) => i.gmv).length;
  return {
    categories: categories.length >= 2 ? categories : [],
    products: products.length >= 2 ? products : [],
    sorts: (withGmv >= 2 ? ["recentes", "gmv_desc", "gmv_asc"] : ["recentes"]) as ViralSort[],
  };
}

export function filterViralCards<T extends Item>(items: T[], q: ViralQuery, saved: readonly string[]): T[] {
  const savedSet = new Set(saved);
  const list = items.filter(
    (i) =>
      (!q.onlySaved || savedSet.has(i.id)) &&
      (!q.category || i.category === q.category) &&
      (!q.product || i.product?.name === q.product),
  );
  const recent = (a: T, b: T) => b.addedAt.localeCompare(a.addedAt) || a.order - b.order || a.id.localeCompare(b.id);
  if (q.sort === "recentes") return list.sort(recent);
  const dir = q.sort === "gmv_desc" ? -1 : 1;
  // Sem GMV informado vai sempre para o fim (nunca vira zero).
  return list.sort((a, b) => {
    if (!a.gmv || !b.gmv) return a.gmv ? -1 : b.gmv ? 1 : recent(a, b);
    return dir * (a.gmv.cents - b.gmv.cents) || recent(a, b);
  });
}

/** Carregamento progressivo: quantos cards mostrar por vez. */
export const VIRAL_PAGE_SIZE = 20;
