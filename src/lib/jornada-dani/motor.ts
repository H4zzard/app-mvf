/**
 * Motor do plano da Dani (spec §3.3 e §9; protótipo `blocks()`, `PLANO`, `nextStep`, `renderMap`).
 * PURO e determinístico: sem React, rede, relógio ou IA. Mesmas respostas + mesmo estado = mesmo plano.
 * Imports relativos `.ts` (usado por testes e pelo servidor).
 *
 * Como o protótipo monta o plano (e este motor reproduz, linha a linha):
 * 1. Caminho 1–4 por `caminho(respostas, cheguei1000)` (spec §9.1).
 * 2. Lista `PLANO[caminho]` (`id:fase`, na ordem) + acréscimos:
 *    (a) “Cheguei a 1.000” põe B02–B06, B07, B37 NA FRENTE;
 *    (b) Q9 = “Pedi e não fui aprovada” acrescenta B02, B04, B05, B06, B07, B37, B39, B09 no fim;
 *    (c) Q9 = “Ainda não” (com conta) acrescenta B03 no fim.
 * 3. Cada card só entra se estiver nessa lista (exceto V1–V3, PRES e B01) E passar a sua condição
 *    (B01 Q2 = Não; B02 sem conta ou não aprovada, senão B03; B10 não aprovada; B11/B32 por Q13 no
 *    caminho 3; B14 Q15 = Sim; B15/B22 só “Não quero aparecer”; B19 nunca com “Não quero aparecer”).
 * 4. Fase = a da lista (o `id:fase`); ordem = fase e, dentro dela, a posição na lista (1ª ocorrência).
 *
 * Divergências com a tabela 9.2 / §6 estão em `DIVERGENCIAS_DANI` (vale o protótipo; avisar a Dani).
 */
import { caminho, type DaniAnswers } from "./quiz.ts";

export const DANI_MOTOR_VERSION = "dani-motor-1";

/** Fases do mapa (protótipo `STAGES`), na ordem; o índice é o número da fase. */
export const STAGES = [
  "Antes de tudo",
  "Conta e perfil",
  "Crescimento",
  "TikTok Shop",
  "Produto",
  "Conteúdo",
  "Métricas",
  "Rotina",
  "Meta",
  "Informações e ferramentas úteis",
] as const;

/** Nomes dos caminhos (protótipo `NOMES`). */
export const NOMES: Record<1 | 2 | 3 | 4, string> = { 1: "Crescer o perfil", 2: "Ativar o TikTok Shop", 3: "Primeira venda", 4: "Auditar e vender mais" };

/** Cards de cada caminho, na ordem: id:etapa (cópia literal do protótipo, spec §9.4). */
export const PLANO: Record<1 | 2 | 3 | 4, string> = {
  1: "B02:1 B03:1 B04:1 B05:1 B06:1 B07:2 B37:2 B09:3 B10:3 B39:3 B31:3 B13:4 B14:4 B15:4 B16:4 B18:4 B28:5 B22:5 B21:5 B19:5 B40:5 B41:5 B12:5 B29:6 B23:7 B36:7 B24:7 B26:8 B42:9 B38:9",
  2: "B09:3 B10:3 B31:3 B13:4 B11:4 B14:4 B15:4 B16:4 B18:4 B28:5 B22:5 B21:5 B19:5 B40:5 B41:5 B12:5 B29:6 B23:7 B36:7 B24:7 B26:8 B42:9 B38:9",
  3: "B35:3 B31:3 B13:4 B11:4 B32:4 B33:4 B14:4 B15:4 B16:4 B18:4 B28:5 B22:5 B21:5 B19:5 B40:5 B41:5 B12:5 B29:6 B23:7 B36:7 B24:7 B26:8 B42:9 B38:9",
  4: "B35:3 B31:3 B13:4 B15:4 B32:4 B33:4 B18:4 B28:5 B22:5 B21:5 B19:5 B40:5 B23:7 B36:7 B41:5 B12:5 B29:6 B24:7 B26:8 B42:9 B38:9",
};

export const parsePlano = (n: 1 | 2 | 3 | 4): [string, number][] => PLANO[n].split(" ").map((x) => {
  const [id, st] = x.split(":");
  return [id, Number(st)];
});

/** Metas longas: não contam como próxima etapa (protótipo `METAS`). */
export const METAS: readonly string[] = ["B07", "B37"];

/** Os 39 cards (spec §11), com os IDs ORIGINAIS: nunca renumerar nem preencher lacunas. */
export const CARD_IDS = [
  "V1", "V2", "V3", "PRES", "B01", "B02", "B03", "B04", "B05", "B06", "B07", "B37", "B09", "B10", "B31", "B35", "B39",
  "B11", "B13", "B14", "B15", "B16", "B18", "B32", "B33", "B12", "B19", "B21", "B22", "B28", "B40", "B41", "B29",
  "B23", "B24", "B36", "B26", "B38", "B42",
] as const;
export type DaniCardId = (typeof CARD_IDS)[number];

/** Só abrem pelas boas-vindas (término real do vídeo / publicação), nunca por “Já fiz” genérico. */
export const WELCOME_CARD_IDS: readonly DaniCardId[] = ["V1", "V2", "V3", "PRES"];

/**
 * Metadados do mapa (título, tempo, meta) — cópia literal do protótipo (`add(id, fase, título, {min, goal})`).
 * `phase` = fase da spec §11. Conteúdo do card (passos, checklist, ferramentas) é da etapa 04.
 */
export interface DaniCardMeta {
  id: DaniCardId;
  phase: number;
  title: string;
  /** Minutos (protótipo `min`; padrão 10). */
  min: number;
  /** Meta exibida no lugar dos minutos (protótipo `goal`). */
  goal?: string;
}

const M = (id: DaniCardId, phase: number, title: string, min = 10, goal?: string): DaniCardMeta => ({ id, phase, title, min, ...(goal ? { goal } : {}) });

export const CARD_META: Record<DaniCardId, DaniCardMeta> = {
  V1: M("V1", 0, "Assista: Como funciona o seu app 🎥", 3),
  V2: M("V2", 0, "Assista: Tribo das senhoras 🎥", 3),
  V3: M("V3", 0, "Assista: Como se tornar uma senhora 🎥", 3),
  PRES: M("PRES", 0, "Se apresente na tribo 💗", 5),
  B01: M("B01", 0, "Ligue a VPN para vender no Brasil 🌎"),
  B02: M("B02", 1, "Crie a conta do jeito certo", 20),
  B03: M("B03", 1, "Confira a conta que você já tem"),
  B04: M("B04", 1, "Coloque a foto de perfil certa 📸"),
  B05: M("B05", 1, "Escolha seu nome e @"),
  B06: M("B06", 1, "Crie sua bio magnética ✨"),
  B07: M("B07", 2, "Chegue a 1.000 seguidores e libere sua vitrine 🚀", 15, "Meta: 7 dias"),
  B37: M("B37", 2, "Meu diário rumo aos 1.000 ✅", 10, "Todos os dias"),
  B09: M("B09", 3, "Faça seu cadastro de afiliada", 20),
  B10: M("B10", 3, "Resolva o cadastro não aprovado"),
  B31: M("B31", 3, "Conheça o painel de creator e o saque 💰"),
  B35: M("B35", 3, "O que você já sabe fazer?", 5),
  B39: M("B39", 3, "Ganhe comissões com o Linkshare antes dos 1.000 seguidores 🔗"),
  B11: M("B11", 4, "Monte sua vitrine 🛒"),
  B13: M("B13", 4, "Escolha o produto campeão 🏆"),
  B14: M("B14", 4, "Audite os produtos que você tem em casa 🏠"),
  B15: M("B15", 4, "Escolha o produto campeão para seu vídeo com IA 👗"),
  // Título muda com Q8 (ver `b16Title`); este é o da spec §11.
  B16: M("B16", 4, "Comprar ou pedir amostra 📦"),
  B18: M("B18", 4, "Conheça a NUMI e ganhe mais comissão como parceira 🩷", 5),
  B32: M("B32", 4, "Auditoria da sua vitrine 🔍", 15),
  B33: M("B33", 4, "Auditoria do seu produto 🔍"),
  B12: M("B12", 5, "Como colocar o link do produto no seu vídeo 🛒"),
  B19: M("B19", 5, "Formato: Falado 🗣️", 20),
  B21: M("B21", 5, "Formato: em terceira pessoa 🤲"),
  B22: M("B22", 5, "Formato: avatar de IA 🤖"),
  B28: M("B28", 5, "Proteja sua conta de punição 🛡️"),
  B40: M("B40", 5, "Formato: B-roll e POV 🎞️", 20),
  B41: M("B41", 5, "Método de multiplicação de vídeos 🎬", 30),
  B29: M("B29", 6, "Descubra onde está o erro 🔎"),
  B23: M("B23", 7, "Sua rotina 30-30-30 ⏱️"),
  B24: M("B24", 7, "Responda comentários que vendem 💬"),
  B36: M("B36", 7, "Revisão de métricas da semana 📅", 20, "1 vez por semana"),
  B26: M("B26", 8, "Seu roteiro de 30 dias 🗓️"),
  B38: M("B38", 9, "Edição de vídeo ✂️"),
  B42: M("B42", 9, "Tomou punição? Veja o que fazer 🚨"),
};

/* ---------------- condições (protótipo) ---------------- */

/** Shop liberado no plano (protótipo `shopOpen`): tocou “Cheguei a 1.000” ou tem conta com 1.000+. */
export const shopOpen = (a: DaniAnswers, k1: boolean) => k1 || (a[7] === "Sim" && a[8] === "1.000 ou mais");
/** “Não quero aparecer” (protótipo `naoAp`). */
export const naoAp = (a: DaniAnswers) => a[11] === "Não quero aparecer";
/** Sem conta no TikTok (protótipo `noAccount`). */
export const noAccount = (a: DaniAnswers) => a[7] === "Não";
/** Protótipo: `isIA()` é sempre falso (o caminho “100% IA” não existe mais como pergunta). */
const isIA = (): boolean => false;
/** B16: abaixo de 1.000 (e sem “Cheguei a 1.000”) só comprar. */
export const b16Title = (a: DaniAnswers, k1: boolean) => (a[8] !== "1.000 ou mais" && !k1 ? "Compre o seu produto 📦" : "Comprar ou pedir amostra 📦");

/** Um card do plano calculado. `st` = fase; `ord` = posição na lista do caminho (-1 = base). */
export interface DaniPlanCard {
  id: DaniCardId;
  st: number;
  t: string;
  min: number;
  goal?: string;
  /** “Importante para você” (B29 quando Q10 = “Postei e não vendi”). */
  hot?: boolean;
  /** “Revisão opcional” (nenhum card do protótipo usa hoje; mantido pelo critério da próxima etapa). */
  opt?: boolean;
  ord: number;
}

/** Plano da aluna (protótipo `blocks()`), ordenado por fase e posição. */
export function buildDaniPlan(a: DaniAnswers, k1 = false): DaniPlanCard[] {
  const ia = isIA();
  const n = caminho(a, k1);
  const want = parsePlano(n);
  if (k1) want.unshift(...(["B02", "B03", "B04", "B05", "B06"] as const).map((i): [string, number] => [i, 1]), ["B07", 2], ["B37", 2]);
  if (a[9] === "Pedi e não fui aprovada") want.push(["B02", 1], ["B04", 1], ["B05", 1], ["B06", 1], ["B07", 2], ["B37", 2], ["B39", 3], ["B09", 3]);
  if (a[9] === "Ainda não" && !noAccount(a)) want.push(["B03", 1]);
  const out: DaniPlanCard[] = [];
  const add = (id: DaniCardId, extra: Partial<DaniPlanCard> = {}) => {
    if (id === "B19" && naoAp(a)) return;
    const base = id[0] === "V" || id === "PRES" || id === "B01";
    const w = want.find((x) => x[0] === id);
    if (!base && !w) return;
    const m = CARD_META[id];
    out.push({ id, st: w ? w[1] : m.phase, t: m.title, min: m.min, ...(m.goal ? { goal: m.goal } : {}), ord: w ? want.indexOf(w) : -1, ...extra });
  };
  // Mesma ordem de chamadas do protótipo (só importa para empates de fase/posição: V1, V2, V3, PRES, B01).
  add("V1");
  add("V2");
  add("V3");
  add("PRES");
  if (a[2] === "Não") add("B01");
  if (noAccount(a) || a[9] === "Pedi e não fui aprovada") add("B02");
  else add("B03");
  add("B04");
  add("B05");
  add("B06");
  add("B07");
  add("B09");
  if (a[9] === "Pedi e não fui aprovada") add("B10");
  if (n !== 3 || a[13] !== "Sim") add("B11");
  add("B13");
  if (naoAp(a)) add("B15");
  if (!ia) {
    if (a[15] === "Sim") add("B14");
    add("B16", { t: b16Title(a, k1) });
  }
  add("B18");
  if (naoAp(a)) add("B22");
  add("B21");
  add("B19");
  add("B40");
  add("B12");
  add("B41");
  add("B23");
  add("B24");
  add("B26");
  add("B28");
  add("B42");
  add("B29", { hot: a[10] === "Postei e não vendi" });
  add("B39");
  add("B31");
  add("B35");
  if (n !== 3 || a[13] === "Sim") add("B32");
  add("B33");
  add("B37");
  add("B38");
  add("B36");
  return out.sort((x, y) => x.st - y.st || x.ord - y.ord);
}

/* ---------------- progresso no mapa (protótipo `nextStep`/`renderMap`) ---------------- */

/** O que o mapa precisa saber do progresso: feitos e adiados por ID estável. */
export interface DaniMapProgress {
  done: Readonly<Record<string, unknown>>;
  later: Readonly<Record<string, unknown>>;
}

const isDone = (p: DaniMapProgress, id: string) => !!p.done[id];

/**
 * Próxima etapa (protótipo `nextStep`): o primeiro card não feito que não está adiado, não é opcional,
 * não é meta longa (B07/B37) e não é o B12 antes do Shop liberado; se não houver, o primeiro não feito.
 * Nada é bloqueado (`locked()` do protótipo é sempre falso). `null` = plano concluído.
 */
export function nextStep(list: readonly DaniPlanCard[], p: DaniMapProgress, shop: boolean): DaniPlanCard | null {
  const open = list.filter((b) => !isDone(p, b.id));
  return open.find((b) => !p.later[b.id] && !b.opt && !METAS.includes(b.id) && !(b.id === "B12" && !shop)) ?? open[0] ?? null;
}

/** % de cards concluídos (anel do cabeçalho; protótipo `Math.round(done/total*100)`). */
export function progressPct(list: readonly DaniPlanCard[], p: DaniMapProgress): number {
  if (!list.length) return 0;
  return Math.round((list.filter((b) => isDone(p, b.id)).length / list.length) * 100);
}

/** Legenda da linha do card no mapa (protótipo, sem o cadeado que não existe mais). */
export function rowSub(b: DaniPlanCard, p: DaniMapProgress): string {
  if (isDone(p, b.id)) return "Feito · toque para rever";
  if (p.later[b.id]) return "Para depois";
  if (b.opt) return "Revisão opcional";
  if (b.hot) return "Importante para você";
  return b.goal || `${b.min} min`;
}

export interface DaniPhaseView {
  index: number;
  name: string;
  cards: DaniPlanCard[];
  done: number;
  /** Todos os cards da fase feitos (selo vira check). */
  complete: boolean;
  /** Fase da próxima etapa (abre sozinha e ganha a borda). */
  current: boolean;
}

/** Fases do mapa com cards (fases vazias somem). Fase atual = a da próxima etapa; sem próxima, a 9. */
export function phaseViews(list: readonly DaniPlanCard[], p: DaniMapProgress, next: DaniPlanCard | null): DaniPhaseView[] {
  const curSt = next ? next.st : 9;
  const out: DaniPhaseView[] = [];
  STAGES.forEach((name, index) => {
    const cards = list.filter((b) => b.st === index);
    if (!cards.length) return;
    const done = cards.filter((b) => isDone(p, b.id)).length;
    out.push({ index, name, cards, done, complete: done === cards.length, current: index === curSt });
  });
  return out;
}

/* ---------------- contratos das próximas etapas (sem tela nesta etapa) ---------------- */

/** Perguntas da tela “Mudei de fase” (protótipo `renderFase`: ids 7, 8, 9, 13, 10, 21, 11). Etapa 05. */
export const PHASE_QUESTION_IDS: readonly number[] = [7, 8, 9, 13, 10, 21, 11];

/** Resultado do recálculo (protótipo `fasesave`): títulos que entraram e saíram. Nunca mexe em progresso. */
export function planDiff(before: readonly Pick<DaniPlanCard, "id" | "t">[], after: readonly Pick<DaniPlanCard, "id" | "t">[]) {
  return {
    novos: after.filter((n) => !before.some((o) => o.id === n.id)).map((n) => n.t),
    saiu: before.filter((o) => !after.some((n) => n.id === o.id)).map((o) => o.t),
  };
}

/** Meta do B26 (protótipo `GOAL1K`/`OPTS`): opções de “Mudar minha meta” por caminho. Etapa 05. */
export const GOAL1K = "Ativar o TikTok Shop e chegar a 1.000 seguidores";
export function goalOptions(n: 1 | 2 | 3 | 4): string[] {
  return n === 1
    ? [GOAL1K, "Tenho 1.000 seguidores e quero fazer minha primeira venda"]
    : ["Tenho 1.000 seguidores e quero fazer minha primeira venda", "Vendi pouco e quero achar meu produto campeão", "Quero escalar mais ainda minhas vendas"];
}
/** Meta vigente: a escolhida (se válida para o caminho) ou a da Q21 (caminho 1 = GOAL1K). */
export function currentGoal(a: DaniAnswers, k1: boolean, chosen: string | null): string {
  const n = caminho(a, k1);
  if (chosen && goalOptions(n).includes(chosen)) return chosen;
  return n === 1 ? GOAL1K : typeof a[21] === "string" && a[21] ? a[21] : "Tenho 1.000 seguidores e quero fazer minha primeira venda";
}

/* ---------------- perfis (spec §9.1) ---------------- */

/** Perfil 1–10 da spec §9.1 (só para leitura/prévia; o motor decide pelas condições, não pelo perfil). */
export function profileOf(a: DaniAnswers): number | null {
  if (a[7] === "Não") return a[2] === "Não" ? 3 : 1;
  if (a[7] !== "Sim") return null;
  if (a[8] === "0 a 999") return 2;
  if (a[8] !== "1.000 ou mais") return null;
  if (a[9] === "Ainda não") return 4;
  if (a[9] === "Pedi e não fui aprovada") return 5;
  if (a[9] !== "Sim") return null;
  if (a[13] === "Ainda não") return 6;
  if (a[13] !== "Sim") return null;
  if (a[10] === "Ainda não postei vídeo de produto") return 7;
  if (a[10] === "Postei e não vendi") return 8;
  if (a[10] !== "Já vendi") return null;
  if (a[21] === "Vendi pouco e quero achar meu produto campeão") return 9;
  if (a[21] === "Quero escalar mais ainda minhas vendas") return 10;
  return null;
}

/**
 * Divergências entre a descrição (tabela 9.2 / §6) e o protótipo. Regra da entrega: vale o protótipo
 * e a Dani é avisada; nenhuma foi “corrigida” por conta própria. Há teste que confere esta lista.
 */
export const DIVERGENCIAS_DANI = [
  {
    id: "perfil-8-b13",
    onde: "Tabela 9.2 / §11 (B13) × PLANO[4] do protótipo",
    descricao:
      "A tabela 9.2 tira “Escolha o produto campeão” (B13) do perfil 8, mas a lista do caminho 4 do protótipo inclui o B13 sem condição. O próprio plano-por-perfil.html põe isso em “Para você decidir”. O app segue o protótipo (B13 aparece no perfil 8).",
  },
  {
    id: "ordem-tiktok-shop",
    onde: "Tabela 9.2 (fase TikTok Shop) × PLANO[1]/[3]/[4] e acréscimo (b)",
    descricao:
      "A tabela mostra B39 (Linkshare) antes de B09, B10 e B31, e B31 antes de B35. No protótipo, B39 vem depois de B09 (perfis 1–3) e depois de B31 (perfil 5, onde entra pelo acréscimo), e B35 vem antes de B31 (perfis 6–10). O app segue a ordem do protótipo.",
  },
  {
    id: "ordem-produto",
    onde: "Tabela 9.2 (fase Produto) × PLANO[2]/[3]/[4]",
    descricao:
      "A tabela mostra B11, B32 e B33 antes do B13. No protótipo, o B13 vem primeiro na fase Produto. O app segue a ordem do protótipo.",
  },
  {
    id: "cheguei-1000-feitos",
    onde: "§6 (botão “Cheguei a 1.000 seguidores”) × handler `k1` do protótipo",
    descricao:
      "A §6 diz que B02–B06, B07 e B37 entram “já marcados como concluídos de acordo com as respostas”. O protótipo marca como feito só o B07; os outros entram pendentes. O app segue o protótipo.",
  },
  {
    id: "b29-importante",
    onde: "§6 (“B29 quando a trava é Postei e não vendi”) × protótipo",
    descricao:
      "A §6 liga o “Importante para você” do B29 à trava (Q20). O protótipo usa a Q10 (“Você já está tentando vender?” = Postei e não vendi). O app segue o protótipo.",
  },
] as const;
