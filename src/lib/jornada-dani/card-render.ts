/**
 * Molde único do card (spec §7; protótipo `renderCard`, `tarefa`, `guia`, `resumoRegras`) — PURO.
 * Produz o MESMO HTML do protótipo (há teste comparando, card a card e estado a estado, com o
 * `renderCard` original executado em sandbox). A tela (`card-screen.tsx`) só injeta esse HTML e trata
 * os cliques pelos mesmos `data-act` do protótipo.
 *
 * Com `tools` (etapa 05, D188), os trechos que dependem das ferramentas do Anexo A (B03, B05, B06,
 * calculadora, B26, B29, B35, B37, B41) são desenhados com os valores da aluna (`ferramentas.ts`, cópia
 * do protótipo com teste); sem `tools`, o estado inicial do catálogo.
 *
 * Com `app: true` entram SÓ as adaptações do app real (D187/D188):
 * - controle “só no protótipo” (B18) fora + aviso; ações ainda indisponíveis desabilitadas (`prepareHtml`);
 * - aulas: link para a aula oficial (título idêntico) ou “Em breve”; suporte: link para o chat real;
 * - PostIQ sem link aprovado: botão desabilitado + aviso (spec §13).
 */
import { DANI_ICONS, type DaniIconName } from "../design/dani-icons.ts";
import { AVISOS, isTaskStep, lessonsTitle, lessonSub, MENTORADA_PENDING, POSTIQ_PENDING, prepareHtml, stepButtonLabel, finishLabel, TOOL_PENDING, type DaniCardModel, type DaniGuide, type DaniStep } from "./cards.ts";
import { arrobaHtml, calcHtml, conferirHtml, diagHtml, diarioHtml, goalOf, modelosBioHtml, MULT_SPLIT, multTailHtml, roteiroHtml, sabeHtml, type ContaGuides, type DaniTools, type ToolView } from "./ferramentas.ts";
import { naoAp } from "./motor.ts";
import type { DaniAnswers } from "./quiz.ts";

/** `ic()` do protótipo. */
export const ic = (n: DaniIconName, s = 22) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true">${DANI_ICONS[n]}</svg>`;
const esc = (t: string) => String(t || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] as string);

/** `NAOPODE` do protótipo (literal; há teste comparando). */
export const NAOPODE: readonly (readonly [string, string, string])[] = [
  ["🛒", "Promover produto sem avisar", "Ligue a divulgação de conteúdo comercial sempre que estiver vendendo ou indicando um produto."],
  ["🤖", "Usar IA realista sem identificar", "Vídeo com pessoa ou cena realista feita com IA precisa do aviso de conteúdo gerado por IA."],
  ["📋", "Postar conteúdo que não é seu", "Nada de repostar vídeo, música ou marca dos outros sem permissão."],
  ["🎭", "Engajamento falso ou golpe", "Não compre seguidores nem curtidas, não tente enganar o algoritmo e não prometa o que não existe."],
  ["💊", "Promessa de saúde ou emagrecimento perigoso", "Não prometa cura nem resultado no corpo, e não incentive método de risco para emagrecer."],
  ["🔞", "Corpo exposto ou conteúdo sexual", "Nada de nudez nem conteúdo sugestivo."],
  ["🚫", "Ódio, ofensa e assédio", "Não ofenda ninguém, nem comente o corpo dos outros."],
  ["🔒", "Expor dados de alguém", "Não mostre documento, telefone ou endereço, nem o seu."],
  ["📦", "Vender produto proibido", "Produtos regulados ou de alto risco não podem ser anunciados."],
];
const DIRETRIZES = "https://www.tiktok.com/community-guidelines?lang=pt-BR";

/** `guia()` do protótipo. */
export function guiaHtml(g: DaniGuide, img: (k: string) => string, safeAlt = false): string {
  // `safeAlt` (app): legenda com aspas não quebra o atributo `alt` (no protótipo quebra; visualmente igual).
  const quadro = (t: DaniGuide["t"][number]) =>
    t[0]
      ? `<div class="print" ${t[3] ? `style="max-width:${t[3]}px;margin:0 auto"` : ""}><img src="${img(t[0])}" alt="${safeAlt ? esc(t[1].replace(/<[^>]*>/g, "")) : t[1]}">${t[2] ? `<em class="anel" style="left:${t[2][0]}%;top:${t[2][1]}%;width:${t[2][2]}%;height:${t[2][3]}%"></em>` : ""}</div>`
      : `<div class="gs2"><b>Galeria</b><span class="hit">Escolha a nova foto</span></div>`;
  return `<div class="guide ${g.cel ? "cel" : ""}">${g.t.map((t, i) => `<figure><figcaption><i>${i + 1}.</i> ${t[1]}</figcaption>${quadro(t)}</figure>`).join("")}</div><p class="shot-note">Arraste para o lado para ver o próximo passo.</p>${g.link ? `<a class="lnk" href="${g.link[0]}" target="_blank" rel="noopener">${g.link[1]} ↗</a>` : ""}`;
}

/** `resumoRegras()` do protótipo. */
export function regrasHtml(open: boolean): string {
  return `<button class="mini" data-act="rules" aria-expanded="${open}">O que eu não posso fazer</button>${open ? `<div class="rules">${NAOPODE.map((r) => `<div class="tip"><span>${r[0]}</span><div><b>${r[1]}</b>${r[2]}</div></div>`).join("")}<p class="small muted">Resumo. Quem descumpre pode ter o vídeo removido ou a conta punida.</p></div>` : ""}<a class="lnk" href="${DIRETRIZES}" target="_blank" rel="noopener">Abrir as diretrizes do TikTok ↗</a>`;
}

/** Estado do card na tela (o que a aluna tocou). */
export interface CardMarks {
  /** Passos marcados (“Já fiz/Entendi/OK”), por índice. */
  task: Record<number, boolean>;
  /** Passo a passo (prints) ou formato aberto, por índice. */
  how: Record<number, boolean>;
  /** Checklist “Como saber que fiz certo”. */
  chk: boolean[];
}
export const EMPTY_MARKS: CardMarks = { task: {}, how: {}, chk: [] };

export interface CardContext {
  /** Fase do card (0–9) e nome da fase. */
  st: number;
  stageName: string;
  /** Posição do card na sua fase (0…) e quantos cards a fase tem. */
  pos: number;
  count: number;
  /** Rótulo do “Voltar” (“Mapa” ou o card de origem). */
  backLabel: string;
  /** TikTok Shop liberado (sem o aviso do B12). */
  shop: boolean;
  done: boolean;
  marks: CardMarks;
  /** “O que eu não posso fazer” aberto (estado único da tela, como no protótipo). */
  rules: boolean;
  /** Título do próximo card pendente (“Depois: …”). */
  nextTitle: string | null;
  img: (key: string) => string;
  /** Valores das ferramentas da aluna (etapa 05). Sem isto = estado inicial do catálogo. */
  tools?: ToolRender;
  /** Adaptações do app real (ver topo). Sem isto = HTML idêntico ao do protótipo. */
  app?: {
    lessonHref: (title: string) => string | null;
    /** Aulas complementares do card (D191): título do catálogo + link já com retorno ao card. */
    complements?: (cardId: string) => { title: string; href: string; minutes: number | null }[];
    supportHref: string;
    postiqUrl: string | null;
  };
}

export interface ToolRender {
  tools: DaniTools;
  view: ToolView;
  answers: DaniAnswers;
  k1: boolean;
  guides: ContaGuides;
}

export interface CardHtml {
  /** Tudo antes do bloco extra. */
  before: string;
  /** Bloco extra (vazio se o card não tem; V1–V3/PRES usam o player/composer reais entre `before` e `after`). */
  extra: string;
  after: string;
}

function app(html: string, ctx: CardContext): string {
  if (!ctx.app) return html;
  const r = prepareHtml(html, { postiqUrl: ctx.app.postiqUrl });
  return `${r.html}${r.mentorada ? `<p class="small muted" role="note">${MENTORADA_PENDING}</p>` : ""}${r.postiq ? `<p class="small muted" role="note">${POSTIQ_PENDING}</p>` : ""}${r.tool ? `<p class="small muted" role="note">${TOOL_PENDING}</p>` : ""}`;
}

/** `tarefa()` do protótipo. */
function tarefa(s: DaniStep, i: number, ctx: CardContext): string {
  const done = !!ctx.marks.task[i];
  const open = !!ctx.marks.how[i];
  return `<div class="item ${done ? "checked" : ""}"><div class="row"><span class="box">${done ? ic("check", 16) : i + 1}</span><div><b>${s.t}</b><div class="muted small">${s.d}</div></div></div>
    ${s.fiz ? app(s.h ?? "", ctx) : ""}${s.rules ? `<div>${regrasHtml(ctx.rules)}</div>` : ""}
    ${
      s.exp
        ? `<div class="yn"><button class="${open ? "on fix" : ""}" data-act="how" data-i="${i}" aria-expanded="${!!open}">${open ? "Fechar" : "Quero fazer esse formato"}</button></div>${open ? `<div style="margin-top:10px">${app(s.exp, ctx)}</div>` : ""}</div>`
        : `<div class="yn"><button class="${done ? "on" : ""}" data-act="task" data-i="${i}" aria-pressed="${!!done}">${stepButtonLabel(s, done)}</button>${s.g ? `<button class="${open ? "on fix" : ""}" data-act="how" data-i="${i}" aria-expanded="${!!open}">${open ? "Fechar" : "Quero o passo a passo"}</button>` : ""}</div>
    ${s.g && open ? `<div class="gwrap">${guiaHtml(s.g, ctx.img, !!ctx.app)}</div>` : ""}</div>`
    }`;
}

function lessonCard(card: DaniCardModel, l: [string, string], ctx: CardContext): string {
  const inner = (extra = "") =>
    `<span class="ic">${ic("play", 24)}</span><span class="t"><b>${l[0]}</b><span>${lessonSub(card.id, l[1])}</span>${extra}</span>`;
  if (!ctx.app) return `<button class="helpcard" data-act="lesson">${inner()}</button>`;
  const href = ctx.app.lessonHref(l[0]);
  return href
    ? `<a class="helpcard" href="${esc(href)}" data-act="lesson-link">${inner()}</a>`
    : `<button class="helpcard" data-act="lesson" disabled aria-disabled="true">${inner(`<span class="tag" style="display:block">Em breve</span>`)}</button>`;
}

/**
 * O card com os valores das ferramentas (o que o `blocks()` do protótipo produz com o `state.chk` dela):
 * intro do B26, passo “Escolha um modelo” do B06 e o bloco extra dos cards com ferramenta.
 */
export function withTools(card: DaniCardModel, t: ToolRender, img: (k: string) => string, safeAlt: boolean): DaniCardModel {
  const chk = t.tools.chk;
  switch (card.id) {
    case "B03":
      return { ...card, extra: conferirHtml(naoAp(t.answers), chk, t.view, t.guides, img, (g) => guiaHtml(g, img, safeAlt)) };
    case "B05":
      return { ...card, extra: arrobaHtml(t.answers, chk) };
    case "B06":
      return { ...card, steps: card.steps.map((s, i) => (i === 0 ? { ...s, h: modelosBioHtml(chk) } : s)) };
    case "B13":
    case "B15":
    case "B32":
    case "B33":
      return { ...card, extra: calcHtml(chk, true) };
    case "B26":
      return { ...card, intro: `Sua meta: ${goalOf(t.answers, t.k1, chk)}`, extra: roteiroHtml(t.answers, t.k1, chk, t.view) };
    case "B29":
      return { ...card, extra: diagHtml(t.view) };
    case "B35":
      return { ...card, extra: sabeHtml(chk) };
    case "B37":
      return { ...card, extra: diarioHtml(chk, t.view) };
    case "B41": {
      const head = card.extra ?? "";
      const i = head.indexOf(MULT_SPLIT);
      return i < 0 ? card : { ...card, extra: head.slice(0, i) + multTailHtml(t.answers, chk) };
    }
    default:
      return card;
  }
}

/** `renderCard()` do protótipo, partido em antes/extra/depois. */
export function renderCardHtml(model: DaniCardModel, ctx: CardContext): CardHtml {
  const card = ctx.tools ? withTools(model, ctx.tools, ctx.img, !!ctx.app) : model;
  const ck = ctx.marks.chk;
  const all = card.check.every((_, i) => ck[i]);
  const steps = card.steps
    .map((s, i) =>
      isTaskStep(s)
        ? tarefa(s, i, ctx)
        : `<div class="item side"><span class="box">${i + 1}</span><div class="tx"><b>${s.t}</b>${s.d ? `<div class="muted small">${s.d}</div>` : ""}${s.h ? app(s.h, ctx) : ""}${s.go ? `<button class="mini" data-act="open" data-id="${s.go[1]}">${s.go[0]} →</button>` : ""}</div></div>`,
    )
    .join("");
  const seq = Array.from({ length: ctx.count }, (_, i) => `<i class="${i <= ctx.pos ? "on" : ""}"></i>`).join("");
  const before = `
    <div class="bar-top"><button class="back" data-act="back">${ic("back", 20)} ${ctx.backLabel}</button><div class="seq" aria-label="Etapa ${ctx.pos + 1} de ${ctx.count}">${seq}</div></div>
    <div class="eyebrow">${ctx.stageName} · etapa ${ctx.pos + 1} de ${ctx.count}</div><h1 style="margin-top:4px">${esc(card.t)}</h1>
    <div class="muted small" style="display:flex;gap:6px;align-items:center;margin-top:6px">${ic("clock", 16)} ${card.goal || `Cerca de ${card.min} minutos`}</div>
    ${""}
    ${!ctx.shop && AVISOS[card.id] ? `<div class="block"><div class="lead">⚠️ ${AVISOS[card.id]}</div></div>` : ""}
    ${card.intro ? `<div class="block"><div class="lead">${esc(card.intro)}</div></div>` : ""}
    ${card.steps.length ? `<div class="block"><h3>${card.cab || "Faça este passo a passo"}</h3>${""}<div class="todo">${steps}</div></div>` : ""}
    `;
  const extra = card.extra !== undefined ? `<div class="block">${card.extraTitle ? `<h3>${card.extraTitle}</h3>` : ""}${app(card.extra, ctx)}</div>` : "";
  const comps = ctx.app?.complements?.(card.id) ?? [];
  const compHtml = comps
    .map(
      (c) =>
        `<a class="helpcard" href="${esc(c.href)}" data-act="lesson-link" data-complement="1"><span class="ic">${ic("play", 24)}</span><span class="t"><b>${esc(c.title)}</b><span>Aula complementar${c.minutes ? ` · ${c.minutes} min` : ""}</span></span></a>`,
    )
    .join("");
  const lessons =
    card.lessons.length || compHtml
      ? `<div class="block"><h3>${lessonsTitle(card.id)}</h3>${card.lessons.map((l) => lessonCard(card, l, ctx)).join("")}${compHtml}</div>`
      : "";
  const support = ctx.app
    ? `<a class="helpcard" href="${esc(ctx.app.supportHref)}" data-act="support-link"><span class="ic">${ic("spark", 24)}</span><span class="t"><b>Falar com o suporte</b><span>Tire sua dúvida no chat do app</span></span></a>`
    : `<button class="helpcard" data-act="support"><span class="ic">${ic("spark", 24)}</span><span class="t"><b>Falar com o suporte</b><span>Tire sua dúvida no chat do app</span></span></button>`;
  const after = `
    ${lessons}
    <div class="block"><h3>Precisa de ajuda?</h3>${support}</div>
    <div class="block"><h3>Como saber que fiz certo</h3><div class="check">${card.check.map((l, i) => `<button class="chk ${ck[i] ? "on" : ""}" data-act="chk" data-i="${i}" role="checkbox" aria-checked="${!!ck[i]}"><span class="box">${ic("check", 16)}</span><span>${l}</span></button>`).join("")}</div></div>
    <div class="dock two"><button class="btn ghost" data-act="later">Fazer depois</button><button class="btn" data-act="finish" ${all || ctx.done ? "" : "disabled"}>${finishLabel(ctx.done, all)}</button></div>${ctx.nextTitle ? `<p class="nextup" style="margin-top:34px">Depois: ${esc(ctx.nextTitle)}</p>` : ""}`;
  return { before, extra, after };
}

/** O card inteiro numa string (o que o protótipo põe em `#view`). */
export const cardHtmlString = (h: CardHtml) => h.before + h.extra + h.after;
