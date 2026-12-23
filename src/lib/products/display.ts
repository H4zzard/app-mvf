/**
 * O que a interface PODE mostrar de cada produto. Puro e determinístico.
 *
 * Dado comercial (preço, comissão, afiliação, links) só é “confirmado” quando:
 * produto oficial + approval "aprovado" + o próprio dado validado (fonte/data).
 * Qualquer outra situação vira “A confirmar” — nunca um número fictício.
 */
import type { Availability, Product, ProductCategory, ProductCollection, ProductFormat } from "./types.ts";

export const TO_CONFIRM = "A confirmar";

export const CATEGORY_LABEL: Record<ProductCategory, string> = {
  skincare: "Skincare",
  maquiagem: "Maquiagem",
  cabelos: "Cabelos",
  corpo: "Corpo e banho",
};
export const categoryLabel = (c: ProductCategory | null) => (c ? CATEGORY_LABEL[c] : "Categoria a confirmar");

export const AVAILABILITY_LABEL: Record<Availability, string> = {
  disponivel: "Disponível",
  em_breve: "Em breve",
  indisponivel: "Indisponível",
  a_confirmar: "Disponibilidade a confirmar",
};

export const FORMAT_LABEL: Record<ProductFormat, string> = {
  aparecendo: "Aparecendo",
  avatar_ia: "Avatar IA",
  maos_produto: "Mãos e produto",
  narracao_imagens: "Narração e imagens",
};

/** Produto publicado oficialmente (os dados comerciais podem ser exibidos). */
export const isApprovedOfficial = (p: Product) => p.origin === "oficial" && p.approval === "aprovado";

/** Produto NUMI oficial aprovado: ganha o link de compra com desconto da turma (D204). */
export const isNumiOffer = (p: Product) => isApprovedOfficial(p) && /^numi$/i.test(p.brand);

/** Pode virar conteúdo agora? (indisponível não aparece em recomendações nem como “pronto”). */
export const isPromotable = (p: Product) => p.availability === "disponivel" || p.availability === "a_confirmar";

const thousands = (digits: string) => digits.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
const brl = (n: number) => {
  const [int, dec] = n.toFixed(2).split(".");
  return `R$ ${thousands(int)},${dec}`;
};
/** Centavos → “R$ 1.234,50” (exato, sem arredondar). */
export function formatCents(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(Math.trunc(cents));
  return `${sign}R$ ${thousands(String(Math.floor(abs / 100)))},${String(abs % 100).padStart(2, "0")}`;
}
/** 4.9 → “4,9”. */
export const formatRating = (v: number) => v.toFixed(1).replace(".", ",");
/** 15622 → “15.622”. */
export const formatCount = (n: number) => thousands(String(Math.trunc(n)));
/** 8700 → “8,7 mil”; 168600 → “168,6 mil” (quantidade informada arredondada, como no TikTok Shop). */
export const formatCountApprox = (n: number) => {
  if (n < 1000) return formatCount(n);
  if (n < 1_000_000) return `${(Math.round(n / 100) / 10).toFixed(1).replace(".", ",").replace(",0", "")} mil`;
  return `${(Math.round(n / 100_000) / 10).toFixed(1).replace(".", ",").replace(",0", "")} mi`;
};
/** “4,9 · 254 avaliações” (avaliações, nunca vendas); aproximada: “4,9 · 8,7 mil avaliações”. */
export const ratingLabel = (r: { value: number; count: number; approximate?: boolean }) =>
  `${formatRating(r.value)} · ${r.approximate ? formatCountApprox(r.count) : formatCount(r.count)} ${r.count === 1 ? "avaliação" : "avaliações"}`;
/** “R$ 16,99” ou, com faixa, “R$ 29,99 a R$ 54,99”. */
export const priceLabel = (p: { amountCents: number; maxAmountCents?: number }) =>
  p.maxAmountCents && p.maxAmountCents > p.amountCents ? `${formatCents(p.amountCents)} a ${formatCents(p.maxAmountCents)}` : formatCents(p.amountCents);

export const COLLECTION_LABEL: Record<ProductCollection, { title: string; description: string }> = {
  selecionados: { title: "Produtos selecionados", description: "Escolhidos pela equipe MVF para as suas próximas estratégias de conteúdo." },
};

/** Ordena pela ordem de exibição (sem ordem vai para o fim, mantendo a ordem do catálogo). */
export function byDisplayOrder(items: Product[]): Product[] {
  return items
    .map((p, i) => ({ p, i }))
    .sort((a, b) => (a.p.order ?? Number.MAX_SAFE_INTEGER) - (b.p.order ?? Number.MAX_SAFE_INTEGER) || a.i - b.i)
    .map((x) => x.p);
}
const date = (iso: string) => iso.split("-").reverse().join("/");

export interface CommercialField {
  label: string;
  confirmed: boolean;
  /** Ex.: “Conferido em 05/11/2026 · Fonte: …”. */
  detail?: string;
}

export interface CommercialInfo {
  price: CommercialField;
  commission: CommercialField;
  affiliation: CommercialField;
  /** Condições oficiais (só produto aprovado). */
  conditions: string;
  productUrl: string | null;
  affiliateUrl: string | null;
}

export function commercialInfo(p: Product): CommercialInfo {
  if (!isApprovedOfficial(p)) {
    return {
      price: { label: TO_CONFIRM, confirmed: false },
      commission: { label: TO_CONFIRM, confirmed: false },
      affiliation: { label: TO_CONFIRM, confirmed: false },
      conditions: "",
      productUrl: null,
      affiliateUrl: null,
    };
  }
  const c = p.commission;
  return {
    price: p.price ? { label: priceLabel(p.price), confirmed: true, detail: `Conferido em ${date(p.price.verifiedAt)}` } : { label: TO_CONFIRM, confirmed: false },
    commission: c
      ? { label: c.type === "percentual" ? `${String(c.value).replace(".", ",")}%` : brl(c.value), confirmed: true, detail: `Conferida em ${date(c.verifiedAt)} · Fonte: ${c.source}` }
      : { label: TO_CONFIRM, confirmed: false },
    affiliation:
      p.affiliation.status === "disponivel"
        ? { label: "Afiliação aberta", confirmed: true }
        : p.affiliation.status === "nao_disponivel"
          ? { label: "Afiliação fechada no momento", confirmed: true }
          : { label: TO_CONFIRM, confirmed: false },
    conditions: p.affiliation.conditions,
    productUrl: p.productUrl,
    affiliateUrl: p.affiliation.affiliateUrl,
  };
}

/** Nota e avaliações exibíveis: só de produto oficial aprovado. */
export const visibleRating = (p: Product) => (isApprovedOfficial(p) && p.rating ? p.rating : null);

/** De onde vieram preço e avaliações (para a aluna não achar que é tempo real). */
export function dataSourceNote(p: Product): string | null {
  if (!isApprovedOfficial(p) || (!p.price && !p.rating)) return null;
  const when = p.infoUpdatedAt ?? p.price?.verifiedAt ?? p.rating?.verifiedAt;
  const who = p.dataSource || "Informado pela equipe MVF";
  return `Preço e avaliações · fonte: ${who.charAt(0).toLowerCase()}${who.slice(1)}${when ? ` em ${date(when)}` : ""}. Não é atualizado em tempo real com o TikTok Shop.`;
}

/** Nota da seção (vários produtos): “Preços e avaliações informados … em 04/12/2026. …”. */
export function sectionSourceNote(items: Product[]): string | null {
  const dated = items.filter((p) => isApprovedOfficial(p) && (p.price || p.rating));
  if (!dated.length) return null;
  const dates = [...new Set(dated.map((p) => p.infoUpdatedAt ?? p.price?.verifiedAt ?? p.rating?.verifiedAt).filter(Boolean))] as string[];
  const when = dates.length === 1 ? ` em ${date(dates[0])}` : "";
  return `Preços e avaliações informados manualmente pela equipe MVF${when}. Não são atualizados em tempo real com o TikTok Shop.`;
}

/** Benefícios exibíveis: só de produto oficial aprovado (nunca de rascunho ou demo). */
export const visibleBenefits = (p: Product) => (isApprovedOfficial(p) ? p.approvedBenefits : []);

/** Selo de origem para card e detalhe. */
export function originLabel(p: Product): { label: string; demo: boolean } {
  if (p.origin === "demonstrativo") return { label: "Produto demonstrativo", demo: true };
  if (p.approval !== "aprovado") return { label: "Oficial · cadastro em preenchimento", demo: false };
  if (/^numi$/i.test(p.brand)) return { label: "Oficial NUMI", demo: false };
  return { label: "Selecionado pela equipe MVF", demo: false };
}

/** Foto principal (ou null → fallback visual, nunca imagem inventada). */
export const coverOf = (p: Product) => p.images[0] ?? null;
