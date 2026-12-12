/**
 * Catálogo dos 39 cards da Dani (etapa 04, D187) — leitura do `src/content/dani-cards.json`.
 * PURO (sem React, rede, relógio). Imports relativos `.ts` (usado por testes, CLI e telas).
 *
 * De onde vem o conteúdo: o JSON é GERADO (`npm run dani-cards`) executando o `blocks()` ORIGINAL do
 * `prototipo-plano-mvf.html` em sandbox, para todas as combinações de respostas. Nada é digitado à
 * mão: títulos, textos (com o HTML do protótipo), passos, prints, círculos, checklist e aulas saem
 * literalmente do protótipo. O teste confere arquivo × protótipo.
 *
 * Variações: cada card guarda as versões que o protótipo produz e os EIXOS que as distinguem
 * (`AXES`), descobertos pelo gerador (mesma chave ⇒ mesmo conteúdo, conferido em todas as combinações).
 * Respostas livres (nome, “o que tem em casa”, categorias, horas, dia) entram por SENTINELAS trocadas
 * aqui, escapadas para HTML.
 */
import { caminho, type DaniAnswers } from "./quiz.ts";
import { currentGoal, naoAp, shopOpen } from "./motor.ts";

/* ---------------- tipos do arquivo gerado ---------------- */

/** Quadro do “Quero o passo a passo”: [chave do print | null, legenda, círculo [x,y,l,a] em %, largura máx. px]. */
export type DaniGuideFrame = [string | null, string, (number[] | null)?, (number | null)?];
export interface DaniGuide {
  t: DaniGuideFrame[];
  cel?: true;
  link?: [string, string];
}
export interface DaniStep {
  /** Título do passo (HTML do protótipo). */
  t: string;
  /** Descrição (HTML do protótipo). */
  d: string;
  g?: DaniGuide;
  rules?: true;
  ok?: true;
  fiz?: true;
  ent?: true;
  /** Conteúdo extra do passo (HTML). */
  h?: string;
  /** Passo de formato: conteúdo de “Quero fazer esse formato” (HTML). */
  exp?: string;
  go?: [string, string];
}
export interface DaniCardModel {
  id: string;
  /** Título (texto puro; o protótipo escapa). */
  t: string;
  min: number;
  goal?: string;
  /** Introdução (texto puro; o protótipo escapa). */
  intro?: string;
  /** Título próprio do passo a passo (HTML). */
  cab?: string;
  extraTitle?: string;
  /** Bloco extra no estado inicial (HTML do protótipo). V1–V3/PRES não têm: usam o player/composer reais. */
  extra?: string;
  steps: DaniStep[];
  check: string[];
  /** Aulas [título, subtítulo] (spec §12.1). */
  lessons: [string, string][];
}
export interface DaniCardsFile {
  version: string;
  /** SHA-256 do protótipo de onde o arquivo foi gerado. */
  prototypeSha256: string;
  /** Eixos de variação de cada card. */
  axes: Record<string, AxisId[]>;
  /** Versões de cada card por chave de variação. */
  variants: Record<string, Record<string, DaniCardModel>>;
  /** Versão da tela de revisão “Todos os cards” do protótipo (usada só se a chave da aluna não existir). */
  fallback: Record<string, string>;
  /** Chaves das 88 imagens (IMG + PRINTS do protótipo). */
  images: string[];
  /** Guias do B03 (protótipo `GUIAS.pessoal/publica/duas`, abertos por “Quero o passo a passo”; etapa 05). */
  guides: Record<"pessoal" | "publica" | "duas", DaniGuide>;
}

/* ---------------- eixos de variação ---------------- */

const str = (v: unknown) => (typeof v === "string" ? v : "");
/** `slugOf` do protótipo. */
export const slugOf = (t: string) =>
  String(t)
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
const nameParts = (a: DaniAnswers) => str(a[1]).trim().split(/\s+/);
const cats = (a: DaniAnswers): string[] => (Array.isArray(a[17]) ? [...(a[17] as string[])] : []);

export const AXES = {
  /** Q11 = “Não quero aparecer”. */
  ap: (a: DaniAnswers) => (naoAp(a) ? "1" : "0"),
  /** Menos de 1.000 seguidores e sem “Cheguei a 1.000” (B16). */
  m: (a: DaniAnswers, k1: boolean) => (a[8] !== "1.000 ou mais" && !k1 ? "1" : "0"),
  /** TikTok Shop liberado. */
  s: (a: DaniAnswers, k1: boolean) => (shopOpen(a, k1) ? "1" : "0"),
  /** Caminho 1–4. */
  n: (a: DaniAnswers, k1: boolean) => String(caminho(a, k1)),
  /** Nome com sobrenome utilizável (B05). */
  nm: (a: DaniAnswers) => {
    const p = nameParts(a);
    return p.length > 1 && slugOf(p[p.length - 1]) ? "1" : "0";
  },
  /** Marcou categorias (Q17). */
  c: (a: DaniAnswers) => (cats(a).length ? "1" : "0"),
  /** Escreveu o que tem em casa (Q15). */
  x: (a: DaniAnswers) => (a["15x"] ? "1" : "0"),
  /** Respondeu as horas (Q18). */
  h: (a: DaniAnswers) => (a[18] ? "1" : "0"),
  /** Respondeu o dia de gravação (Q19). */
  dd: (a: DaniAnswers) => (a[19] ? "1" : "0"),
  /** Meta vigente do roteiro (B26). */
  g: (a: DaniAnswers, k1: boolean) => currentGoal(a, k1, null),
} as const;
export type AxisId = keyof typeof AXES;
export const AXIS_IDS = Object.keys(AXES) as AxisId[];

export const variantKey = (axes: readonly AxisId[], a: DaniAnswers, k1: boolean) => axes.map((x) => `${x}=${AXES[x](a, k1)}`).join("|");

/* ---------------- sentinelas das respostas livres ---------------- */

/** Valores colocados nas respostas ao gerar; trocados pelos da aluna em `resolveCard`. */
export const SENTINEL = {
  nome: "Qqnomeqq",
  sobrenome: "Qqsobreqq",
  emCasa: "Zzemcasazz",
  categoria: "Zzcategoriazz",
  horas: "Zzhoraszz",
  dia: "Zzdiazz",
} as const;

/** Respostas livres trocadas por sentinelas (gerador). Mantém os eixos iguais aos da resposta original. */
export function withSentinels(a: Record<string, unknown>): Record<string, unknown> {
  const o: Record<string, unknown> = { ...a };
  const p = nameParts(a as DaniAnswers);
  o[1] = p.length > 1 && slugOf(p[p.length - 1]) ? `${SENTINEL.nome} ${SENTINEL.sobrenome}` : SENTINEL.nome;
  if (cats(a as DaniAnswers).length) o[17] = [SENTINEL.categoria];
  if (a["15x"]) o["15x"] = SENTINEL.emCasa;
  if (a[18]) o[18] = SENTINEL.horas;
  if (a[19]) o[19] = SENTINEL.dia;
  return o;
}

const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] as string);

function fill(m: DaniCardModel, a: DaniAnswers): DaniCardModel {
  const p = nameParts(a);
  const rawText: [string, string][] = [
    [SENTINEL.emCasa, str(a["15x"])],
    [SENTINEL.categoria, cats(a).join(", ")],
    [SENTINEL.horas, str(a[18])],
    [SENTINEL.dia, str(a[19])],
  ];
  const slugs: [string, string][] = [
    [SENTINEL.nome.toLowerCase(), slugOf(p[0] || "ana")],
    [SENTINEL.sobrenome.toLowerCase(), slugOf(p.length > 1 ? p[p.length - 1] : "")],
  ];
  const sub = (s: string, html: boolean) => {
    let out = s;
    for (const [k, v] of rawText) if (out.includes(k)) out = out.split(k).join(html ? esc(v) : v);
    for (const [k, v] of slugs) if (out.includes(k)) out = out.split(k).join(v);
    return out;
  };
  const h = (s: string | undefined) => (s === undefined ? undefined : sub(s, true));
  return {
    ...m,
    t: sub(m.t, false),
    intro: m.intro === undefined ? undefined : sub(m.intro, false),
    cab: h(m.cab),
    extraTitle: h(m.extraTitle),
    extra: h(m.extra),
    check: m.check.map((c) => sub(c, true)),
    steps: m.steps.map((s) => ({ ...s, t: sub(s.t, true), d: sub(s.d, true), h: h(s.h), exp: h(s.exp) })),
  };
}

/**
 * Card na versão da aluna (respostas + “Cheguei a 1.000”). Se a combinação não existir no protótipo
 * (card que a aluna só abre por um botão-link e que o protótipo só gera para outras respostas), usa a
 * versão da tela de revisão do protótipo — exatamente o que o botão-link abre lá (`allBlocks`).
 */
export function resolveCard(file: DaniCardsFile, id: string, a: DaniAnswers, k1: boolean): { card: DaniCardModel; exact: boolean } | null {
  const vs = file.variants[id];
  if (!vs) return null;
  const key = variantKey(file.axes[id] ?? [], a, k1);
  const exact = vs[key];
  const m = exact ?? vs[file.fallback[id]];
  return m ? { card: fill(m, a), exact: !!exact } : null;
}

/* ---------------- HTML do protótipo no app ---------------- */

/**
 * Ações do protótipo que o app ainda NÃO executa (ficam visíveis e desabilitadas, sem simular nada).
 * Desde a etapa 05 (D188) as ferramentas do Anexo A funcionam; sobram só as que não aparecem nos cards
 * do app (`watch`/`publish` = player e apresentação reais; `sim`/`dayk` = código morto do protótipo).
 */
export const TOOL_ACTS = ["watch", "publish", "sim", "dayk"] as const;

/** Aviso exibido abaixo de um bloco com ação ainda não disponível no app. */
export const TOOL_PENDING = "Em breve: esta ferramenta ainda está sendo preparada no app.";
/** B18 (A.10): o protótipo diz “No app, o sistema identifica sozinho” — o app ainda não tem essa informação. */
export const MENTORADA_PENDING = "Em breve: o app ainda vai identificar sozinho se você é aluna ou mentorada.";
/** PostIQ: spec §13 “link e botão a receber da equipe” (`src/config/postiq.ts`). */
export const POSTIQ_PENDING = "Em breve: o link da PostIQ ainda vai ser enviado pela equipe.";
export const POSTIQ_PROTOTYPE_URL = "https://www.postiq.com.br";

/** Controle que o próprio protótipo marca como “Só no protótipo, para testar” (B18): nunca vai ao app. */
const PROTOTYPE_ONLY = /<p class="small muted" style="margin:8px 0 4px">Só no protótipo, para testar\. No app, o sistema identifica sozinho:<\/p><div class="pills">(?:<button class="(?:on)?" data-act="ment" data-i="\d">[^<]*<\/button>)+<\/div>/g;

/**
 * Prepara um trecho de HTML do protótipo para o app (função pura, com teste):
 * - tira o controle “Só no protótipo, para testar” (seletor aluna/mentorada — no app o sistema
 *   identifica sozinho; enquanto não houver essa informação, aviso `MENTORADA_PENDING`);
 * - ações ainda indisponíveis (`TOOL_ACTS`) → `disabled` + aviso;
 * - botão da PostIQ sem link aprovado → botão desabilitado + aviso (spec §13);
 * - o resto (texto, prints, campos, `<details>`, links externos que a Dani escreveu) fica como está.
 */
export function prepareHtml(html: string, opts: { postiqUrl?: string | null } = {}): { html: string; tool: boolean; postiq: boolean; mentorada: boolean } {
  let tool = false;
  let postiq = false;
  let mentorada = false;
  let out = html.replace(PROTOTYPE_ONLY, () => {
    mentorada = true;
    return "";
  });
  const acts = new RegExp(`<button([^>]*\\bdata-act="(?:${TOOL_ACTS.join("|")})"[^>]*)>`, "g");
  out = out.replace(acts, (_m, attrs: string) => {
    tool = true;
    return `<button${attrs} disabled aria-disabled="true">`;
  });
  out = out.replace(/<a class="btn" href="https:\/\/www\.postiq\.com\.br" target="_blank" rel="noopener" style="([^"]*)">([^<]*)<\/a>/g, (_m, style: string, label: string) => {
    if (opts.postiqUrl) return `<a class="btn" href="${esc(opts.postiqUrl)}" target="_blank" rel="noopener" style="${style}">${label}</a>`;
    postiq = true;
    return `<button type="button" class="btn" style="${style}" disabled aria-disabled="true">${label}</button>`;
  });
  return { html: out, tool, postiq, mentorada };
}

/* ---------------- navegação entre cards (A.12) ---------------- */

/** Destino de um botão-link (`criar` do protótipo): B19 vira B21 para quem não quer aparecer; sem destino = B02. */
export const linkTarget = (to: string | undefined, a: DaniAnswers) => (to === "B19" && naoAp(a) ? "B21" : to || "B02");

/** Rótulo do “Voltar” ao abrir um card por botão-link (protótipo, ação `criar`, mesma ordem dos testes). */
export function backLabel(origin: string, to: string): string {
  if (origin === "B10") return "Cadastro negado";
  if (origin === "B39") return "Linkshare";
  if (origin === "B11") return "Vitrine";
  if (origin === "B14") return "Em casa";
  if (origin === "B32" || origin === "B33") return "Auditoria";
  if (to === "B23") return "1.000 seguidores";
  if (origin === "B35") return "O que você sabe";
  if (origin === "B09") return "Cadastro";
  return "Conferir conta";
}

/** Rótulo do botão de conclusão (protótipo `renderCard`). */
export function finishLabel(done: boolean, allChecked: boolean): string {
  return done ? "Feito ✓ Ir para a próxima" : allChecked ? "Já fiz ✓" : "Marque o checklist acima";
}

/** Rótulo do botão de um passo (protótipo `tarefa`). */
export function stepButtonLabel(s: Pick<DaniStep, "ent" | "ok">, done: boolean): string {
  return s.ent ? (done ? "Entendi ✓" : "Entendi") : s.ok ? (done ? "OK ✓" : "OK") : done ? "Feito ✓" : "Já fiz";
}

/** Passo com botões (`tarefa`) ou só texto (item lateral), como no protótipo. */
export const isTaskStep = (s: DaniStep) => !!(s.g || s.rules || s.ok || s.fiz);

/** Título do bloco de aulas (B18 tem nome próprio) e sufixo do subtítulo. */
export const lessonsTitle = (id: string) => (id === "B18" ? "Como ser parceira" : "Aula sobre este assunto");
export const lessonSub = (id: string, sub: string) => `${sub}${id === "B18" || id === "B22" ? "" : " · assista se quiser"}`;

/** Aviso do topo (spec §7.3, protótipo `AVISOS`): só sem o Shop liberado. */
export const AVISOS: Readonly<Record<string, string>> = {
  B12: "O carrinho laranja só entra nos seus vídeos a partir de 1.000 seguidores. Aprenda agora o passo a passo para usar quando chegar lá.",
};

/** Imagem pública de um print (`public/jornada-dani/{chave}.jpg`, bytes de `MVF_REDESIGN_DANI/assets/`). */
export const imageUrl = (key: string) => `/jornada-dani/${key}.jpg`;

/** Posição do card na fase e próximo card pendente (protótipo `renderCard`: `stg`, `pos`, `nx`). */
export function cardPosition<T extends { id: string; st: number }>(list: readonly T[], id: string, st: number, done: Readonly<Record<string, unknown>>) {
  const stg = list.filter((x) => x.st === st);
  const idx = list.findIndex((x) => x.st === st && x.id === id);
  return { pos: stg.findIndex((x) => x.id === id), count: stg.length, next: list.slice(idx + 1).find((x) => !done[x.id]) ?? null };
}
