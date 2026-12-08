/**
 * Triagem oficial MVF SCALE — fonte ÚNICA das perguntas (Etapa 01 do roadmap final).
 *
 * Especificação: “FORMULÁRIO DE TRIAGEM – MVF SCALE_.pdf” (19 páginas). Rastreabilidade em
 * `docs/MVF_SCALE_IMPLEMENTACAO.md`.
 *
 * - IDs de pergunta e de opção são ESTÁVEIS e independentes do texto exibido (vão para o banco).
 * - `ref` é a numeração CANÔNICA (1–21) da tabela das páginas 4–5. O formulário da página 3
 *   reinicia o Bloco 5 em 15; aqui ele é 18–21.
 * - `usage: "equipe"` (perguntas 3 a 6) = salvo para a equipe, NUNCA entra no plano (p. 5).
 * - Módulo puro: sem React, sem rede, sem relógio. Imports relativos `.ts`.
 */

export const TRIAGEM_SPEC = {
  name: "FORMULÁRIO DE TRIAGEM – MVF SCALE",
  file: "FORMULÁRIO DE TRIAGEM – MVF SCALE_.pdf",
  pages: 19,
} as const;

/** Versão do formulário. Mudou pergunta/opção? Nova versão (respostas antigas continuam legíveis). */
export const TRIAGEM_VERSION = "mvf-scale-triagem-1" as const;

export type BlockId = "sobre_voce" | "seu_momento" | "seu_perfil" | "produtos" | "rotina_meta";

export const BLOCKS: readonly { id: BlockId; number: number; title: string; pdfPage: number }[] = [
  { id: "sobre_voce", number: 1, title: "Sobre você", pdfPage: 1 },
  { id: "seu_momento", number: 2, title: "Seu momento", pdfPage: 1 },
  { id: "seu_perfil", number: 3, title: "Seu perfil", pdfPage: 2 },
  { id: "produtos", number: 4, title: "Produtos", pdfPage: 3 },
  { id: "rotina_meta", number: 5, title: "Sua rotina e meta", pdfPage: 3 },
];

export type QuestionId =
  | "nome"
  | "mora_brasil"
  | "whatsapp"
  | "ocupacao"
  | "renda"
  | "objetivo"
  | "conta_afiliada"
  | "seguidores"
  | "comissao"
  | "publica"
  | "perfil_modo"
  | "conta_creator"
  | "vitrine"
  | "criterios"
  | "produtos_em_casa"
  | "comprar_amostra"
  | "categorias"
  | "horas_semana"
  | "dia_producao"
  | "trava"
  | "meta_30_dias";

/** Campos condicionais (não contam como perguntas principais). */
export type ConditionalFieldId = "aparicao" | "produtos_em_casa_quais";

export type FieldId = QuestionId | ConditionalFieldId;

export type FieldKind = "text" | "phone" | "single" | "multi";

/** equipe = só para a equipe (não muda o plano); plano = entrada do motor determinístico. */
export type FieldUsage = "equipe" | "plano";

export interface OptionDef {
  value: string;
  label: string;
}

/** Respostas cruas, por ID estável. Texto/telefone = string; múltipla = string[]. */
export type TriagemAnswers = Partial<Record<FieldId, string | string[]>>;

interface BaseField {
  id: FieldId;
  kind: FieldKind;
  usage: FieldUsage;
  /** Texto exibido. Pode mudar sem quebrar nada (o ID não muda). */
  text: string;
  helper?: string;
  /** Página do PDF onde a pergunta é definida. */
  pdfPage: number;
  /** Perguntas cujas respostas decidem se esta se aplica. */
  dependsOn: QuestionId[];
  /** Ausente = sempre se aplica. Devolve o motivo quando NÃO se aplica. */
  notApplicableWhen?: (a: TriagemAnswers) => string | null;
}

export interface TextField extends BaseField {
  kind: "text";
  maxLength: number;
  placeholder: string;
  autoComplete?: string;
}
export interface PhoneField extends BaseField {
  kind: "phone";
}
export interface SingleField extends BaseField {
  kind: "single";
  options: OptionDef[];
}
export interface MultiField extends BaseField {
  kind: "multi";
  options: OptionDef[];
  min: number;
  max: number;
}
export type FieldDef = TextField | PhoneField | SingleField | MultiField;

export type MainQuestion = FieldDef & {
  id: QuestionId;
  /** Numeração canônica (1–21). */
  ref: number;
  block: BlockId;
  /** Campos condicionais mostrados na MESMA tela. */
  followUps: ConditionalFieldId[];
};

export type ConditionalField = FieldDef & { id: ConditionalFieldId; parent: QuestionId };

/* ------------------------------------------------------------------ */
/* Condições (fonte única)                                             */
/* ------------------------------------------------------------------ */

/** Perfil 100% IA (pergunta 11). */
export const isAiProfile = (a: TriagemAnswers) => a.perfil_modo === "ia_100";

/**
 * Ainda NÃO tem conta (para pular a pergunta 13): pela existência do perfil/conta comum —
 * pergunta 12 = “Ainda não tenho conta” ou pergunta 8 = “Sem perfil” (mesma condição do B02, p. 7).
 * Não usa a situação de AFILIADA (pergunta 7): ter conta e não ser afiliada é outra coisa.
 */
export const hasNoAccount = (a: TriagemAnswers) => a.conta_creator === "sem_conta" || a.seguidores === "sem_perfil";

const AI_SKIP_REASON = "Perfil 100% IA: o caminho de produtos é o nicho de roupas (perguntas 15 a 17 puladas).";

/* ------------------------------------------------------------------ */
/* Perguntas principais (21)                                           */
/* ------------------------------------------------------------------ */

export const NAME_MAX = 40;
export const OBJECTIVE_MAX = 280;
export const PRODUCTS_AT_HOME_MAX = 300;
export const CATEGORIES_MAX = 3;

export const QUESTIONS: readonly MainQuestion[] = [
  // Bloco 1 — Sobre você (p. 1)
  {
    id: "nome",
    ref: 1,
    block: "sobre_voce",
    kind: "text",
    usage: "plano",
    text: "Como podemos te chamar?",
    helper: "Vamos usar esse nome nos textos do seu plano.",
    maxLength: NAME_MAX,
    placeholder: "Seu nome ou apelido",
    autoComplete: "given-name",
    pdfPage: 1,
    dependsOn: [],
    followUps: [],
  },
  {
    id: "mora_brasil",
    ref: 2,
    block: "sobre_voce",
    kind: "single",
    usage: "plano",
    text: "Você mora no Brasil?",
    options: [
      { value: "sim", label: "Sim" },
      { value: "nao", label: "Não" },
    ],
    pdfPage: 1,
    dependsOn: [],
    followUps: [],
  },
  {
    id: "whatsapp",
    ref: 3,
    block: "sobre_voce",
    kind: "phone",
    usage: "equipe",
    text: "Qual é o seu número de WhatsApp?",
    helper: "Com DDD. Se o número não for do Brasil, comece com + e o código do país.",
    pdfPage: 1,
    dependsOn: [],
    followUps: [],
  },
  {
    id: "ocupacao",
    ref: 4,
    block: "sobre_voce",
    kind: "multi",
    usage: "equipe",
    text: "Atualmente, você é CLT, autônoma ou se dedica exclusivamente à internet?",
    helper: "Pode marcar mais de uma.",
    options: [
      { value: "clt", label: "CLT" },
      { value: "autonoma", label: "Autônoma" },
      { value: "exclusiva_internet", label: "Dedico-me exclusivamente à internet" },
    ],
    min: 1,
    max: 3,
    pdfPage: 1,
    dependsOn: [],
    followUps: [],
  },
  {
    id: "renda",
    ref: 5,
    block: "sobre_voce",
    kind: "single",
    usage: "equipe",
    text: "Qual é aproximadamente sua faixa de renda mensal atual?",
    // Rótulos exatamente como no PDF (a sobreposição em R$ 3.500 está em validação editorial).
    options: [
      { value: "sem_renda", label: "Não possuo renda no momento" },
      { value: "ate_1500", label: "Até R$ 1.500,00" },
      { value: "de_1501_a_2500", label: "De R$ 1.501,00 a R$ 2.500,00" },
      { value: "de_2501_a_3500", label: "De R$ 2.501,00 a R$ 3.500,00" },
      { value: "de_3500_a_5000", label: "De R$ 3.500,00 a R$ 5.000,00" },
      { value: "acima_5000", label: "Acima de R$ 5.000" },
    ],
    pdfPage: 1,
    dependsOn: [],
    followUps: [],
  },
  {
    id: "objetivo",
    ref: 6,
    block: "sobre_voce",
    kind: "text",
    usage: "equipe",
    text: "Qual é o seu principal objetivo ao entrar no TikTok Shop?",
    helper: "Escreva com as suas palavras.",
    maxLength: OBJECTIVE_MAX,
    placeholder: "Seu objetivo",
    pdfPage: 1,
    dependsOn: [],
    followUps: [],
  },
  // Bloco 2 — Seu momento (p. 1)
  {
    id: "conta_afiliada",
    ref: 7,
    block: "seu_momento",
    kind: "single",
    usage: "plano",
    text: "Como está sua conta do TikTok Shop afiliado?",
    helper: "É a conta de afiliada do TikTok Shop, não a conta comum do TikTok.",
    options: [
      { value: "nao_criei", label: "Ainda não criei" },
      { value: "nao_aprovada", label: "Criei, mas não fui aprovada" },
      { value: "aprovada_sem_vendas", label: "Aprovada e sem vendas" },
      { value: "ja_vendi", label: "Já vendi" },
    ],
    pdfPage: 1,
    dependsOn: [],
    followUps: [],
  },
  {
    id: "seguidores",
    ref: 8,
    block: "seu_momento",
    kind: "single",
    usage: "plano",
    text: "Quantos seguidores você tem?",
    // “0–900” → “0–999” (Dev, p. 5). As duas últimas faixas foram normalizadas para não se
    // sobrepor; os IDs preservam os grupos do PDF (“+ de 1 mil”, “+ de 2 mil”). A confirmar.
    options: [
      { value: "sem_perfil", label: "Sem perfil" },
      { value: "de_0_a_999", label: "0–999" },
      { value: "mais_de_1_mil", label: "De 1.000 a 1.999" },
      { value: "mais_de_2_mil", label: "2.000 ou mais" },
    ],
    pdfPage: 1,
    dependsOn: [],
    followUps: [],
  },
  {
    id: "comissao",
    ref: 9,
    block: "seu_momento",
    kind: "single",
    usage: "plano",
    text: "Quanto você ganha de comissão por mês hoje?",
    helper: "Só a comissão do TikTok Shop, não o valor total vendido.",
    options: [
      { value: "nada", label: "Nada ainda" },
      { value: "ate_500", label: "Até R$ 500" },
      { value: "de_500_a_3_mil", label: "R$ 500 a R$ 3 mil" },
      { value: "de_3_a_10_mil", label: "R$ 3 mil a R$ 10 mil" },
      { value: "acima_10_mil", label: "Acima de R$ 10 mil" },
    ],
    pdfPage: 1,
    dependsOn: [],
    followUps: [],
  },
  {
    id: "publica",
    ref: 10,
    block: "seu_momento",
    kind: "single",
    usage: "plano",
    text: "Você já utiliza essa conta para publicar conteúdos?",
    options: [
      { value: "nunca_postei", label: "Nunca postei" },
      { value: "postei_sem_resultado", label: "Postei sem resultado" },
      { value: "posto_com_frequencia", label: "Posto com frequência" },
    ],
    pdfPage: 1,
    dependsOn: [],
    followUps: [],
  },
  // Bloco 3 — Seu perfil (p. 2)
  {
    id: "perfil_modo",
    ref: 11,
    block: "seu_perfil",
    kind: "single",
    usage: "plano",
    text: "Como você quer construir seu perfil?",
    options: [
      { value: "minha_imagem", label: "Com a minha imagem" },
      { value: "ia_100", label: "100% com IA" },
    ],
    pdfPage: 2,
    dependsOn: [],
    followUps: ["aparicao"],
  },
  {
    id: "conta_creator",
    ref: 12,
    block: "seu_perfil",
    kind: "single",
    usage: "plano",
    text: "Sua conta já está configurada como creator?",
    options: [
      { value: "sim", label: "Sim" },
      { value: "nao", label: "Não" },
      { value: "nao_sei", label: "Não sei" },
      { value: "sem_conta", label: "Ainda não tenho conta" },
    ],
    pdfPage: 2,
    dependsOn: [],
    followUps: [],
  },
  // Bloco 4 — Produtos (p. 3)
  {
    id: "vitrine",
    ref: 13,
    block: "produtos",
    kind: "single",
    usage: "plano",
    text: "Já adicionou produtos à sua vitrine?",
    options: [
      { value: "sim", label: "Sim" },
      { value: "ainda_nao", label: "Ainda não" },
      { value: "nao_sei_como", label: "Não sei como fazer" },
    ],
    pdfPage: 3,
    dependsOn: ["seguidores", "conta_creator"],
    notApplicableWhen: (a) => (hasNoAccount(a) ? "Ainda não tem conta: a vitrine fica para depois de criar a conta." : null),
    followUps: [],
  },
  {
    id: "criterios",
    ref: 14,
    block: "produtos",
    kind: "single",
    usage: "plano",
    text: "Você conhece os critérios para escolher produtos com potencial de venda?",
    options: [
      { value: "sim_e_uso", label: "Sim, e uso" },
      { value: "tenho_duvidas", label: "Tenho dúvidas" },
      { value: "nao", label: "Não" },
    ],
    pdfPage: 3,
    dependsOn: [],
    followUps: [],
  },
  {
    id: "produtos_em_casa",
    ref: 15,
    block: "produtos",
    kind: "single",
    usage: "plano",
    text: "Tem em casa produtos comprados no TikTok que pode usar para vender?",
    options: [
      { value: "sim", label: "Sim" },
      { value: "nao", label: "Não" },
    ],
    pdfPage: 3,
    dependsOn: ["perfil_modo"],
    notApplicableWhen: (a) => (isAiProfile(a) ? AI_SKIP_REASON : null),
    followUps: ["produtos_em_casa_quais"],
  },
  {
    id: "comprar_amostra",
    ref: 16,
    block: "produtos",
    kind: "single",
    usage: "plano",
    text: "Pretende comprar produtos ou pedir amostras?",
    options: [
      { value: "comprar", label: "Comprar" },
      { value: "pedir_amostra", label: "Pedir amostra" },
      { value: "os_dois", label: "Os dois" },
      { value: "ainda_nao_sei", label: "Ainda não sei" },
    ],
    pdfPage: 3,
    dependsOn: ["perfil_modo"],
    notApplicableWhen: (a) => (isAiProfile(a) ? AI_SKIP_REASON : null),
    followUps: [],
  },
  {
    id: "categorias",
    ref: 17,
    block: "produtos",
    kind: "multi",
    usage: "plano",
    text: "Quais categorias combinam com você?",
    helper: "Escolha até 3.",
    options: [
      { value: "beleza", label: "Beleza" },
      { value: "casa", label: "Casa" },
      { value: "moda", label: "Moda" },
      { value: "saude", label: "Saúde" },
      { value: "cosmetico", label: "Cosmético" },
      { value: "maquiagem", label: "Maquiagem" },
      { value: "skincare", label: "Skincare" },
      { value: "bebe", label: "Bebê" },
      { value: "pet", label: "Pet" },
      { value: "outras", label: "Outras" },
    ],
    min: 1,
    max: CATEGORIES_MAX,
    pdfPage: 3,
    dependsOn: ["perfil_modo"],
    notApplicableWhen: (a) => (isAiProfile(a) ? AI_SKIP_REASON : null),
    followUps: [],
  },
  // Bloco 5 — Sua rotina e meta (p. 3; numeração canônica 18–21 da tabela das p. 4–5)
  {
    id: "horas_semana",
    ref: 18,
    block: "rotina_meta",
    kind: "single",
    usage: "plano",
    text: "Quantas horas por semana você pode produzir?",
    options: [
      { value: "de_1_a_2h", label: "1–2h" },
      { value: "3h", label: "3h" },
      { value: "de_4_a_6h", label: "4–6h" },
      { value: "mais_de_6h", label: "Mais de 6h" },
    ],
    pdfPage: 3,
    dependsOn: [],
    followUps: [],
  },
  {
    id: "dia_producao",
    ref: 19,
    block: "rotina_meta",
    kind: "single",
    usage: "plano",
    text: "Qual o melhor dia para produzir?",
    helper: "Escolha um dia da semana para gravar.",
    options: [
      { value: "segunda", label: "Segunda-feira" },
      { value: "terca", label: "Terça-feira" },
      { value: "quarta", label: "Quarta-feira" },
      { value: "quinta", label: "Quinta-feira" },
      { value: "sexta", label: "Sexta-feira" },
      { value: "sabado", label: "Sábado" },
      { value: "domingo", label: "Domingo" },
    ],
    pdfPage: 3,
    dependsOn: [],
    followUps: [],
  },
  {
    id: "trava",
    ref: 20,
    block: "rotina_meta",
    kind: "single",
    usage: "plano",
    text: "Qual sua maior trava hoje?",
    options: [
      { value: "vergonha", label: "Vergonha" },
      { value: "nao_sei_o_que_falar", label: "Não sei o que falar" },
      { value: "nao_sei_escolher_produto", label: "Não sei escolher produto" },
      { value: "falta_de_tempo", label: "Falta de tempo" },
      { value: "nao_sei_editar", label: "Não sei editar" },
      { value: "postei_e_nao_vendi", label: "Postei e não vendi" },
    ],
    pdfPage: 3,
    dependsOn: [],
    followUps: [],
  },
  {
    id: "meta_30_dias",
    ref: 21,
    block: "rotina_meta",
    kind: "single",
    usage: "plano",
    text: "Qual sua meta para os próximos 30 dias?",
    options: [
      { value: "primeira_venda", label: "Primeira venda" },
      { value: "chegar_2_mil_seguidores", label: "Chegar a 2 mil seguidores" },
      { value: "vender_com_constancia", label: "Vender com constância" },
      { value: "aumentar_comissao", label: "Aumentar quanto ganho de comissão" },
    ],
    pdfPage: 3,
    dependsOn: [],
    followUps: [],
  },
];

export const CONDITIONAL_FIELDS: readonly ConditionalField[] = [
  {
    id: "aparicao",
    parent: "perfil_modo",
    kind: "multi",
    usage: "plano",
    text: "Como você quer aparecer?",
    helper: "Pode marcar mais de uma.",
    options: [
      { value: "rosto", label: "Mostrando o rosto" },
      { value: "terceira_pessoa", label: "Em terceira pessoa" },
      { value: "broll_pov", label: "B-roll ou POV" },
    ],
    min: 1,
    max: 3,
    pdfPage: 2,
    dependsOn: ["perfil_modo"],
    notApplicableWhen: (a) => (a.perfil_modo === "minha_imagem" ? null : "Só para quem constrói o perfil com a própria imagem."),
  },
  {
    id: "produtos_em_casa_quais",
    parent: "produtos_em_casa",
    kind: "text",
    usage: "plano",
    text: "Quais?",
    helper: "Liste os produtos que você tem em casa.",
    maxLength: PRODUCTS_AT_HOME_MAX,
    placeholder: "Ex.: o nome dos produtos",
    pdfPage: 3,
    dependsOn: ["produtos_em_casa", "perfil_modo"],
    notApplicableWhen: (a) =>
      isAiProfile(a) ? AI_SKIP_REASON : a.produtos_em_casa === "sim" ? null : "Só aparece quando a resposta da pergunta 15 é Sim.",
  },
];

export const ALL_FIELDS: readonly FieldDef[] = [...QUESTIONS, ...CONDITIONAL_FIELDS];

export function getField(id: FieldId): FieldDef {
  const f = ALL_FIELDS.find((x) => x.id === id);
  if (!f) throw new Error(`Campo desconhecido: ${id}`);
  return f;
}

export function getQuestion(id: QuestionId): MainQuestion {
  const q = QUESTIONS.find((x) => x.id === id);
  if (!q) throw new Error(`Pergunta desconhecida: ${id}`);
  return q;
}

export function blockOf(id: BlockId) {
  const b = BLOCKS.find((x) => x.id === id);
  if (!b) throw new Error(`Bloco desconhecido: ${id}`);
  return b;
}
