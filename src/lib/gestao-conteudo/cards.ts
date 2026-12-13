/**
 * Gestão real (D193): associações de um CARD da jornada da Dani — aulas complementares e prints reaproveitados.
 * PURO (imports relativos `.ts`).
 *
 * O que NÃO se edita aqui: texto, passos, checklist, aulas da Dani, quiz, motor, fórmulas. Só:
 * - aulas COMPLEMENTARES (aparecem depois das aulas da Dani, rotuladas “Aula complementar”), sempre aulas do catálogo
 *   oficial efetivo; publicar a lista de um card SUBSTITUI as complementares desse card;
 * - prints REAPROVEITADOS: um print oficial da Dani que já existe (`DANI_PRINT_KEYS`) num passo que exista no card
 *   (título exato) e que não tenha imagem — mesma regra dos acréscimos da D191 (`CARD_PRINT_ADDITIONS`).
 */
import { DANI_PRINT_KEYS } from "../jornada-dani/print-files.ts";

export const CARD_LINK_MAX_LESSONS = 6;
export const CARD_LINK_MAX_PRINTS = 6;

export interface CardPrintLink {
  /** Título EXATO do passo do card. */
  passo: string;
  /** Chave do print oficial da Dani (`public/jornada-dani/{arquivo}.jpg`). */
  arquivo: string;
  /** Texto alternativo (o que o print mostra). */
  descricao: string;
}

export interface CardLinkData {
  aulas: string[];
  prints: CardPrintLink[];
}

export interface CardContext {
  /** IDs dos 39 cards (motor). */
  cardIds: readonly string[];
  /** Passos do card em TODAS as versões: título → alguma versão já tem imagem nesse passo? */
  cardSteps: (cardId: string) => { title: string; hasPrint: boolean }[] | null;
  /** Aula existe no catálogo oficial efetivo? */
  lessonExists: (lessonId: string) => boolean;
}

/** ID do item na Gestão = ID do card em minúsculas (ex.: `b22`). */
export const cardIdFromItem = (id: string) => id.toUpperCase();
export const itemIdFromCard = (cardId: string) => cardId.toLowerCase();

const PRINTS = new Set<string>(DANI_PRINT_KEYS);
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

export function parseCardLink(raw: unknown, id: string, ctx: CardContext): { link: CardLinkData | null; errors: string[]; warnings: string[] } {
  const errors: string[] = [];
  const warnings: string[] = [];
  const card = cardIdFromItem(id);
  if (!ctx.cardIds.includes(card)) return { link: null, errors: [`Card ${card} não existe na jornada da Dani (use o ID do card em minúsculas, ex.: b22).`], warnings };
  if (!isObj(raw)) return { link: null, errors: ["Conteúdo inválido."], warnings };
  const aulas = Array.isArray(raw.aulas) ? raw.aulas : [];
  const prints = Array.isArray(raw.prints) ? raw.prints : [];
  if (raw.aulas !== undefined && !Array.isArray(raw.aulas)) errors.push("Aulas: lista de IDs de aula.");
  if (raw.prints !== undefined && !Array.isArray(raw.prints)) errors.push("Prints: lista.");
  if (aulas.length > CARD_LINK_MAX_LESSONS) errors.push(`Aulas: no máximo ${CARD_LINK_MAX_LESSONS}.`);
  if (prints.length > CARD_LINK_MAX_PRINTS) errors.push(`Prints: no máximo ${CARD_LINK_MAX_PRINTS}.`);
  const seen = new Set<string>();
  for (const a of aulas) {
    if (typeof a !== "string" || !/^l-[a-z0-9-]{1,90}$/.test(a)) errors.push(`Aula “${String(a)}”: ID inválido (formato l-nome-da-aula).`);
    else if (seen.has(a)) errors.push(`Aula ${a} repetida.`);
    else if (!ctx.lessonExists(a)) errors.push(`Aula ${a} não existe no catálogo oficial publicado.`);
    if (typeof a === "string") seen.add(a);
  }
  const steps = ctx.cardSteps(card) ?? [];
  const okPrints: CardPrintLink[] = [];
  prints.forEach((p, i) => {
    const n = i + 1;
    if (!isObj(p)) return void errors.push(`Print ${n}: formato inválido.`);
    const passo = typeof p.passo === "string" ? p.passo.trim() : "";
    const arquivo = typeof p.arquivo === "string" ? p.arquivo.trim().replace(/\.jpg$/i, "") : "";
    const descricao = typeof p.descricao === "string" ? p.descricao.trim() : "";
    const step = steps.find((s) => s.title === passo);
    if (!step) errors.push(`Print ${n}: o card ${card} não tem um passo com o título exato “${passo}”.`);
    else if (step.hasPrint) warnings.push(`Print ${n}: o passo “${passo}” já tem imagem em alguma versão do card; nessa versão o print não é acrescentado.`);
    if (!PRINTS.has(arquivo)) errors.push(`Print ${n}: “${arquivo}” não é um print oficial da Dani (use a chave do arquivo, ex.: v9).`);
    if (descricao.length < 3 || descricao.length > 120) errors.push(`Print ${n}: descrição do que a imagem mostra (3 a 120 caracteres).`);
    okPrints.push({ passo, arquivo, descricao });
  });
  if (!aulas.length && !prints.length) warnings.push("Sem aulas complementares nem prints: publicar tira as complementares atuais deste card.");
  return errors.length ? { link: null, errors, warnings } : { link: { aulas: aulas as string[], prints: okPrints }, errors, warnings };
}

/** Sobreposição efetiva dos cards (publicado no banco). `hidden` = card importado e despublicado (sem complementares). */
export interface CardOverlay {
  links: Record<string, CardLinkData>;
  hidden: ReadonlySet<string>;
}
export const EMPTY_CARD_OVERLAY: CardOverlay = { links: {}, hidden: new Set() };

export function cardOverlayFrom(overlay: { items: { id: string; data: unknown }[]; hidden: string[] } | null): CardOverlay {
  if (!overlay) return EMPTY_CARD_OVERLAY;
  const links: Record<string, CardLinkData> = {};
  for (const it of overlay.items) {
    const d = it.data as Partial<CardLinkData> | null;
    if (!d) continue;
    links[cardIdFromItem(it.id)] = {
      aulas: Array.isArray(d.aulas) ? d.aulas.filter((x): x is string => typeof x === "string") : [],
      prints: Array.isArray(d.prints) ? d.prints.filter((p): p is CardPrintLink => isObj(p) && typeof p.passo === "string" && typeof p.arquivo === "string" && PRINTS.has(p.arquivo) && typeof p.descricao === "string") : [],
    };
  }
  return { links, hidden: new Set(overlay.hidden.map(cardIdFromItem)) };
}

const escAttr = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** HTML do print acrescentado (mesmo molde do acréscimo da D191, sem anel: o print aparece inteiro). */
export const printHtml = (p: CardPrintLink) => `<div class="print" style="margin-top:8px"><img src="/jornada-dani/${escAttr(p.arquivo)}.jpg" alt="${escAttr(p.descricao)}"></div>`;
