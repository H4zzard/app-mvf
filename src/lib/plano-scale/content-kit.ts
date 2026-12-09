/**
 * Kit de PRODUTO e CONTEÚDO da jornada (Etapa 04, B13–B24). Puro: sem React, sem rede, sem IA.
 * Só lê dados já existentes (respostas da triagem, catálogo do plano, referências de produtos
 * decididas no servidor). Não decide se um bloco se aplica: isso é do motor.
 */
import { QUESTIONS } from "../triagem/questions.ts";
import type { TriagemPlanInput } from "../triagem/contract.ts";
import type { PostIqConfig } from "../../config/postiq.ts";

/* ------------------------------ Categorias (B17) ------------------------------ */

function optionLabels(id: string): Record<string, string> {
  const q = QUESTIONS.find((x) => x.id === id);
  const options: readonly { value: string; label: string }[] = q && "options" in q && Array.isArray(q.options) ? q.options : [];
  return Object.fromEntries(options.map((o) => [o.value, o.label]));
}

/** Rótulos das categorias da pergunta 17 (fonte: a própria pergunta da triagem). */
export const CATEGORY_LABEL: Readonly<Record<string, string>> = optionLabels("categorias");

/** Categorias da pergunta 17 que NÃO têm linha na tabela da p. 12 (pendência editorial; nada inventado). */
export const CATEGORIES_WITHOUT_TABLE_ROW = ["cosmetico", "outras"] as const;

export function categoriesWithoutRow(input: TriagemPlanInput): string[] {
  return (input.categorias ?? []).filter((c) => (CATEGORIES_WITHOUT_TABLE_ROW as readonly string[]).includes(c)).map((c) => CATEGORY_LABEL[c] ?? c);
}

/**
 * Formatos de uma linha da tabela da p. 12 em “cartões”. Divide nas vírgulas do PDF, mas mantém
 * “sem prometer cura” junto da frase anterior (o sentido não pode se perder).
 */
export function formatChips(text: string): string[] {
  const parts = text.split(",").map((p) => p.trim()).filter(Boolean);
  const out: string[] = [];
  for (const p of parts) {
    if (/^sem\s/i.test(p) && out.length) out[out.length - 1] = `${out[out.length - 1]}, ${p}`;
    else out.push(p);
  }
  return out.map((p) => p.charAt(0).toUpperCase() + p.slice(1));
}

/* --------------------------- Produtos (Marketplace) --------------------------- */

/** O mínimo de um produto do Marketplace que o plano recebe do servidor (nada comercial). */
export interface PlanProductRef {
  id: string;
  name: string;
  brand: string;
  /** Categoria do Marketplace (vocabulário próprio: skincare, maquiagem, cabelos, corpo). */
  category: string | null;
  origin: "oficial" | "demonstrativo";
  /** Oficial e aprovado (o único tipo que aluna real vê). */
  approvedOfficial: boolean;
}

/** Rótulo na lista: demonstrativo e oficial ainda não publicado ficam identificados (nunca parecem reais/publicados). */
export function productOptionLabel(p: Pick<PlanProductRef, "name" | "origin" | "approvedOfficial">): string {
  if (p.origin === "demonstrativo") return `${p.name} (demonstrativo)`;
  return p.approvedOfficial ? p.name : `${p.name} (não publicado)`;
}

/**
 * Pergunta 17 → categoria do Marketplace. SÓ correspondências literais (mesmo nome nos dois
 * vocabulários). “Beleza”, “Saúde”, “Casa”… não são associadas a nada por suposição.
 */
export const TRIAGE_TO_PRODUCT_CATEGORY: Readonly<Record<string, string>> = { maquiagem: "maquiagem", skincare: "skincare" };

/** Produtos do Marketplace com categoria CADASTRADA igual a uma escolhida. Sem resultado = lista vazia (nunca preenchida). */
export function productsForCategories(input: TriagemPlanInput, refs: readonly PlanProductRef[]): PlanProductRef[] {
  const wanted = new Set((input.categorias ?? []).map((c) => TRIAGE_TO_PRODUCT_CATEGORY[c]).filter(Boolean));
  return refs.filter((p) => p.category !== null && wanted.has(p.category));
}

/** NUMI (B18): só produto OFICIAL e APROVADO da marca. Rascunho nunca aparece. */
export function numiProducts(refs: readonly PlanProductRef[]): PlanProductRef[] {
  return refs.filter((p) => p.approvedOfficial && /^numi$/i.test(p.brand.trim()));
}

/* ------------------------------ Compra/amostra (B16) ------------------------------ */

export const PURCHASE_PREF_LABEL: Readonly<Record<string, string>> = optionLabels("comprar_amostra");

export type SampleOption = "compra" | "reembolsavel" | "gratuita";

/** Quais cartões da comparação ficam em destaque pela preferência da pergunta 16 (só destaque; nada é escondido). */
export function highlightedSampleOptions(pref: TriagemPlanInput["comprarOuAmostra"]): SampleOption[] {
  if (pref === "comprar") return ["compra"];
  if (pref === "pedir_amostra") return ["reembolsavel", "gratuita"];
  if (pref === "os_dois") return ["compra", "reembolsavel", "gratuita"];
  return [];
}

/* ------------------------------------ PostIQ ------------------------------------ */

/** Link da PostIQ só se for https válido e aprovado; senão `null` (a tela não mostra botão). */
export function postIqLink(cfg: PostIqConfig): string | null {
  if (!cfg.url || !cfg.approvedAt) return null;
  try {
    const u = new URL(cfg.url);
    return u.protocol === "https:" ? u.toString() : null;
  } catch {
    return null;
  }
}

/* ------------------------------ Atalhos internos ------------------------------ */

/** Ferramentas do app disponíveis para quem está vendo o plano (decidido NO SERVIDOR). */
export interface PlanTools {
  marketplace: boolean;
  studio: boolean;
  virais: boolean;
}

/**
 * Atalho interno permitido? Só rotas que existem e que a aluna pode abrir agora. Produto do
 * Marketplace só pelo ID conhecido. Sem parâmetros arbitrários.
 */
export function safePlanHref(href: string, tools: PlanTools, productIds: ReadonlySet<string>): boolean {
  if (href === "/videos-virais") return tools.virais;
  if (href === "/estudio-ia/roteiros" || href === "/estudio-ia/animar") return tools.studio;
  if (href === "/marketplace") return tools.marketplace;
  const m = /^\/marketplace\/([a-z0-9-]{1,80})$/.exec(href);
  if (m) return tools.marketplace && productIds.has(m[1]);
  return false;
}
