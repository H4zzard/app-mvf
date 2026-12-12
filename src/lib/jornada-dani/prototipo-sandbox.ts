/**
 * Executa o `<script>` ORIGINAL do `MVF_REDESIGN_DANI/prototipo-plano-mvf.html` numa sandbox (`node:vm`)
 * com um DOM de mentira. Só para o CLI `npm run dani-cards` e para os testes (nunca importado pelo app:
 * usa `node:fs`/`node:vm`). Nada do protótipo é alterado: o arquivo é lido como está.
 *
 * Única intervenção: depois de carregar, as imagens embutidas (`IMG`/`PRINTS`, em base64) são trocadas
 * pelo caminho público do mesmo arquivo em `public/jornada-dani/{chave}.jpg` (os bytes são os de
 * `MVF_REDESIGN_DANI/assets/`, extraídos do próprio HTML; conferido por teste).
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import vm from "node:vm";

export const DANI_DIR = join(import.meta.dirname, "..", "..", "..", "MVF_REDESIGN_DANI");
export const PROTOTYPE_FILE = join(DANI_DIR, "prototipo-plano-mvf.html");
export const ASSET_URL = (key: string) => `/jornada-dani/${key}.jpg`;

export type ProtoAnswers = Record<string, string | string[] | undefined>;
export interface ProtoGuide {
  t: [string | null, string, number[]?, number?][];
  cel?: boolean;
  link?: [string, string];
}
export interface ProtoStep {
  t: string;
  d: string;
  p?: string;
  go?: [string, string];
  g?: ProtoGuide;
  rules?: boolean;
  ok?: number;
  fiz?: number;
  ent?: number;
  h?: string;
  exp?: string;
}
export interface ProtoCard {
  id: string;
  st: number;
  t: string;
  min: number;
  goal?: string;
  hot?: boolean;
  opt?: boolean;
  intro?: string;
  cab?: string;
  extraTitle?: string;
  extra?: () => string;
  steps: ProtoStep[];
  check: string[];
  lessons: [string, string][];
}
export interface ProtoApi {
  state: Record<string, unknown>;
  blocks: () => ProtoCard[];
  allBlocks: () => ProtoCard[];
  nextStep: (l: ProtoCard[]) => ProtoCard | undefined;
  renderCard: () => void;
  /** HTML desenhado pelo protótipo na última tela. */
  view: { innerHTML: string };
  IMG: Record<string, string>;
  PRINTS: Record<string, string>;
  GUIAS: Record<string, ProtoGuide>;
  LESSONS: Record<string, [string, string][]>;
  AVISOS: Record<string, string>;
  STAGES: string[];
  NAOPODE: [string, string, string][];
  VIDS: [string, string][];
  /* Etapa 05 (ferramentas do Anexo A): constantes e telas originais, para os testes compararem. */
  BIOS: string[];
  MULT: [number, number, string, number][];
  ROTEIRO: Record<string, [string, [string, string][]][]>;
  ACOES: string[];
  PERGUNTAS: [string, string, string][];
  QS: { id: number; t: string; h?: string; o?: string[]; type: string }[];
  renderFase: () => void;
  /** Elementos que o protótipo pinta depois de desenhar (`paintCalc`): `#r-ctr`, `#r-cv`, `#r-cr`. */
  painted: Record<string, { textContent: string }>;
  /** Dispara o ouvinte ORIGINAL do protótipo (`click`/`input` do `document`). */
  dispatch: (type: "click" | "input", event: unknown) => void;
  /** Último `toast()` do protótipo. */
  lastToast: () => string;
}

export const prototypeSource = () => readFileSync(PROTOTYPE_FILE, "utf8");

/** Carrega o protótipo. `patchImages` troca o base64 pelo caminho público (padrão). */
export function loadPrototype(opts: { patchImages?: boolean } = {}): { api: ProtoApi; raw: { IMG: Record<string, string>; PRINTS: Record<string, string> } } {
  const html = prototypeSource();
  const src = html.slice(html.indexOf("<script>") + 8, html.lastIndexOf("</script>"));
  const el = (): unknown =>
    new Proxy(function () {}, {
      get: (_t, k) => (k === "classList" ? { add() {}, remove() {}, toggle() {} } : k === "style" || k === "dataset" ? {} : k === Symbol.toPrimitive ? () => "" : el()),
      set: () => true,
      apply: () => el(),
    });
  const mm = () => ({ matches: false, addEventListener() {} });
  // `#view` guarda o HTML que o protótipo desenha (para comparar o molde do card).
  const view = { innerHTML: "", scrollTop: 0, clientWidth: 400 };
  // `#r-*` (resultado da calculadora): o protótipo escreve o texto depois de desenhar; guardamos aqui.
  const painted: Record<string, { textContent: string }> = {};
  const query = (s: string) => {
    if (s === "#view") return view;
    if (/^#r-(ctr|cv|cr)$/.test(s)) return (painted[s.slice(3)] ??= { textContent: "" });
    return el();
  };
  // Ouvintes do `document` (o `click`/`input` do protótipo), para os testes dispararem como na tela.
  const listeners: Record<string, ((e: unknown) => void)[]> = {};
  const toastEl = { textContent: "", classList: { add() {}, remove() {}, toggle() {} } };
  const query2 = (s: string) => (s === "#toast" ? toastEl : query(s));
  const ctx: Record<string, unknown> = {
    document: {
      querySelector: query2,
      querySelectorAll: () => [],
      getElementById: el,
      addEventListener: (t: string, fn: (e: unknown) => void) => (listeners[t] ??= []).push(fn),
      documentElement: el(),
      body: el(),
    },
    localStorage: { getItem: () => null, setItem() {} },
    matchMedia: mm,
    setTimeout: () => 0,
    clearTimeout() {},
    setInterval: () => 0,
    clearInterval() {},
    navigator: {},
    requestAnimationFrame() {},
  };
  ctx.window = { ...ctx, matchMedia: mm };
  vm.createContext(ctx);
  vm.runInContext(`${src}\n;globalThis.__api={state,blocks,allBlocks,nextStep,renderCard,IMG,PRINTS,GUIAS,LESSONS,AVISOS,STAGES,NAOPODE,VIDS,BIOS,MULT,ROTEIRO,ACOES,PERGUNTAS,QS,renderFase};`, ctx);
  const api = ctx.__api as ProtoApi;
  api.view = view;
  api.painted = painted;
  api.dispatch = (type, event) => {
    for (const fn of listeners[type] ?? []) fn(event);
  };
  api.lastToast = () => toastEl.textContent;
  const raw = { IMG: { ...api.IMG }, PRINTS: { ...api.PRINTS } };
  if (opts.patchImages !== false) {
    for (const k of Object.keys(api.IMG)) api.IMG[k] = ASSET_URL(k);
    for (const k of Object.keys(api.PRINTS)) api.PRINTS[k] = ASSET_URL(k);
  }
  return { api, raw };
}

/** Estado inicial de um card (nada tocado), como no `loadCase` do protótipo. */
export function resetState(api: ProtoApi, ans: ProtoAnswers, k1: boolean, fromAll = false) {
  Object.assign(api.state, {
    ans: JSON.parse(JSON.stringify(ans)),
    k1,
    fromAll,
    done: {},
    later: {},
    chk: {},
    task: {},
    how: {},
    sim: {},
    seen: {},
    open: {},
    rules: false,
    post: false,
    msg: null,
    ret: null,
  });
}
