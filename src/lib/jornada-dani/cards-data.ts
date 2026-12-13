import "server-only";
import raw from "@/content/dani-cards.json";
import { CARD_LESSON_COMPLEMENTS, CARD_LESSON_IDS, CARD_LESSON_SEMANTIC, CARD_LESSON_SPELLING, CARD_PRINT_ADDITIONS } from "@/config/jornada-dani";
import { officialCatalog } from "@/lib/catalog";
import { CARD_IDS } from "./motor";
import { resolveCard, variantKey, type DaniCardModel, type DaniCardsFile, type DaniGuideFrame } from "./cards";
import type { DaniAnswers } from "./quiz";

/**
 * Cards da Dani já resolvidos para UMA aluna (etapa 04, D187). Só no servidor: o catálogo inteiro
 * (todas as versões) nunca vai ao navegador; a aluna recebe só a versão das respostas dela.
 */
const FILE = raw as unknown as DaniCardsFile;

export type DaniCardSet = Record<string, DaniCardModel>;

/**
 * Prints da Dani reaproveitados em passos sem imagem (D191, `CARD_PRINT_ADDITIONS`). Só acrescenta: o passo
 * precisa existir com o título exato e não ter nenhum print; textos do card nunca mudam.
 */
export function withPrintAdditions(card: DaniCardModel): DaniCardModel {
  const adds = CARD_PRINT_ADDITIONS.filter((x) => x.card === card.id);
  if (!adds.length) return card;
  const steps = card.steps.map((st) => {
    const add = adds.find((x) => x.step === st.t);
    if (!add || st.g || /<img/.test(`${st.h ?? ""}${st.exp ?? ""}`)) return st;
    return "guide" in add ? { ...st, g: { t: add.guide.map((f) => [...f] as DaniGuideFrame), cel: true as const } } : { ...st, h: `${st.h ?? ""}${add.html}` };
  });
  return { ...card, steps };
}

/** Os 39 cards na versão da aluna. Card sem versão possível fica de fora (a tela não o abre). */
export function cardsFor(a: DaniAnswers, k1: boolean): DaniCardSet {
  const out: DaniCardSet = {};
  for (const id of CARD_IDS) {
    const r = resolveCard(FILE, id, a, k1);
    if (r) out[id] = withPrintAdditions(r.card);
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
    if (r) out[id] = withPrintAdditions(r.card);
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
  // Mesma aula com outro título (D191): vale apenas se o título do catálogo for EXATAMENTE o declarado.
  for (const [title, m] of Object.entries(CARD_LESSON_SEMANTIC)) {
    const l = officialCatalog.getLesson(m.id);
    if (l && l.title === m.catalogTitle) out[title] = l.id;
  }
  return out;
}

/** Aulas complementares por card (D191): só as que existem no catálogo oficial, com o título do catálogo. */
export function lessonComplements(): Record<string, { id: string; title: string; minutes: number | null }[]> {
  const out: Record<string, { id: string; title: string; minutes: number | null }[]> = {};
  for (const [card, list] of Object.entries(CARD_LESSON_COMPLEMENTS)) {
    const ok = list.flatMap(({ id }) => {
      const l = officialCatalog.getLesson(id);
      return l ? [{ id: l.id, title: l.title, minutes: l.durationMinutes ?? null }] : [];
    });
    if (ok.length) out[card] = ok;
  }
  return out;
}

/**
 * Resumo SOMENTE LEITURA de cada card para o inspetor da Gestão (D192): primeira variação do arquivo gerado do
 * protótipo (passos, checklist, aulas e quantos prints). Não altera nem reinterpreta o conteúdo.
 */
export function cardVariantsForInspector(): Record<string, { variants: number; steps: { title: string; desc: string; prints: number }[]; check: string[]; lessons: string[] }> {
  const out: Record<string, { variants: number; steps: { title: string; desc: string; prints: number }[]; check: string[]; lessons: string[] }> = {};
  const txt = (v: unknown) => (typeof v === "string" ? v.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim() : "");
  for (const id of CARD_IDS) {
    const vs = (FILE.variants as Record<string, Record<string, unknown>>)[id];
    if (!vs) continue;
    const first = Object.values(vs)[0] as { steps?: { t?: unknown; d?: unknown; g?: { t?: unknown[] } }[]; check?: unknown[]; lessons?: unknown[] } | undefined;
    out[id] = {
      variants: Object.keys(vs).length,
      steps: (first?.steps ?? []).map((s) => ({ title: txt(s.t), desc: txt(s.d).slice(0, 240), prints: Array.isArray(s.g?.t) ? s.g.t.length : 0 })),
      check: (first?.check ?? []).map(txt).filter(Boolean),
      lessons: (first?.lessons ?? []).map((l) => (Array.isArray(l) ? txt(l[0]) : txt(l))).filter(Boolean),
    };
  }
  return out;
}
