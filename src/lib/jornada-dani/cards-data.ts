import "server-only";
import raw from "@/content/dani-cards.json";
import { CARD_LESSON_COMPLEMENTS, CARD_LESSON_IDS, CARD_LESSON_SEMANTIC, CARD_LESSON_SPELLING, CARD_PRINT_ADDITIONS } from "@/config/jornada-dani";
import { officialCatalogFile } from "@/lib/catalog";
import type { CatalogFile } from "@/types/catalog";
import { EMPTY_CARD_OVERLAY, printHtml, type CardOverlay } from "@/lib/gestao-conteudo/cards";
import { CARD_IDS } from "./motor";
import { resolveCard, variantKey, type DaniCardModel, type DaniCardsFile, type DaniGuideFrame } from "./cards";
import type { DaniAnswers } from "./quiz";

/**
 * Cards da Dani já resolvidos para UMA aluna (etapa 04, D187). Só no servidor: o catálogo inteiro
 * (todas as versões) nunca vai ao navegador; a aluna recebe só a versão das respostas dela.
 */
const FILE = raw as unknown as DaniCardsFile;

export type DaniCardSet = Record<string, DaniCardModel>;

const plain = (v: unknown) => (typeof v === "string" ? v.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim() : "");
const stepHasPrint = (st: DaniCardModel["steps"][number]) => Boolean(st.g) || /<img/.test(`${st.h ?? ""}${st.exp ?? ""}`);

/**
 * Prints da Dani reaproveitados em passos sem imagem: os da D191 (`CARD_PRINT_ADDITIONS`) e os PUBLICADOS na Gestão
 * (D193, `overlay`). Só acrescenta: o passo precisa existir com o título exato e não ter nenhum print; textos do card
 * nunca mudam.
 */
export function withPrintAdditions(card: DaniCardModel, overlay: CardOverlay = EMPTY_CARD_OVERLAY): DaniCardModel {
  const adds = CARD_PRINT_ADDITIONS.filter((x) => x.card === card.id);
  const extra = overlay.links[card.id]?.prints ?? [];
  if (!adds.length && !extra.length) return card;
  const steps = card.steps.map((st) => {
    if (stepHasPrint(st)) return st;
    const add = adds.find((x) => x.step === st.t);
    if (add) return "guide" in add ? { ...st, g: { t: add.guide.map((f) => [...f] as DaniGuideFrame), cel: true as const } } : { ...st, h: `${st.h ?? ""}${add.html}` };
    const mine = extra.filter((p) => p.passo === plain(st.t));
    return mine.length ? { ...st, h: `${st.h ?? ""}${mine.map(printHtml).join("")}` } : st;
  });
  return { ...card, steps };
}

/** Os 39 cards na versão da aluna. Card sem versão possível fica de fora (a tela não o abre). */
export function cardsFor(a: DaniAnswers, k1: boolean, overlay: CardOverlay = EMPTY_CARD_OVERLAY): DaniCardSet {
  const out: DaniCardSet = {};
  for (const id of CARD_IDS) {
    const r = resolveCard(FILE, id, a, k1);
    if (r) out[id] = withPrintAdditions(r.card, overlay);
  }
  return out;
}

/**
 * Só os cards que mudam quando o “Cheguei a 1.000” troca (para a tela trocar sem recarregar): a versão
 * de cada um com o valor OPOSTO a `k1` (o checklist do B07 liga e desliga, A.9).
 */
export function cardsOtherK1(a: DaniAnswers, k1: boolean, overlay: CardOverlay = EMPTY_CARD_OVERLAY): DaniCardSet {
  const out: DaniCardSet = {};
  for (const id of CARD_IDS) {
    const axes = FILE.axes[id] ?? [];
    if (variantKey(axes, a, false) === variantKey(axes, a, true)) continue;
    const r = resolveCard(FILE, id, a, !k1);
    if (r) out[id] = withPrintAdditions(r.card, overlay);
  }
  return out;
}

/** Passos do card em TODAS as versões (título sem HTML; alguma versão já tem imagem?). Validação da Gestão (D193). */
export function cardStepsIndex(cardId: string): { title: string; hasPrint: boolean }[] | null {
  const vs = (FILE.variants as Record<string, Record<string, { steps?: DaniCardModel["steps"] }>>)[cardId];
  if (!vs) return null;
  const map = new Map<string, boolean>();
  for (const v of Object.values(vs)) for (const st of v.steps ?? []) map.set(plain(st.t), (map.get(plain(st.t)) ?? false) || stepHasPrint(st));
  return [...map].map(([title, hasPrint]) => ({ title, hasPrint }));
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

/**
 * Título da aula → ID da aula oficial, só para as que existem no catálogo oficial EFETIVO (base + publicado na Gestão,
 * D193): aula despublicada não vira link quebrado.
 */
export function lessonLinks(catalog: CatalogFile = officialCatalogFile): Record<string, string> {
  const byId = new Map(catalog.lessons.map((l) => [l.id, l]));
  const out: Record<string, string> = {};
  for (const [title, id] of Object.entries(CARD_LESSON_IDS)) {
    const l = byId.get(id);
    if (l && l.title.toLocaleLowerCase("pt-BR").trim() === title.toLocaleLowerCase("pt-BR").trim()) out[title] = l.id;
  }
  // Diferença só de grafia/pontuação (D190): vale apenas se o título do catálogo for EXATAMENTE o declarado.
  for (const [title, m] of Object.entries(CARD_LESSON_SPELLING)) {
    const l = byId.get(m.id);
    if (l && l.title === m.catalogTitle) out[title] = l.id;
  }
  // Mesma aula com outro título (D191): vale apenas se o título do catálogo for EXATAMENTE o declarado.
  for (const [title, m] of Object.entries(CARD_LESSON_SEMANTIC)) {
    const l = byId.get(m.id);
    if (l && l.title === m.catalogTitle) out[title] = l.id;
  }
  return out;
}

/**
 * Aulas complementares por card: as do código (D191) ou, se a equipe publicou a lista do card na Gestão (D193), a
 * lista publicada (substitui; card importado e despublicado = nenhuma). Só aulas do catálogo oficial efetivo.
 */
export function lessonComplements(catalog: CatalogFile = officialCatalogFile, overlay: CardOverlay = EMPTY_CARD_OVERLAY): Record<string, { id: string; title: string; minutes: number | null }[]> {
  const byId = new Map(catalog.lessons.map((l) => [l.id, l]));
  const out: Record<string, { id: string; title: string; minutes: number | null }[]> = {};
  const cards = new Set([...Object.keys(CARD_LESSON_COMPLEMENTS), ...Object.keys(overlay.links)]);
  for (const card of cards) {
    const ids = overlay.links[card] ? overlay.links[card].aulas : overlay.hidden.has(card) ? [] : (CARD_LESSON_COMPLEMENTS[card] ?? []).map((x) => x.id);
    const ok = ids.flatMap((id) => {
      const l = byId.get(id);
      return l ? [{ id: l.id, title: l.title, minutes: l.durationMinutes ?? null }] : [];
    });
    if (ok.length) out[card] = ok;
  }
  return out;
}

/** Arquivos de print (chaves de `public/jornada-dani/`) que um passo EXIBE: quadros do passo a passo + imagens no texto. */
export function stepPrintFiles(st: DaniCardModel["steps"][number]): string[] {
  const frames = st.g ? st.g.t.map((f) => f[0]).filter((k): k is string => typeof k === "string") : [];
  const inline = [...`${st.h ?? ""}`.matchAll(/\/jornada-dani\/([\w-]+)\.jpg/g)].map((m) => m[1]);
  return [...frames, ...inline];
}

/**
 * Resumo SOMENTE LEITURA de cada card para o inspetor da Gestão (D192/D195): primeira variação do arquivo gerado do
 * protótipo, COM os prints efetivamente exibidos (quadros + imagens no texto + acréscimos D191 + associações
 * publicadas na Gestão). Não altera nem reinterpreta o conteúdo.
 */
export function cardVariantsForInspector(overlay: CardOverlay = EMPTY_CARD_OVERLAY): Record<string, { variants: number; steps: { title: string; desc: string; prints: string[] }[]; extraPrints: string[]; check: string[]; lessons: string[] }> {
  const out: Record<string, { variants: number; steps: { title: string; desc: string; prints: string[] }[]; extraPrints: string[]; check: string[]; lessons: string[] }> = {};
  for (const id of CARD_IDS) {
    const vs = (FILE.variants as Record<string, Record<string, DaniCardModel>>)[id];
    if (!vs) continue;
    const first = Object.values(vs)[0];
    if (!first) continue;
    const card = withPrintAdditions(first, overlay);
    out[id] = {
      variants: Object.keys(vs).length,
      steps: card.steps.map((s) => ({ title: plain(s.t), desc: plain(s.d).slice(0, 240), prints: stepPrintFiles(s) })),
      extraPrints: [...`${card.extra ?? ""}`.matchAll(/\/jornada-dani\/([\w-]+)\.jpg/g)].map((m) => m[1]).filter((k) => k !== "dani"),
      check: (card.check ?? []).map(plain).filter(Boolean),
      lessons: (card.lessons ?? []).map((l) => (Array.isArray(l) ? plain(l[0]) : plain(l))).filter(Boolean),
    };
  }
  return out;
}
