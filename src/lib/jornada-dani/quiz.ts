/**
 * Quiz da jornada da Dani (D184/D185) — cópia LITERAL de `QS`, `BLOCKS`, `caminho`, `visible`,
 * `valid` e das dicas do protótipo (`MVF_REDESIGN_DANI/prototipo-plano-mvf.html`; spec §3 e §14).
 * Puro (sem React, sem rede, sem relógio). IDs = números originais da Dani (nunca renomear).
 * Nada aqui é a triagem SCALE antiga: mesmo número NÃO significa mesma pergunta (D185).
 */

export const DANI_QUIZ_VERSION = "dani-quiz-1";

export const BLOCKS = ["Sobre você", "Seu momento", "Seu perfil", "Produtos", "Sua rotina e meta"] as const;

export type QuestionType = "text" | "tel" | "long" | "one" | "many";

/** Respostas como no protótipo: chave = id da pergunta (e `15x` para o campo extra da Q15). */
export type DaniAnswers = Readonly<Record<string, string | readonly string[] | undefined>>;

export interface DaniQuestion {
  id: number;
  /** Índice do bloco em `BLOCKS`. */
  b: number;
  type: QuestionType;
  t: string;
  h?: string;
  ph?: string;
  o?: readonly string[];
  max?: number;
  /** Opção que abre o campo extra (Q15 “Sim”). */
  more?: string;
  moreph?: string;
  show?: (a: DaniAnswers) => boolean;
  tip?: (v: DaniAnswers[string]) => string;
}

/** No protótipo `noIA` é sempre verdadeiro (Q15 e Q17 aparecem para todas). */
const noIA: (a: DaniAnswers) => boolean = () => true;

/** 1 crescer · 2 ativar o Shop · 3 primeira venda · 4 auditar e vender mais (spec §3.3, literal). */
export function caminho(a: DaniAnswers, k?: boolean): 1 | 2 | 3 | 4 {
  if (a[7] !== "Sim" || a[8] !== "1.000 ou mais") return k ? 2 : 1;
  if (a[9] !== "Sim") return 2;
  return a[13] === "Sim" && (a[10] === "Postei e não vendi" || a[10] === "Já vendi") ? 4 : 3;
}

export const QS: readonly DaniQuestion[] = [
  { id: 1, b: 0, type: "text", t: "Como podemos te chamar?", h: "Vamos usar o seu nome no app e no seu plano.", ph: "Seu primeiro nome ou apelido" },
  { id: 2, b: 0, type: "one", t: "Você mora no Brasil?", o: ["Sim", "Não"], tip: (v) => (v === "Não" ? "Seu plano começa com o passo a passo da VPN" : "") },
  { id: 3, b: 0, type: "tel", t: "Qual é o seu número de WhatsApp?", ph: "(00) 00000-0000" },
  { id: 4, b: 0, type: "one", t: "Atualmente você é CLT, autônoma ou se dedica só à internet?", o: ["CLT", "Autônoma", "Me dedico só à internet"] },
  {
    id: 5,
    b: 0,
    type: "one",
    t: "Qual é, mais ou menos, a sua renda mensal hoje?",
    o: ["Não possuo renda no momento", "Até R$ 1.500", "De R$ 1.501 a R$ 2.500", "De R$ 2.501 a R$ 3.500", "De R$ 3.501 a R$ 5.000", "Acima de R$ 5.000"],
  },
  { id: 6, b: 0, type: "long", t: "Qual é o seu principal objetivo ao entrar no TikTok Shop?", ph: "Escreva do seu jeito" },
  { id: 7, b: 1, type: "one", t: "Você já tem conta no TikTok?", o: ["Sim", "Não"], tip: (v) => (v === "Não" ? "Seu plano começa criando a sua conta do jeito certo" : "") },
  {
    id: 8,
    b: 1,
    type: "one",
    t: "Quantos seguidores você tem?",
    o: ["0 a 999", "1.000 ou mais"],
    show: (a) => a[7] === "Sim",
    tip: (v) => (v === "0 a 999" ? "Sua vitrine aparece quando chegar a 1.000 seguidores" : ""),
  },
  { id: 9, b: 1, type: "one", t: "Seu TikTok Shop está ativo?", o: ["Sim", "Ainda não", "Pedi e não fui aprovada"], show: (a) => a[7] === "Sim" && a[8] === "1.000 ou mais" },
  { id: 13, b: 1, type: "one", t: "Você já tem produtos na vitrine?", o: ["Sim", "Ainda não"], show: (a) => caminho(a) >= 3 },
  {
    id: 10,
    b: 1,
    type: "one",
    t: "Você já está tentando vender?",
    o: ["Ainda não postei vídeo de produto", "Postei e não vendi", "Já vendi"],
    show: (a) => caminho(a) >= 3 && a[13] === "Sim",
  },
  {
    id: 22,
    b: 1,
    type: "one",
    t: "Quanto você ganha de comissão por mês hoje?",
    o: ["Nada ainda", "Até R$ 500", "De R$ 500 a 3 mil", "De R$ 3 a 10 mil", "Acima de R$ 10 mil"],
    show: (a) => caminho(a) === 4 && a[10] === "Já vendi",
  },
  {
    id: 11,
    b: 2,
    type: "one",
    t: "Você quer aparecer nos vídeos?",
    h: "Se quiser aparecer, você recebe os formatos Falado, Terceira pessoa e B-roll. Se não quiser, recebe Terceira pessoa, B-roll e o vídeo de IA pronto.",
    o: ["Sim, quero aparecer", "Não quero aparecer"],
  },
  { id: 15, b: 3, type: "one", t: "Tem em casa produtos comprados no TikTok que pode usar para vender?", o: ["Sim", "Não"], more: "Sim", moreph: "Quais produtos?", show: noIA },
  {
    id: 17,
    b: 3,
    type: "many",
    max: 3,
    t: "Quais categorias combinam com você?",
    h: "Escolha até 3.",
    o: ["Beleza", "Casa", "Moda", "Saúde", "Cosméticos", "Maquiagem", "Skincare", "Bebê", "Pet", "Outras"],
    show: noIA,
  },
  { id: 18, b: 4, type: "one", t: "Quantas horas por semana você pode produzir?", o: ["1 a 2 horas", "3 horas", "4 a 6 horas", "Mais de 6 horas"] },
  { id: 19, b: 4, type: "one", t: "Qual o melhor dia para produzir?", o: ["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado", "Domingo"] },
  {
    id: 20,
    b: 4,
    type: "many",
    t: "Qual é a sua maior trava hoje?",
    h: "Pode marcar mais de uma.",
    o: ["Vergonha", "Não sei o que falar", "Não sei escolher produto", "Falta de tempo", "Não sei editar", "Postei e não vendi"],
  },
  {
    id: 21,
    b: 4,
    type: "one",
    t: "Qual é a sua meta para os próximos 30 dias?",
    o: ["Tenho 1.000 seguidores e quero fazer minha primeira venda", "Vendi pouco e quero achar meu produto campeão", "Quero escalar mais ainda minhas vendas"],
    show: (a) => caminho(a) > 1,
  },
];

/** Q3, Q4, Q5, Q6 e Q22: ficam para o time comercial e NÃO mudam o plano (spec §3.2 e §13). */
export const TEAM_ONLY_IDS: readonly number[] = [3, 4, 5, 6, 22];

/** Limites dos campos (atributos `maxlength` do protótipo). */
export const MAXLEN = { text: 40, tel: 40, long: 280, more: 120 } as const;

/** Textos da primeira tela (renderHello do protótipo), literais. */
export const HELLO = {
  saved: "Salvo na sua conta",
  title: ["Oi, senhora! Vamos montar o ", "seu plano", "."] as const,
  lead: "Responda algumas perguntas rápidas e receba um passo a passo só seu. Depois é só aplicar.",
  chips: ["Uma pergunta por vez", "Cerca de 2 minutos", "Ajuste depois"] as const,
  eyebrow: "Para começar",
  question: "Como você quer ser chamada?",
  peekLocked: { title: "Seu plano personalizado", sub: "Responda para destravar" },
  peekOpen: { title: (nome: string) => `Plano da ${nome}`, sub: "Pronto para ser montado. Falta responder." },
  peekItems: ["Preparar sua conta", "Escolher seus produtos", "Gravar seu primeiro vídeo"] as const,
  note: "Digite seu nome para continuar",
} as const;

export const CONTINUE = "Continuar";
export const BACK = "Voltar";
/** Avanço automático da escolha única (ms). */
export const AUTO_ADVANCE_MS = 320;

export const getQuestion = (id: number) => QS.find((q) => q.id === id);

export const visible = (a: DaniAnswers): DaniQuestion[] => QS.filter((q) => !q.show || q.show(a));

const str = (v: DaniAnswers[string]) => (typeof v === "string" ? v : "");

export function valid(q: DaniQuestion, a: DaniAnswers): boolean {
  const v = a[q.id];
  if (q.type === "many") return Array.isArray(v) && v.length > 0;
  if (q.type === "tel") return str(v).replace(/\D/g, "").length >= 10;
  if (q.more && v === q.more) return !!str(a[`${q.id}x`]).trim();
  return !!str(v).trim();
}

/** Precisa do botão Continuar? (escolha única avança sozinha, exceto quando abre o campo extra). */
export const needsButton = (q: DaniQuestion, a: DaniAnswers) => q.type !== "one" || (!!q.more && a[q.id] === q.more);

/** Largura (0–100) de cada um dos 5 segmentos: só perguntas visíveis contam. */
export function segments(list: readonly DaniQuestion[], qi: number): number[] {
  return BLOCKS.map((_, i) => {
    const all = list.filter((x) => x.b === i);
    const done = all.filter((x) => list.indexOf(x) < qi).length;
    return all.length ? (done / all.length) * 100 : 0;
  });
}

export const tipFor = (q: DaniQuestion, a: DaniAnswers) => (q.tip ? q.tip(a[q.id]) : "");

/** Toque numa opção de “várias”: alterna; acima do limite devolve o aviso “Escolha até N”. */
export function toggleMany(q: DaniQuestion, current: DaniAnswers[string], value: string): { value: string[]; toast?: string } {
  const arr = Array.isArray(current) ? [...current] : [];
  const i = arr.indexOf(value);
  if (i > -1) arr.splice(i, 1);
  else if (q.max && arr.length >= q.max) return { value: arr, toast: `Escolha até ${q.max}` };
  else arr.push(value);
  return { value: arr };
}

/** Nome digitado (Q1), sem espaços repetidos — usado no “Plano da {nome}”. */
export const peekName = (a: DaniAnswers) => str(a[1]).replace(/\s+/g, " ").trim();
/** `name_()` do protótipo. */
export const nameOf = (a: DaniAnswers) => str(a[1]).trim();

/** Todas as perguntas visíveis respondidas de forma válida? */
export const isComplete = (a: DaniAnswers) => visible(a).every((q) => valid(q, a));

/* ------------------------------------------------------------------ */
/* Validação no SERVIDOR (o navegador manda intenção; nada é confiado) */
/* ------------------------------------------------------------------ */

const KEY_RE = /^(?:[1-9]|1[0-9]|2[0-2])x?$/;

/**
 * Limpa respostas vindas do navegador: só chaves e tipos conhecidos, opções existentes, limites
 * do protótipo. Desconhecido é descartado (nunca convertido). Não decide visibilidade.
 */
export function parseAnswers(raw: unknown): Record<string, string | string[]> | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const out: Record<string, string | string[]> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (!KEY_RE.test(k)) return null;
    const extra = k.endsWith("x");
    const q = getQuestion(Number(extra ? k.slice(0, -1) : k));
    if (!q) return null;
    if (extra) {
      if (!q.more || typeof v !== "string" || v.length > MAXLEN.more) return null;
      out[k] = v;
    } else if (q.type === "many") {
      if (!Array.isArray(v) || v.some((x) => typeof x !== "string" || !q.o!.includes(x)) || new Set(v).size !== v.length) return null;
      if (q.max && v.length > q.max) return null;
      out[k] = v as string[];
    } else if (q.type === "one") {
      if (typeof v !== "string" || !q.o!.includes(v)) return null;
      out[k] = v;
    } else {
      if (typeof v !== "string" || v.length > MAXLEN[q.type]) return null;
      out[k] = v;
    }
  }
  return out;
}

/** Respostas que só a equipe vê (Q3–Q6, Q22), separadas das que alimentam o plano. */
export function splitTeam(a: DaniAnswers): { plan: Record<string, string | string[]>; team: Record<string, string | string[]> } {
  const plan: Record<string, string | string[]> = {};
  const team: Record<string, string | string[]> = {};
  for (const [k, v] of Object.entries(a)) {
    if (v === undefined) continue;
    const id = Number(k.replace(/x$/, ""));
    (TEAM_ONLY_IDS.includes(id) ? team : plan)[k] = Array.isArray(v) ? [...v] : (v as string);
  }
  return { plan, team };
}
