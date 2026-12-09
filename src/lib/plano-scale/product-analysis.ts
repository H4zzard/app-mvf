/**
 * Ferramenta OPCIONAL de análise de produto (B13, PDF p. 11). Pura e determinística.
 *
 * Complementa o conteúdo oficial; não muda o progresso do motor (conferir um produto não conclui
 * nenhuma tarefa). Regras:
 * - Informação ausente fica DESCONHECIDA (`null`), nunca vira zero.
 * - Cada critério é “atende”, “não atende” ou “ainda não informado”. Sem pontuação, sem nota,
 *   sem aprovação automática: “Nenhuma métrica decide sozinha: olhe o conjunto.” A decisão é dela.
 * - Conversão do PDF = quem COMPROU dividido por quem pôs no CARRINHO (não é sobre cliques nem views).
 * - Loja: “Menos de 50 vendas e nenhum review, não afilie.” — as DUAS condições juntas. 50 vendas
 *   sozinhas não são requisito mínimo; nenhuma nota mínima ou critério extra é inventado.
 * - Nada vem do Kalodata nem do Marketplace automaticamente (sem API, sem consulta em tempo real).
 */

/** Limites oficiais (p. 11). Conteúdo metodológico versionado, não garantia de venda. */
export const PRODUCT_THRESHOLDS = { ctrMinPercent: 4, conversionMinPercent: 10, maxCreators: 2000, storeMinSales: 50 } as const;

export const ANALYSIS_TEXT_LIMITS = { name: 80, notes: 300 } as const;

export type YesNo = "sim" | "nao" | null;

/** O que a aluna digitou (texto cru do formulário). Vazio = não informado. */
export interface AnalysisForm {
  name: string;
  /** Produto do Marketplace MVF usado como referência (só o ID; nenhuma métrica vem de lá). */
  productId: string | null;
  ctr: string;
  /** Conversão informada direto (%). Alternativa: compras + carrinho. */
  conversion: string;
  purchases: string;
  carts: string;
  creators: string;
  storeSales: string;
  hasReviews: YesNo;
  affinity: YesNo;
  addedValue: YesNo;
  storeNotes: string;
  linkNotes: string;
}

export const EMPTY_ANALYSIS_FORM: AnalysisForm = {
  name: "",
  productId: null,
  ctr: "",
  conversion: "",
  purchases: "",
  carts: "",
  creators: "",
  storeSales: "",
  hasReviews: null,
  affinity: null,
  addedValue: null,
  storeNotes: "",
  linkNotes: "",
};

/** Análise validada (o que fica guardado na sessão). `null` = não informado. */
export interface ProductAnalysis {
  id: string;
  name: string;
  productId: string | null;
  ctrPercent: number | null;
  conversionPercent: number | null;
  /** Quando a conversão foi calculada pelas contagens (para mostrar a conta). */
  conversionFrom: { purchases: number; carts: number } | null;
  creators: number | null;
  storeSales: number | null;
  hasReviews: boolean | null;
  affinity: boolean | null;
  addedValue: boolean | null;
  storeNotes: string;
  linkNotes: string;
}

export type AnalysisField = "name" | "ctr" | "conversion" | "purchases" | "carts" | "creators" | "storeSales" | "storeNotes" | "linkNotes";

type Parsed = { ok: true; value: number | null } | { ok: false; error: string };

const blank = (raw: string) => raw.trim() === "";

/** Percentual 0–100. Aceita “4”, “4,5”, “4.5”, “4%”. Vazio = não informado. */
export function parsePercent(raw: string): Parsed {
  if (blank(raw)) return { ok: true, value: null };
  const s = raw.trim().replace(/%$/, "").trim().replace(",", ".");
  if (!/^-?\d+(\.\d+)?$/.test(s)) return { ok: false, error: "Use só números (ex.: 4,5)." };
  const v = Number(s);
  if (!Number.isFinite(v)) return { ok: false, error: "Número inválido." };
  if (v < 0) return { ok: false, error: "Não pode ser negativo." };
  if (v > 100) return { ok: false, error: "Percentual não passa de 100%." };
  return { ok: true, value: v };
}

/** Contagem inteira ≥ 0. Aceita separador de milhar (“2.000”, “2 000”). Vazio = não informado. */
export function parseCount(raw: string): Parsed {
  if (blank(raw)) return { ok: true, value: null };
  const s = raw.trim();
  if (/^-/.test(s)) return { ok: false, error: "Não pode ser negativo." };
  if (!/^\d{1,3}([.\s]\d{3})*$|^\d+$/.test(s)) return { ok: false, error: "Use um número inteiro (ex.: 1.500)." };
  const v = Number(s.replace(/[.\s]/g, ""));
  if (!Number.isSafeInteger(v)) return { ok: false, error: "Número grande demais." };
  return { ok: true, value: v };
}

/** Conversão do PDF: compras ÷ carrinho. Denominador zero ou compras > carrinho são impossíveis. */
export function computeConversion(purchases: number, carts: number): { ok: true; percent: number } | { ok: false; error: string } {
  if (!Number.isInteger(purchases) || !Number.isInteger(carts) || purchases < 0 || carts < 0) return { ok: false, error: "Use números inteiros, sem negativos." };
  if (carts === 0) return { ok: false, error: "Sem ninguém no carrinho não dá para calcular a conversão." };
  if (purchases > carts) return { ok: false, error: "Compras não podem ser mais do que as pessoas que puseram no carrinho." };
  return { ok: true, percent: (purchases / carts) * 100 };
}

const cleanText = (s: string, max: number) =>
  s
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);

const yes = (v: YesNo): boolean | null => (v === "sim" ? true : v === "nao" ? false : null);

export type ValidationResult = { ok: true; analysis: Omit<ProductAnalysis, "id"> } | { ok: false; errors: Partial<Record<AnalysisField, string>> };

/** Valida o formulário. Só o nome é obrigatório (para identificar a análise); o resto pode ficar em branco. */
export function validateAnalysis(form: AnalysisForm): ValidationResult {
  const errors: Partial<Record<AnalysisField, string>> = {};
  const name = cleanText(form.name, ANALYSIS_TEXT_LIMITS.name);
  if (!name) errors.name = "Dê um nome ao produto para guardar a análise.";
  if (form.name.trim().length > ANALYSIS_TEXT_LIMITS.name) errors.name = `Até ${ANALYSIS_TEXT_LIMITS.name} caracteres.`;

  const take = (field: AnalysisField, r: Parsed) => {
    if (!r.ok) {
      errors[field] = r.error;
      return null;
    }
    return r.value;
  };
  const ctr = take("ctr", parsePercent(form.ctr));
  let conversion = take("conversion", parsePercent(form.conversion));
  const purchases = take("purchases", parseCount(form.purchases));
  const carts = take("carts", parseCount(form.carts));
  const creators = take("creators", parseCount(form.creators));
  const storeSales = take("storeSales", parseCount(form.storeSales));

  let conversionFrom: ProductAnalysis["conversionFrom"] = null;
  const hasCounts = !blank(form.purchases) || !blank(form.carts);
  if (hasCounts && !errors.purchases && !errors.carts) {
    if (purchases === null) errors.purchases = "Informe também quantas pessoas compraram.";
    else if (carts === null) errors.carts = "Informe também quantas pessoas puseram no carrinho.";
    else {
      const c = computeConversion(purchases, carts);
      if (!c.ok) errors.carts = c.error;
      else if (conversion !== null && Math.abs(conversion - c.percent) > 0.05) {
        errors.conversion = "A conversão informada não bate com a conta de compras e carrinho. Deixe só uma das duas.";
      } else {
        conversion = c.percent;
        conversionFrom = { purchases, carts };
      }
    }
  }
  for (const [field, max] of [
    ["storeNotes", ANALYSIS_TEXT_LIMITS.notes],
    ["linkNotes", ANALYSIS_TEXT_LIMITS.notes],
  ] as const) {
    if (form[field].trim().length > max) errors[field] = `Até ${max} caracteres.`;
  }
  if (Object.keys(errors).length) return { ok: false, errors };
  return {
    ok: true,
    analysis: {
      name,
      productId: form.productId,
      ctrPercent: ctr,
      conversionPercent: conversion,
      conversionFrom,
      creators,
      storeSales,
      hasReviews: yes(form.hasReviews),
      affinity: yes(form.affinity),
      addedValue: yes(form.addedValue),
      storeNotes: cleanText(form.storeNotes, ANALYSIS_TEXT_LIMITS.notes),
      linkNotes: cleanText(form.linkNotes, ANALYSIS_TEXT_LIMITS.notes),
    },
  };
}

/** Volta uma análise guardada para o formulário (editar sem perder o que já foi digitado). */
export function formOf(a: ProductAnalysis): AnalysisForm {
  const n = (v: number | null) => (v === null ? "" : String(v).replace(".", ","));
  const yn = (v: boolean | null): YesNo => (v === true ? "sim" : v === false ? "nao" : null);
  return {
    name: a.name,
    productId: a.productId,
    ctr: n(a.ctrPercent),
    conversion: a.conversionFrom ? "" : n(a.conversionPercent),
    purchases: a.conversionFrom ? String(a.conversionFrom.purchases) : "",
    carts: a.conversionFrom ? String(a.conversionFrom.carts) : "",
    creators: n(a.creators),
    storeSales: n(a.storeSales),
    hasReviews: yn(a.hasReviews),
    affinity: yn(a.affinity),
    addedValue: yn(a.addedValue),
    storeNotes: a.storeNotes,
    linkNotes: a.linkNotes,
  };
}

/* ------------------------------- Critérios ------------------------------- */

export type CriterionStatus = "atende" | "nao_atende" | "nao_informado";

export const CRITERION_STATUS_LABEL: Record<CriterionStatus, string> = {
  atende: "Atende",
  nao_atende: "Não atende",
  nao_informado: "Ainda não informado",
};

export type CriterionId = "afinidade" | "valor_agregado" | "ctr" | "conversao" | "criadores" | "loja";

export interface CriterionResult {
  id: CriterionId;
  /** Critério do B13 a que se refere (número do PDF). */
  pdfItem: 2 | 3 | 4 | 5;
  label: string;
  status: CriterionStatus;
  /** O que foi informado, em texto (ou a explicação do “não informado”). */
  detail: string;
}

const pct = (v: number) => `${(Math.round(v * 100) / 100).toString().replace(".", ",")}%`;
const int = (v: number) => v.toLocaleString("pt-BR");

function bool(id: CriterionId, pdfItem: 2 | 3, label: string, v: boolean | null): CriterionResult {
  return { id, pdfItem, label, status: v === null ? "nao_informado" : v ? "atende" : "nao_atende", detail: v === null ? "Responda sim ou não." : v ? "Você respondeu sim." : "Você respondeu não." };
}

/**
 * Avalia cada critério separadamente. NÃO soma, não dá nota e não aprova o produto: a tela mostra
 * sempre “Nenhuma métrica decide sozinha: olhe o conjunto.” e deixa a decisão com a aluna.
 */
export function evaluateAnalysis(a: Omit<ProductAnalysis, "id">): CriterionResult[] {
  const T = PRODUCT_THRESHOLDS;
  const out: CriterionResult[] = [
    bool("afinidade", 2, "Afinidade: o seu público compraria isso?", a.affinity),
    bool("valor_agregado", 3, "Valor agregado: parece mais caro do que custa?", a.addedValue),
  ];
  out.push(
    a.ctrPercent === null
      ? { id: "ctr", pdfItem: 4, label: `CTR de pelo menos ${T.ctrMinPercent}%`, status: "nao_informado", detail: "CTR não informado." }
      : { id: "ctr", pdfItem: 4, label: `CTR de pelo menos ${T.ctrMinPercent}%`, status: a.ctrPercent >= T.ctrMinPercent ? "atende" : "nao_atende", detail: `CTR informado: ${pct(a.ctrPercent)}.` },
  );
  const convDetail =
    a.conversionPercent === null
      ? "Conversão não informada."
      : a.conversionFrom
        ? `${int(a.conversionFrom.purchases)} ${a.conversionFrom.purchases === 1 ? "compra" : "compras"} ÷ ${int(a.conversionFrom.carts)} no carrinho = ${pct(a.conversionPercent)}.`
        : `Conversão informada: ${pct(a.conversionPercent)}.`;
  const convOk =
    a.conversionPercent === null
      ? null
      : a.conversionFrom
        ? // Conta inteira (sem arredondamento de ponto flutuante): compras × 100 ≥ 10 × carrinho.
          a.conversionFrom.purchases * 100 >= T.conversionMinPercent * a.conversionFrom.carts
        : a.conversionPercent >= T.conversionMinPercent;
  out.push({
    id: "conversao",
    pdfItem: 4,
    label: `Conversão de pelo menos ${T.conversionMinPercent}% (quem comprou ÷ quem pôs no carrinho)`,
    status: convOk === null ? "nao_informado" : convOk ? "atende" : "nao_atende",
    detail: convDetail,
  });
  out.push(
    a.creators === null
      ? { id: "criadores", pdfItem: 4, label: `No máximo ${int(T.maxCreators)} criadores vendendo`, status: "nao_informado", detail: "Número de criadores não informado." }
      : {
          id: "criadores",
          pdfItem: 4,
          label: `No máximo ${int(T.maxCreators)} criadores vendendo`,
          status: a.creators <= T.maxCreators ? "atende" : "nao_atende",
          detail: `${int(a.creators)} criadores informados.`,
        },
  );
  out.push(storeCriterion(a.storeSales, a.hasReviews));
  return out;
}

/** “Menos de 50 vendas e nenhum review, não afilie.” — só as DUAS condições juntas reprovam. */
export function storeCriterion(storeSales: number | null, hasReviews: boolean | null): CriterionResult {
  const base = { id: "loja" as const, pdfItem: 5 as const, label: "Loja: não cai em “menos de 50 vendas e nenhum review”" };
  const salesTxt = storeSales === null ? "vendas da loja não informadas" : `${int(storeSales)} vendas`;
  const reviewTxt = hasReviews === null ? "avaliações não informadas" : hasReviews ? "com avaliações" : "sem avaliações";
  const detail = `${salesTxt[0].toUpperCase()}${salesTxt.slice(1)}, ${reviewTxt}.`;
  const lowSales = storeSales !== null && storeSales < PRODUCT_THRESHOLDS.storeMinSales;
  if (lowSales && hasReviews === false) return { ...base, status: "nao_atende", detail: `${detail} O método diz: não afilie.` };
  if (hasReviews === true || (storeSales !== null && !lowSales)) return { ...base, status: "atende", detail };
  return { ...base, status: "nao_informado", detail: `${detail} Informe as vendas e se a loja tem avaliações.` };
}

export const CONJUNTO_TEXT = "Nenhuma métrica decide sozinha: olhe o conjunto.";
