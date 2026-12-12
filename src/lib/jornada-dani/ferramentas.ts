/**
 * Ferramentas interativas dos cards (etapa 05, D188 — Anexo A.2–A.11) — PURO (sem React, rede, relógio).
 * Imports relativos `.ts` (usado pelo servidor, pela tela e pelos testes).
 *
 * De onde vem: cópia LITERAL do JavaScript do `prototipo-plano-mvf.html` (`conferir`, `perfil`,
 * `modelosBio`, `calc`/`paintCalc`, `diario`, extras do B05, B26, B29, B35 e B41 e o `click` que os
 * altera). Os testes executam o protótipo ORIGINAL em sandbox com os mesmos estados e comparam o HTML
 * e as constantes (`BIOS`, `MULT`, `ROTEIRO`, `ACOES`, `PERGUNTAS`) byte a byte.
 *
 * Estado: `tools.chk` usa as MESMAS chaves do `state.chk` do protótipo (só as que o Anexo A.1 manda
 * guardar, cada uma com validação) e `tools.task` as do `state.task` (`{card}{passo}`). O que é só da
 * tela (passo a passo aberto, dia escolhido no diário, diagnóstico aberto, lista de metas aberta) fica
 * em `ToolView`, como no protótipo, e nunca vai ao banco.
 *
 * Regras que mexem no plano (A.2, A.7, A.9) ficam aqui e rodam no SERVIDOR (conta real) e na memória da
 * prévia com o mesmo código. O navegador manda só a intenção (`ToolAction`), sempre com valor explícito
 * (nunca “inverter”), e os campos de texto com o valor anterior conhecido (nada antigo sobrescreve o novo).
 */
import { DANI_ICONS, type DaniIconName } from "../design/dani-icons.ts";
import type { DaniGuide } from "./cards.ts";
import { caminho, type DaniAnswers } from "./quiz.ts";
import { CARD_IDS, GOAL1K, goalOptions, WELCOME_CARD_IDS } from "./motor.ts";

const ic = (n: DaniIconName, s = 22) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true">${DANI_ICONS[n]}</svg>`;
const esc = (t: unknown) => String(t || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] as string);

/* ---------------- constantes do protótipo (literais; há teste) ---------------- */

export const BIOS: readonly string[] = [
  "Mostro os produtos que eu testo e indico só os que eu AMO✨ Veja minha vitrine👇",
  "Mostro os produtos que eu uso e que valem a pena (e os que não) Veja meus favoritos 👇",
  "Testo e indico só o que funciona de verdade.",
  "Só indico o que eu realmente gosto na minha vitrine 👇",
  "Amiga que vai te ajudar a encontrar produtos no precinho aqui 👇🩷",
  "comprinhas que valem a pena 🩷✨",
  "testando coisas do dia a dia que valem muito a pena! ✨Mas eu só indico o que eu AMO MUITO 🩷",
  "Coisinhas que eu uso e indico pras amigas 🩷✨",
  "descobrindo produtos bons e indicando o que funciona aqui 💛",
  "Sua amiga que te indica os melhores produtinhos 💛✨",
];

const PRIMEIRA_VENDA = "Tenho 1.000 seguidores e quero fazer minha primeira venda";

export const ROTEIRO: Readonly<Record<string, readonly (readonly [string, readonly (readonly [string, string])[]])[]>> = {
  [GOAL1K]: [
    ["Escolha o produto campeão e comece a postar pelo Linkshare", [["B13", "Escolher o produto campeão"], ["B39", "Vender pelo Linkshare"]]],
    ["Entrar em lives de crescimento e vídeos todos os dias", [["B37", "Meu diário rumo aos 1.000"]]],
    ["Completar os 20 vídeos do produto e ler os números", [["B36", "Revisão de métricas da semana"]]],
    ["Repetir o que funcionou e ativar o TikTok Shop ao chegar nos 1.000", [["B29", "Descubra onde está o erro"], ["B09", "Cadastro de afiliada"]]],
  ],
  [PRIMEIRA_VENDA]: [
    ["Perfil e produto", [["B13", "Escolher o produto campeão"], ["B11", "Montar a vitrine"]]],
    ["20 vídeos em andamento", [["B19", "Formato do vídeo"], ["B12", "Colocar o link no vídeo"]]],
    ["Completar 20 e ler os números", [["B36", "Revisão de métricas da semana"]]],
    ["Repetir o que funcionou ou ver o que precisa mudar", [["B29", "Descubra onde está o erro"]]],
  ],
  "Vendi pouco e quero achar meu produto campeão": [
    ["Auditar a vitrine", [["B32", "Auditoria da sua vitrine"]]],
    ["Mais vídeos dos produtos que passaram", [["B19", "Formato do vídeo"], ["B12", "Colocar o link no vídeo"]]],
    ["Auditar o produto", [["B33", "Auditoria do seu produto"]]],
    ["Ler os números e decidir o que fica", [["B36", "Revisão de métricas da semana"], ["B29", "Descubra onde está o erro"]]],
  ],
  "Quero escalar mais ainda minhas vendas": [
    ["Ler os números dos produtos atuais", [["B36", "Revisão de métricas da semana"]]],
    ["Mais vídeos do que vende", [["B23", "Sua rotina 30-30-30"]]],
    ["Repost e comentários", [["B24", "Responda comentários que vendem"]]],
    ["Testar um segundo produto para achar o produto campeão", [["B13", "Escolher o produto campeão"]]],
  ],
};

/** [vídeos por dia, vídeos por semana, texto, total] (spec §12.2; o protótipo só exibe as 2 primeiras colunas). */
export const MULT: readonly (readonly [number, number, string, number])[] = [
  [1, 7, "3 ganchos x 2 desenvolvimentos + 1 livre", 7],
  [2, 14, "4 x 3 + 1 livre + 1 B-roll", 14],
  [3, 21, "5 x 4 + 1 B-roll", 21],
  [5, 35, "8 x 4 + 2 livres + 1 B-roll", 35],
  [10, 70, "4 blocos completos", 88],
  [20, 140, "7 blocos completos", 154],
  [30, 210, "10 blocos completos", 220],
  [40, 280, "13 blocos completos", 286],
];

export const ACOES: readonly string[] = ["Fiz o aquecimento de conta", "Entrei em uma live de crescimento", "Postei um b-roll da trend"];

/** B03 parte 1: [pergunta, texto do “Não” (o protótipo não exibe), guia]. */
export const PERGUNTAS: readonly (readonly [string, string, string])[] = [
  ["A sua conta é pessoal?", "Mude para pessoal. Conta comercial não serve.", "Conta pessoal"],
  ["O público dessa conta é o mesmo que vai comprar de você?", "Crie uma conta nova: e-mail novo só para o negócio, conta pessoal e verificação em duas etapas.", "Criar conta"],
  ["A sua conta está pública?", "Deixe a conta pública, para as pessoas verem seus vídeos.", "Conta privada: desligar"],
  ["A verificação em duas etapas está ligada?", "Ative agora. É ali que o seu dinheiro vai ficar.", "Verificação"],
];

/** B03 parte 2: [chave, rótulo, descrição (quer aparecer), descrição (não quer aparecer), card do passo a passo]. */
const ITENS: readonly (readonly [YnKey, string, string, string, string])[] = [
  ["foto", "Foto", "Rosto nítido, boa luz, receptiva", "Parece uma pessoa real", "B04"],
  ["nome", "Nome", "Seu nome ou o da personagem", "Seu nome ou o da personagem", "B05"],
  ["arroba", "@", "Simples e neutro, sem produto nem nicho", "Simples e neutro, sem produto nem nicho", "B05"],
  ["bio", "Bio", "Curta, sem nome de produto e sem promessa", "Curta, sem nome de produto e sem promessa", "B06"],
];

/** B29: [situação, problema, o que fazer, botão]. */
const DIAG: readonly (readonly [string, string, string, string])[] = [
  ["Saem logo no começo", "Gancho. O tempo médio de visualização e o “Assistiu ao vídeo completo” estão baixos.", "Faça um gancho novo, com ação nos primeiros segundos.", ""],
  ["Muita visualização e poucos cliques no produto", "O conteúdo não gerou desejo.", "Mostre a dor ou o desejo e deixe a chamada para ação mais clara.", ""],
  [
    "Muitos cliques e poucas vendas",
    "O vídeo chama atenção, mas o produto não fecha a venda.",
    "Teste os links nesta ordem: o mais barato, o anunciado, o da loja mais forte (mais entregas, vendas e reviews). Depois, troque o produto.",
    '<button class="mini" data-act="criar" data-id="B33">Abrir a auditoria do produto</button>',
  ],
  ["Poucos cliques, mas quem clica compra", "Quem chega compra, mas poucos chegam.", "Melhore o gancho e o vídeo.", ""],
  ["Mais de 20 vídeos feitos do jeito certo e nenhum sinal de venda", "O produto não está vendendo.", "Troque o produto.", '<button class="mini" data-act="criar" data-id="B13">Escolher outro produto</button>'],
];

/** B35: [o que ela sabe, card do passo a passo]. O protótipo tira o B16 só para `isIA()` (sempre falso). */
const SABE: readonly (readonly [string, string])[] = [
  ["Mexer no painel de creator", "B31"],
  ["Montar a vitrine", "B11"],
  ["Colocar o link do produto no vídeo", "B12"],
  ["Pedir amostra reembolsável ou gratuita", "B16"],
  ["Ver as métricas", "B36"],
  ["Sacar o dinheiro", "B31"],
];

/* ---------------- estado ---------------- */

export type YnKey = "foto" | "nome" | "arroba" | "bio";
export const TEXT_KEYS = ["sob", "biotxt", "ctr", "cv", "cr", "seg"] as const;
export type TextKey = (typeof TEXT_KEYS)[number];
/** Tamanho máximo de cada campo de texto (proteção do banco; nenhum corte de conteúdo da Dani). */
export const TEXT_MAX: Record<TextKey, number> = { sob: 60, biotxt: 500, ctr: 20, cv: 20, cr: 20, seg: 20 };
/** Calculadora (A.5): o protótipo guarda os 3 números uma vez só, usados no B13, B15, B32 e B33. */
export const CALC_CARDS = ["B13", "B15", "B32", "B33"] as const;

/** Valores guardados por aluna (protótipo `state.chk`, só o que o Anexo A.1 manda guardar). */
export type ToolChk = Record<string, string | number | boolean | boolean[]>;
export interface DaniTools {
  chk: ToolChk;
  /** Passos marcados (“Já fiz/Entendi/OK”): `{card}{passo}` → true. */
  task: Record<string, true>;
}
export const EMPTY_TOOLS: DaniTools = { chk: {}, task: {} };

/** Estado só da tela (protótipo: `state.how['q'+i]`, `chk.dia`, `chk.diag`, `chk.goalOpen`). */
export interface ToolView {
  /** B03: passo a passo das perguntas 1, 3 e 4 aberto. */
  qhow: Record<number, boolean>;
  /** B37: dia escolhido (0–6). */
  dia: number;
  /** B29: situação aberta. */
  diag: number | null;
  /** B26: opções de meta abertas. */
  goalOpen: boolean;
}
export const EMPTY_VIEW: ToolView = { qhow: {}, dia: 0, diag: null, goalOpen: false };

const isCard = (v: unknown): v is string => typeof v === "string" && (CARD_IDS as readonly string[]).includes(v) && !(WELCOME_CARD_IDS as readonly string[]).includes(v);
const intIn = (v: unknown, max: number): v is number => Number.isInteger(v) && (v as number) >= 0 && (v as number) <= max;
const ALL_GOALS = [GOAL1K, ...goalOptions(2)];

/** Chave do `state.chk` → validador do valor. Chave fora daqui nunca vira dado. */
function validChk(k: string, v: unknown): boolean {
  let m: RegExpMatchArray | null;
  if ((m = k.match(/^c([A-Z]+\d*)$/))) return isCard(m[1]) && Array.isArray(v) && v.length <= 10 && v.every((x) => typeof x === "boolean");
  if (/^s[0-3]$/.test(k)) return v === "sim" || v === "nao";
  if (/^y(foto|nome|arroba|bio)$/.test(k)) return v === "ok" || v === "fix";
  if (k === "at") return intIn(v, 7);
  if (k === "bio") return intIn(v, BIOS.length - 1);
  if (k === "mult") return intIn(v, MULT.length - 1);
  if (k === "goal") return typeof v === "string" && ALL_GOALS.includes(v);
  if (/^w[0-3]$/.test(k) || /^g[0-6]-[0-2]$/.test(k) || /^sk[0-5]$/.test(k)) return v === true;
  if ((TEXT_KEYS as readonly string[]).includes(k)) return typeof v === "string" && v.length <= TEXT_MAX[k as TextKey];
  return false;
}

/** Ferramentas gravadas (banco). Formato desconhecido nunca vira dado. */
export function parseTools(raw: unknown): DaniTools {
  const o = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const chkIn = o.chk && typeof o.chk === "object" && !Array.isArray(o.chk) ? (o.chk as Record<string, unknown>) : {};
  const taskIn = o.task && typeof o.task === "object" && !Array.isArray(o.task) ? (o.task as Record<string, unknown>) : {};
  const chk: ToolChk = {};
  for (const [k, v] of Object.entries(chkIn)) if (validChk(k, v)) chk[k] = Array.isArray(v) ? [...(v as boolean[])] : (v as string | number | boolean);
  const task: Record<string, true> = {};
  for (const [k, v] of Object.entries(taskIn)) {
    if (v === true && isTaskKey(k)) task[k] = true;
  }
  return { chk, task };
}

/** `{card}{passo}` (protótipo `state.task`): card da Dani (sem V1–V3/PRES) + índice 0–19. */
function isTaskKey(k: string): boolean {
  for (const id of CARD_IDS) {
    if (!k.startsWith(id) || !isCard(id)) continue;
    const rest = k.slice(id.length);
    if (/^(?:1?\d)$/.test(rest)) return true;
  }
  return false;
}

/** Checklist “Como saber que fiz certo” de um card. */
export const checksOf = (t: DaniTools, card: string): boolean[] => (Array.isArray(t.chk[`c${card}`]) ? (t.chk[`c${card}`] as boolean[]) : []);
/** Passos marcados de um card (por índice). */
export function tasksOf(t: DaniTools, card: string): Record<number, boolean> {
  const out: Record<number, boolean> = {};
  for (const k of Object.keys(t.task)) if (k.startsWith(card) && /^\d{1,2}$/.test(k.slice(card.length)) && isTaskKey(k)) out[Number(k.slice(card.length))] = true;
  return out;
}

/* ---------------- ações (o que o navegador pode pedir) ---------------- */

export type ToolAction =
  | { a: "chk"; card: string; i: number; on: boolean }
  | { a: "task"; card: string; i: number; on: boolean }
  | { a: "sn"; i: number; v: "sim" | "nao" }
  | { a: "yn"; k: YnKey; v: "ok" | "fix" }
  | { a: "at"; i: number }
  | { a: "bio"; i: number }
  | { a: "mult"; i: number }
  | { a: "goal"; i: number }
  | { a: "week"; i: number; on: boolean }
  | { a: "gac"; d: number; i: number; on: boolean }
  | { a: "sk"; i: number; on: boolean }
  | { a: "texto"; k: TextKey; prev: string; value: string };

/** Valida uma ação vinda do navegador. Limites dos cards (passos/checklist) vêm do catálogo. */
export function parseToolAction(raw: unknown): ToolAction | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const on = typeof r.on === "boolean" ? r.on : null;
  switch (r.a) {
    case "chk":
    case "task":
      return isCard(r.card) && intIn(r.i, r.a === "chk" ? 9 : 19) && on !== null ? { a: r.a, card: r.card, i: r.i, on } : null;
    case "sn":
      return intIn(r.i, 3) && (r.v === "sim" || r.v === "nao") ? { a: "sn", i: r.i, v: r.v } : null;
    case "yn":
      return (r.k === "foto" || r.k === "nome" || r.k === "arroba" || r.k === "bio") && (r.v === "ok" || r.v === "fix") ? { a: "yn", k: r.k, v: r.v } : null;
    case "at":
      return intIn(r.i, 7) ? { a: "at", i: r.i } : null;
    case "bio":
      return intIn(r.i, BIOS.length - 1) ? { a: "bio", i: r.i } : null;
    case "mult":
      return intIn(r.i, MULT.length - 1) ? { a: "mult", i: r.i } : null;
    case "goal":
      return intIn(r.i, 2) ? { a: "goal", i: r.i } : null;
    case "week":
      return intIn(r.i, 3) && on !== null ? { a: "week", i: r.i, on } : null;
    case "gac":
      return intIn(r.d, 6) && intIn(r.i, 2) && on !== null ? { a: "gac", d: r.d, i: r.i, on } : null;
    case "sk":
      return intIn(r.i, SABE.length - 1) && on !== null ? { a: "sk", i: r.i, on } : null;
    case "texto": {
      const k = r.k as TextKey;
      if (!(TEXT_KEYS as readonly string[]).includes(k) || typeof r.prev !== "string" || typeof r.value !== "string") return null;
      if (r.value.length > TEXT_MAX[k] || r.prev.length > TEXT_MAX[k]) return null;
      return { a: "texto", k, prev: r.prev, value: r.value };
    }
    default:
      return null;
  }
}

/** Card a que cada ação pertence (o servidor confere que o card existe na versão da aluna). */
export function actionCard(x: ToolAction): string | null {
  switch (x.a) {
    case "chk":
    case "task":
      return x.card;
    case "sn":
    case "yn":
      return "B03";
    case "at":
      return "B05";
    case "bio":
      return "B06";
    case "mult":
      return "B41";
    case "goal":
    case "week":
      return "B26";
    case "gac":
      return "B37";
    case "sk":
      return "B35";
    case "texto":
      return x.k === "sob" ? "B05" : x.k === "biotxt" ? "B06" : x.k === "seg" ? "B37" : null; // calculadora: 4 cards
  }
}

/** Efeitos de uma ação no progresso do plano (quem aplica é o registro, com a hora do servidor). */
export interface ToolEffects {
  /** A.2: conclusão automática pela conferência do B03 (B04/B05/B06): true = marcar, false = voltar a pendente. */
  auto: Partial<Record<"B04" | "B05" | "B06", boolean>>;
  /** A.9: checklist do B07 liga/desliga o “Cheguei a 1.000”. */
  k1?: boolean;
  /** A.7: meta trocada (histórico). */
  goal?: string;
  /** Mensagem do protótipo (`toast`). */
  toast?: string;
}

export type ToolResult = { ok: true; tools: DaniTools; effects: ToolEffects } | { ok: false; code: "invalido" | "valor-desatualizado" };

export interface ToolContext {
  answers: DaniAnswers;
  k1: boolean;
  /** Quantos passos e itens de checklist o card tem (catálogo); null = card fora do catálogo. */
  limits: (card: string) => { steps: number; check: number } | null;
}

/**
 * Aplica uma ação (protótipo: ramo do `click`/`input` correspondente). Mesmo código na conta real
 * (servidor) e na prévia local. Nunca apaga feito: a conclusão automática do B03 fica à parte.
 */
export function applyToolAction(t: DaniTools, x: ToolAction, ctx: ToolContext): ToolResult {
  const chk: ToolChk = { ...t.chk };
  const task = { ...t.task };
  const effects: ToolEffects = { auto: {} };
  const card = actionCard(x);
  if (card && !ctx.limits(card)) return { ok: false, code: "invalido" };
  switch (x.a) {
    case "chk": {
      const lim = ctx.limits(x.card)!;
      if (x.i >= lim.check) return { ok: false, code: "invalido" };
      const arr = [...checksOf(t, x.card)];
      while (arr.length <= x.i) arr.push(false);
      arr[x.i] = x.on;
      chk[`c${x.card}`] = arr;
      // A.9 / protótipo: `state.k1=state.chk.cB07[0]` (marcar libera o Shop; desmarcar volta).
      if (x.card === "B07" && x.i === 0) {
        effects.k1 = x.on;
        if (x.on) effects.toast = "🎉 Vitrine liberada no seu plano";
      }
      break;
    }
    case "task": {
      const lim = ctx.limits(x.card)!;
      if (x.i >= lim.steps) return { ok: false, code: "invalido" };
      if (x.on) task[`${x.card}${x.i}`] = true;
      else delete task[`${x.card}${x.i}`];
      break;
    }
    case "sn":
      chk[`s${x.i}`] = x.v;
      break;
    case "yn": {
      chk[`y${x.k}`] = x.v;
      const ok = (k: YnKey) => chk[`y${k}`] === "ok";
      effects.auto = { B04: ok("foto"), B05: ok("nome") && ok("arroba"), B06: ok("bio") };
      break;
    }
    case "at":
      chk.at = x.i;
      effects.toast = `@${handles(ctx.answers, typeof chk.sob === "string" ? chk.sob : "")[x.i]} escolhido`;
      break;
    case "bio":
      // Protótipo: escolher um modelo põe o texto dele no campo (substitui o que estava escrito).
      chk.bio = x.i;
      chk.biotxt = BIOS[x.i];
      break;
    case "mult":
      chk.mult = x.i;
      break;
    case "goal": {
      const opts = goalOptions(caminho(ctx.answers, ctx.k1));
      if (x.i >= opts.length) return { ok: false, code: "invalido" };
      chk.goal = opts[x.i];
      // A.7: “zera só o progresso das 4 semanas”.
      for (const k of [0, 1, 2, 3]) delete chk[`w${k}`];
      effects.goal = opts[x.i];
      break;
    }
    case "week":
      if (x.on) chk[`w${x.i}`] = true;
      else delete chk[`w${x.i}`];
      break;
    case "gac":
      if (x.on) chk[`g${x.d}-${x.i}`] = true;
      else delete chk[`g${x.d}-${x.i}`];
      break;
    case "sk":
      if (x.on) chk[`sk${x.i}`] = true;
      else delete chk[`sk${x.i}`];
      break;
    case "texto": {
      const cur = typeof t.chk[x.k] === "string" ? (t.chk[x.k] as string) : "";
      if (cur !== x.prev) return { ok: false, code: "valor-desatualizado" };
      if (x.value === "") delete chk[x.k];
      else chk[x.k] = x.value;
      break;
    }
  }
  return { ok: true, tools: { chk, task }, effects };
}

/* ---------------- HTML (cópia dos trechos do protótipo; há teste) ---------------- */

/** B05: as 8 opções de @ (A.3). */
export function handles(a: DaniAnswers, sob: string): string[] {
  const parts = String(typeof a[1] === "string" ? a[1] : "").trim().split(/\s+/);
  const n = slug(parts[0] || "ana");
  const sb = slug(parts.length > 1 ? parts[parts.length - 1] : sob || "");
  return [n + ".dicas", n + (sb || "sobrenome"), "dicasd" + "a" + n, n + ".daily", "dailyd" + "a" + n, n + ".rotina", "rotinada" + n, n + "dicasdaily"];
}
const slug = (t: string) =>
  String(t)
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

function perfil(ok: boolean | number, img: (k: string) => string) {
  return `<div class="pf ${ok ? "ok" : "no"}"><div class="pf-h">${ok ? "✅ Certo" : "❌ Errado"}</div><img class="av" src="${ok ? img("dani") : img("loja")}" alt="${ok ? "Foto de perfil da Danielle" : "Logo Loja da Ana"}">
    <b>${ok ? "Danielle" : "Loja da Ana"}</b><small>${ok ? "@danireiscreator" : "@cremesdabeleza"}</small><p>${ok ? "Aqui eu indico meus produtos que mais amo ❤️👇🏻" : "Creme que acaba com a celulite"}</p></div>`;
}

/** Guias do B03 (`GUIAS.pessoal/publica/duas`, gerados do protótipo no catálogo). */
export type ContaGuides = Record<"pessoal" | "publica" | "duas", DaniGuide>;

/** B03 (A.2): `conferir(ia)` do protótipo. */
export function conferirHtml(ia: boolean, chk: ToolChk, view: ToolView, guides: ContaGuides, img: (k: string) => string, guia: (g: DaniGuide) => string): string {
  const g = [guides.pessoal, null, guides.publica, guides.duas];
  const qs = PERGUNTAS.map((q, i) => {
    const v = chk[`s${i}`];
    return `<div class="item ${v === "sim" ? "checked" : ""}"><div class="row"><span class="box">${v === "sim" ? ic("check", 16) : i + 1}</span><b>${q[0]}</b></div>
    <div class="yn"><button class="${v === "sim" ? "on" : ""}" data-act="sn" data-i="${i}" data-v="sim" aria-pressed="${v === "sim"}">Sim</button><button class="${v === "nao" ? "on fix" : ""}" data-act="sn" data-i="${i}" data-v="nao" aria-pressed="${v === "nao"}">Não</button></div>
    ${i !== 1 ? `<button class="mini" data-act="qhow" data-i="${i}" aria-expanded="${!!view.qhow[i]}">${view.qhow[i] ? "Fechar passo a passo" : "Quero o passo a passo"}</button>${view.qhow[i] ? guia(g[i]!) : ""}` : ""}
    ${v === "nao" && i === 1 ? `<div class="how"><div class="tx"><b>Como resolver</b>Crie uma conta nova, do jeito certo.<button class="mini" data-act="criar">Ver o passo a passo para criar a conta</button></div></div>` : ""}</div>`;
  }).join("");
  const itens = ITENS.map(([k, n, d, dIa, to]) => {
    const v = chk[`y${k}`];
    return `<div class="item ${v === "ok" ? "checked" : ""}"><div><b>${n}</b><div class="muted small">${ia ? dIa : d}</div></div><div class="yn"><button class="${v === "ok" ? "on" : ""}" data-act="yn" data-k="${k}" data-v="ok">Está certo</button><button class="${v === "fix" ? "on fix" : ""}" data-act="yn" data-k="${k}" data-v="fix">Ajustar</button></div>${v === "fix" ? `<button class="mini" data-act="open" data-id="${to}">Abrir o passo a passo →</button>` : ""}</div>`;
  }).join("");
  return `<h3>Responda sobre a sua conta</h3><div class="todo">${qs}</div><p class="shot-note" style="margin-top:6px">Prints ilustrativos. Os reais vêm da equipe.</p>
    <h3 style="margin-top:20px">Compare com o seu perfil</h3><div class="pfs">${perfil(1, img)}${perfil(0, img)}</div><div class="todo" style="margin-top:10px">${itens}</div>`;
}

/** B05 (A.3): extra “Toque no @ que você gostou”. */
export function arrobaHtml(a: DaniAnswers, chk: ToolChk): string {
  const parts = String(typeof a[1] === "string" ? a[1] : "").trim().split(/\s+/);
  const n = slug(parts[0] || "ana");
  const sob = typeof chk.sob === "string" ? chk.sob : "";
  return `<label class="small muted" for="sob">Seu sobrenome (para montar uma das opções)</label><input class="num" id="sob" data-n="${n}" value="${esc(sob)}" placeholder="Sobrenome" style="width:100%;margin:4px 0 8px"><div class="pills">${handles(a, sob)
    .map((h, i) => `<button class="${chk.at === i ? "on" : ""}" data-act="at" data-i="${i}" data-h="${h}">@${h}</button>`)
    .join("")}</div><p class="small muted">Não trave aqui. O @ não precisa ser perfeito.</p>`;
}

/** B06 (A.4): `modelosBio()` do protótipo. */
export function modelosBioHtml(chk: ToolChk): string {
  const sel = typeof chk.bio === "number" ? chk.bio : 0;
  const txt = typeof chk.biotxt === "string" ? chk.biotxt : BIOS[sel];
  return `<div class="models" style="margin-top:10px">${BIOS.map((m, i) => `<button class="model ${sel === i ? "on" : ""}" data-act="bio" data-i="${i}"><span class="rad"></span><span><small>Modelo ${i + 1}</small>${m}</span></button>`).join("")}</div><label class="small muted" for="biotxt" style="display:block;margin:12px 0 4px">Edite a sua bio aqui</label><textarea id="biotxt" class="edit">${esc(txt)}</textarea><button class="mini" data-act="copy" data-from="biotxt">Copiar minha bio</button>`;
}

const CALC: readonly (readonly ["ctr" | "cv" | "cr", string, string])[] = [
  ["ctr", "CTR (%)", "mínimo 4%"],
  ["cv", "Conversão (%)", "mínimo 10%"],
  ["cr", "Criadores vendendo", "no máximo 2.000"],
];

/** A.5: resultado ao lado do campo (protótipo `paintCalc`, mesmas regras e mesma leitura de vírgula/ponto). */
export function calcVerdict(k: "ctr" | "cv" | "cr", raw: string): string {
  const rules = { ctr: (v: number) => v >= 4, cv: (v: number) => v >= 10, cr: (v: number) => v <= 2000 };
  const v = parseFloat((raw || "").replace(/\./g, k === "cr" ? "" : ".").replace(",", "."));
  return isNaN(v) ? "" : rules[k](v) ? "✅ passa" : "❌ não passa";
}

/**
 * A.5: calculadora (B13, B15, B32, B33). `painted` = como fica DEPOIS do `paintCalc` do protótipo (o
 * resultado escrito no `<i id="r-…">`); sem ele, o HTML exato que o protótipo põe na tela antes de pintar.
 */
export function calcHtml(chk: ToolChk, painted: boolean): string {
  const val = (k: string) => (typeof chk[k] === "string" ? (chk[k] as string) : "");
  return `<div class="calc">${CALC.map(([k, l, h]) => `<label>${l}<input class="num" id="n-${k}" inputmode="decimal" data-k="${k}" value="${esc(val(k))}" placeholder="${h}"><i id="r-${k}">${painted ? calcVerdict(k, val(k)) : ""}</i></label>`).join("")}<p class="small muted">Conversão = quem comprou dividido por quem pôs no carrinho. No TikTok, divida Pedidos por Usuários que adicionaram ao carrinho. Nenhuma métrica decide sozinha: olhe o conjunto.</p></div>`;
}

/** B29 (A.6): lista que revela (um aberto por vez). */
export function diagHtml(view: ToolView): string {
  return (
    DIAG.map(
      (r, i) =>
        `<button class="diag ${view.diag === i ? "on" : ""}" data-act="diag" data-i="${i}"><b>${r[0]}</b>${view.diag === i ? `<span>🔎 Problema: ${r[1]}</span><span>✅ O que fazer: ${r[2]}</span>` : ""}</button>${view.diag === i && r[3] ? `<div style="margin:6px 0 10px">${r[3]}</div>` : ""}`,
    ).join("") + '<p class="small muted">Produto campeão é o que vende todo dia, não o que teve um vídeo viral.</p>'
  );
}

/** B26 (A.7): meta vigente (protótipo: a escolhida em “Mudar minha meta”, se valer para o caminho). */
export function goalOf(a: DaniAnswers, k1: boolean, chk: ToolChk): string {
  const n = caminho(a, k1);
  const opts = goalOptions(n);
  const g = chk.goal;
  if (typeof g === "string" && g && opts.includes(g)) return g;
  return n === 1 ? GOAL1K : (typeof a[21] === "string" && a[21]) || PRIMEIRA_VENDA;
}

/** B26 (A.7): “Mudar minha meta” + as 4 semanas. */
export function roteiroHtml(a: DaniAnswers, k1: boolean, chk: ToolChk, view: ToolView): string {
  const opts = goalOptions(caminho(a, k1));
  const goal = goalOf(a, k1, chk);
  return `<div class="mudameta"><button class="mini" data-act="goalopen">Mudar minha meta</button>${view.goalOpen ? `<div class="goalopts"><p class="small muted">Ao mudar, o roteiro recomeça na semana 1. O que você já fez no plano continua marcado.</p>${opts.map((o, k) => `<button class="${o === goal ? "on" : ""}" data-act="goalpick" data-i="${k}">${o}</button>`).join("")}</div>` : ""}</div><div class="weeks">${(ROTEIRO[goal] || ROTEIRO[PRIMEIRA_VENDA])
    .map(
      ([t, ls], i) =>
        `<div class="wk"><button class="${chk[`w${i}`] ? "on" : ""}" data-act="week" data-i="${i}"><i>${chk[`w${i}`] ? "✓" : i + 1}</i><span><b>Semana ${i + 1}</b>${t}</span></button><div class="wkl">${ls.map(([id, l]) => `<button class="mini" data-act="criar" data-id="${id}">${l}</button>`).join("")}</div></div>`,
    )
    .join("")}</div>`;
}

/** B35: “Já sei” (só marca; o protótipo não muda o plano com isso). */
export function sabeHtml(chk: ToolChk, ia = false): string {
  return SABE.filter((x) => !(ia && x[1] === "B16"))
    .map(
      (x, i) =>
        `<div class="item side"><span class="box">${i + 1}</span><div class="tx"><b style="display:block">${x[0]}</b><button class="mini" style="margin-right:6px;${chk[`sk${i}`] ? "" : "background:transparent;border:1px solid var(--muted);color:var(--ink)"}" data-act="sk" data-i="${i}" aria-pressed="${!!chk[`sk${i}`]}">${chk[`sk${i}`] ? "✓ Já sei" : "Já sei"}</button> <button class="mini" data-act="criar" data-id="${x[1]}">Quero o passo a passo</button></div></div>`,
    )
    .join("");
}

/** B37 (A.8): dia completo = as 3 ações marcadas. */
export const diaFeito = (chk: ToolChk, d: number) => ACOES.every((_, i) => !!chk[`g${d}-${i}`]);
/** Seguidores de hoje como número (protótipo: só os dígitos). */
export const seguidores = (chk: ToolChk) => Number(String(chk.seg || "").replace(/\D/g, "")) || 0;

/** B37 (A.8): `diario()` do protótipo. */
export function diarioHtml(chk: ToolChk, view: ToolView): string {
  const sel = view.dia;
  const n = seguidores(chk);
  const feitos = [0, 1, 2, 3, 4, 5, 6].filter((d) => diaFeito(chk, d)).length;
  return `<div class="pills">${[0, 1, 2, 3, 4, 5, 6].map((d) => `<button class="${sel === d ? "on" : ""}" data-act="gdia" data-i="${d}" aria-pressed="${sel === d}">${diaFeito(chk, d) ? "✓ " : ""}Dia ${d + 1}</button>`).join("")}</div>
  <div class="check" style="margin-top:10px">${ACOES.map((t, i) => {
    const on = !!chk[`g${sel}-${i}`];
    return `<button class="chk ${on ? "on" : ""}" data-act="gac" data-i="${i}" role="checkbox" aria-checked="${on}"><span class="box">${ic("check", 16)}</span><span>${t}</span></button>`;
  }).join("")}</div>
  <p class="small muted">${feitos} de 7 dias completos</p>
  <label class="small muted" for="seg" style="display:block;margin:12px 0 4px">Quantos seguidores você tem hoje?</label>
  <input class="num" id="seg" data-k="seg" inputmode="numeric" value="${esc(chk.seg || "")}" placeholder="Ex.: 250" style="width:100%">
  <div style="height:10px;border-radius:6px;background:var(--surface2);margin-top:8px;overflow:hidden"><i id="segbar" style="display:block;height:100%;width:${Math.min(100, n / 10)}%;background:var(--brand)"></i></div>
  <p class="small muted">Meta: 1.000 seguidores</p>`;
}

/** B41 (A.11): seletor escolhido (protótipo `state.chk.mult??1` → “2” marcado; ver divergência). */
export const multSel = (chk: ToolChk) => (typeof chk.mult === "number" ? chk.mult : 1);

/** B41 (A.11): parte do seletor “Quantos vídeos por dia?” e o resultado (o resto do bloco vem do catálogo). */
export const MULT_SPLIT = "\n    <h4>Quantos vídeos por dia?</h4>";
export function multTailHtml(a: DaniAnswers, chk: ToolChk): string {
  const sel = multSel(chk);
  const m = MULT[sel];
  const per = Math.round(18 / m[0]);
  return `${MULT_SPLIT}<div class="pills">${MULT.map((x, i) => `<button class="${sel === i ? "on" : ""}" data-act="mult" data-i="${i}">${x[0]}</button>`).join("")}</div>
    <div class="result"><b>${m[1]} vídeos por semana</b><span>Um bloco rende 18 vídeos.</span><span>${m[0] <= 18 ? `Seu bloco dura cerca de ${per} ${per === 1 ? "dia" : "dias"}.` : `Você usa cerca de ${String(Math.round((m[0] / 18) * 10) / 10).replace(".", ",")} blocos por dia.`}</span>${a[18] ? `<span class="muted">Você marcou ${a[18]} por semana para produzir.</span>` : ""}</div>`;
}

/** Cards cujo conteúdo depende das ferramentas (o resto sai do catálogo como está). */
export const TOOL_CARDS = ["B03", "B05", "B06", "B13", "B15", "B32", "B33", "B26", "B29", "B35", "B37", "B41"] as const;

/**
 * Divergências da etapa 05 entre a descrição (Anexo A, §8, §10) e o protótipo, ou dentro do próprio
 * protótipo. Regra da entrega: vale o protótipo e a Dani é avisada; onde o protótipo apagaria um
 * “Já fiz” ou se contradiz, o app preserva o que a aluna marcou. Nada foi decidido em nome da Dani.
 */
export const DIVERGENCIAS_FERRAMENTAS = [
  {
    id: "b03-respostas-nao",
    onde: "A.2 (B03, parte 1) × `conferir()` do protótipo",
    descricao:
      "O A.2 diz que, ao responder Não, aparecem “Mude para pessoal. Conta comercial não serve.” (pergunta 1), “Deixe a conta pública…” (3) e “Ative agora…” (4), e para a pergunta 2 a caixa “Como resolver — Crie uma conta nova, do jeito certo. Crie um e-mail novo só para o negócio, conta pessoal e verificação em duas etapas.”. O protótipo não mostra os textos das perguntas 1, 3 e 4 e a caixa da pergunta 2 diz só “Crie uma conta nova, do jeito certo.”. O app segue o protótipo.",
  },
  {
    id: "b03-desmarcar-ja-fiz",
    onde: "A.2 (“Se desmarcar, volta a pendente”) × handler `yn` do protótipo",
    descricao:
      "No protótipo, trocar “Está certo” por “Ajustar” apaga o feito do B04/B05/B06 mesmo quando a aluna já tinha tocado em “Já fiz ✓” no próprio card. O app volta a pendente só a conclusão feita pela conferência; o “Já fiz” da aluna nunca é apagado (regra “nada apaga feito”).",
  },
  {
    id: "b07-checklist",
    onde: "A.9 (“B07 fica concluído”) × handler `chk` do protótipo",
    descricao:
      "O A.9 diz que marcar “Consegui alcançar meus 1.000 seguidores e liberar minha vitrine” deixa o B07 concluído. No protótipo, o item só liga o “Cheguei a 1.000” (toast “🎉 Vitrine liberada no seu plano”); o B07 fica concluído pelo “Já fiz ✓” do card ou pelo botão do mapa. Desmarcar o item desliga o “Cheguei a 1.000”. O app segue o protótipo.",
  },
  {
    id: "fase-cheguei-1000",
    onde: "§8 (Mudei de fase) × handler `fasesave` do protótipo",
    descricao:
      "O protótipo calcula as listas “Entraram/Saíram” com o “Cheguei a 1.000” ligado e, depois, desliga o “Cheguei a 1.000”: o mapa pode então perder cards que a tela de resultado não mostrou. O app mantém o “Cheguei a 1.000” (A.1 manda guardar; §8 “mantém tudo”), de modo que o mapa é exatamente o que a tela de resultado mostrou. A Dani precisa confirmar.",
  },
  {
    id: "fase-cancelar",
    onde: "§8 (botão “Cancelar”) × handler `fasepick` do protótipo",
    descricao:
      "No protótipo, cada toque numa resposta já muda as respostas da aluna; “Cancelar” só volta ao mapa e o plano fica com as respostas tocadas. No app, “Cancelar” descarta o que foi tocado e nada muda; só “Recalcular meu plano” grava.",
  },
  {
    id: "fase-respostas-ocultas",
    onde: "§8 × `blocks()` do protótipo com respostas de perguntas que sumiram",
    descricao:
      "O protótipo guarda e usa respostas de perguntas que deixaram de aparecer (ex.: muda para “não tenho conta” e o “Pedi e não fui aprovada” antigo continua valendo no plano). O app usa só as respostas das perguntas visíveis (mesma regra do quiz, D185); as antigas ficam guardadas e voltam marcadas se a pergunta reaparecer.",
  },
  {
    id: "b26-meta-q21",
    onde: "§8 (“a pergunta de meta (Q21) também pode ser trocada pelo botão Mudar minha meta”) × protótipo",
    descricao:
      "No protótipo, “Mudar minha meta” guarda a meta escolhida à parte (`chk.goal`) e não muda a resposta da Q21; o roteiro usa a meta escolhida enquanto ela valer para o caminho. O app segue o protótipo.",
  },
  {
    id: "b41-selecao-inicial",
    onde: "A.11 (“nenhum marcado por padrão”) × `state.chk.mult??1` do protótipo",
    descricao: "O protótipo abre o seletor “Quantos vídeos por dia?” com “2” marcado e o resultado de 14 vídeos por semana. O app segue o protótipo.",
  },
  {
    id: "b18-mentorada",
    onde: "A.10 (botões Aluna/Mentorada) × protótipo (“Só no protótipo, para testar. No app, o sistema identifica sozinho”)",
    descricao:
      "O protótipo diz que no app a aluna não escolhe: o sistema identifica se ela é aluna ou mentorada. O app ainda não tem essa informação (nenhum cadastro de mentoradas): mostra a versão de aluna (20%, ALUNA20, “Copiar código” funciona) com o aviso “Em breve”, e nunca oferece o desconto de mentorada sem essa confirmação.",
  },
] as const;
