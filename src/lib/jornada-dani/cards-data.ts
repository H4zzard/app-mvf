import "server-only";
import raw from "@/content/dani-cards.json";
import { CARD_LESSON_IDS, CARD_LESSON_SPELLING } from "@/config/jornada-dani";
import { officialCatalog } from "@/lib/catalog";
import { CARD_IDS } from "./motor";
import { resolveCard, variantKey, type DaniCardModel, type DaniCardsFile } from "./cards";
import type { DaniAnswers } from "./quiz";

/**
 * Cards da Dani já resolvidos para UMA aluna (etapa 04, D187). Só no servidor: o catálogo inteiro
 * (todas as versões) nunca vai ao navegador; a aluna recebe só a versão das respostas dela.
 */
const FILE = raw as unknown as DaniCardsFile;

export type DaniCardSet = Record<string, DaniCardModel>;

/** Os 39 cards na versão da aluna. Card sem versão possível fica de fora (a tela não o abre). */
export function cardsFor(a: DaniAnswers, k1: boolean): DaniCardSet {
  const out: DaniCardSet = {};
  for (const id of CARD_IDS) {
    const r = resolveCard(FILE, id, a, k1);
    if (r) out[id] = r.card;
  }
  return out;
}

/**
 * Só os cards que mudam quando o “Cheguei a 1.000” troca (para a tela trocar sem recarregar): a versão
 * de cada um com o valor OPOSTO a `k1` (o checklist do B07 liga e desliga, A.9).
 */
export function cardsOtherK1(a: DaniAnswers, k1: boolean): DaniCardSet {
  const out: DaniCardSet = {};
  for (const id of CARD_IDS) {
    const axes = FILE.axes[id] ?? [];
    if (variantKey(axes, a, false) === variantKey(axes, a, true)) continue;
    const r = resolveCard(FILE, id, a, !k1);
    if (r) out[id] = r.card;
  }
  return out;
}

/**
 * Passos e itens de checklist do card NA VERSÃO DA ALUNA (validação das ferramentas no servidor).
 * Card que o protótipo não gera para ela = versão da tela de revisão (o que um botão-link abre).
 */
export function cardLimits(card: string, a: DaniAnswers, k1: boolean): { steps: number; check: number } | null {
  if (!(CARD_IDS as readonly string[]).includes(card)) return null;
  const r = resolveCard(FILE, card, a, k1);
  return r ? { steps: r.card.steps.length, check: r.card.check.length } : null;
}

/** Guias do B03 (gerados do protótipo). */
export const contaGuides = () => FILE.guides;

/** Eixos de variação do card (prévia local). */
export const cardAxes = (id: string) => FILE.axes[id] ?? [];

/** Título da aula → ID da aula oficial, só para as que existem no catálogo oficial (e estão disponíveis). */
export function lessonLinks(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [title, id] of Object.entries(CARD_LESSON_IDS)) {
    const l = officialCatalog.getLesson(id);
    if (l && l.title.toLocaleLowerCase("pt-BR").trim() === title.toLocaleLowerCase("pt-BR").trim()) out[title] = l.id;
  }
  // Diferença só de grafia/pontuação (D190): vale apenas se o título do catálogo for EXATAMENTE o declarado.
  for (const [title, m] of Object.entries(CARD_LESSON_SPELLING)) {
    const l = officialCatalog.getLesson(m.id);
    if (l && l.title === m.catalogTitle) out[title] = l.id;
  }
  return out;
}
