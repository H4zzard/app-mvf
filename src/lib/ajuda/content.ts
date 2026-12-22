/**
 * Conteúdo OFICIAL da ajuda para as alunas (D200): Central de ajuda, Perguntas frequentes, Regras da plataforma e
 * Orientações de acesso. Módulo PURO (imports relativos `.ts`/JSON).
 *
 * Nada inventado:
 * - perguntas do app = os guias APROVADOS da Nina (`src/content/nina/aplicativo.json`, disponíveis para todas, sem
 *   público específico). Mudou uma tela? Atualize o guia e a FAQ acompanha (e a Nina responde igual);
 * - conta, cobrança e reembolso = `src/config/legal.ts` (dados confirmados pelo operador). Campo vazio não vira resposta;
 * - regras = combinados de uso do app pedidos pela equipe (22/12/2026), sem regra do TikTok Shop nem promessa.
 */
import guidesFile from "../../content/nina/aplicativo.json" with { type: "json" };
import { COMPANY, POLICIES } from "../../config/legal.ts";
import type { HelpFaq, HelpTopic, PlatformRule } from "./labels.ts";

export { HELP_TOPIC_LABEL, matchesHelp, type HelpFaq, type HelpTopic, type PlatformRule } from "./labels.ts";

interface Guide {
  id: string;
  availability: string;
  status: string;
  para?: string;
  faq: { q: string; a: string }[];
}

/** Guia → tema da FAQ. Guia fora daqui não entra (ex.: plano antigo, SCALE em rascunho, áreas “Em breve”). */
const GUIDE_TOPIC: Record<string, HelpTopic> = {
  "app-entrar": "conta",
  "app-perfil": "conta",
  "app-notificacoes": "conta",
  "app-navegacao": "navegacao",
  "app-aulas": "aulas",
  "app-aulas-continuar": "aulas",
  "app-estudio": "estudio",
  "app-estudio-personagem": "estudio",
  "app-estudio-animar": "estudio",
  "app-estudio-roteiros": "estudio",
  "app-produtos": "produtos",
  "app-produtos-salvar": "produtos",
  "app-minhas-vendas": "produtos",
  "app-videos-virais": "virais",
  "app-tribo": "comunidade",
  "app-lives": "comunidade",
  "app-pedir-ajuda": "ajuda",
  "app-regras-faq": "ajuda",
};

/** Perguntas de guia que não fazem sentido como FAQ para a aluna (histórico de mudança de menu, área “Em breve”). */
const SKIP_QUESTIONS = new Set([
  "Sumiu o menu Mais",
  // Já respondida por “Como falo com a equipe?” (legal.ts, com o link do WhatsApp).
  "Como falo com uma pessoa da equipe",
]);

/** Fora do guia, algumas perguntas perdem o contexto: aqui ganham o nome da tela (a resposta não muda). */
const QUESTION_CONTEXT: Record<string, string> = {
  "Posso usar uma foto de referência": "No Criar Personagem, posso usar uma foto de referência?",
  "A fala vai ser alterada": "No Animar Personagem, a fala vai ser alterada?",
  "Os roteiros inventam benefícios do produto": "Os roteiros do Estúdio inventam benefícios do produto?",
  "Cheguei ao limite de roteiros": "Cheguei ao limite de roteiros do Estúdio. E agora?",
  "Se a geração falhar, perco os roteiros": "Se a geração de roteiros falhar, perco os que já tinha?",
  "Por que está vazio": "Por que Minhas vendas está vazio?",
  "Não chega notificação": "Por que não chega notificação?",
  "Por que não consigo escrever nos avisos": "Por que não consigo escrever nos avisos da Tribo?",
  "Não vejo a aba de avisos": "Não vejo a aba de avisos da Tribo. E agora?",
  "Onde foi parar o chat geral": "Onde foi parar o chat geral da Tribo?",
  "Por que não consigo entrar na live": "Por que não consigo entrar na live?",
  "Por que não consigo votar na presença": "Por que não consigo votar na presença da live?",
  "Não vejo as aulas do SCALE": "Não vejo as aulas do SCALE. Por quê?",
};

const question = (q: string) => (/[?]$/.test(q.trim()) ? q.trim() : `${q.trim()}?`);
const slug = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);

/** Perguntas que vêm dos guias aprovados. */
export function guideFaq(guides: readonly Guide[] = (guidesFile as { guides: Guide[] }).guides): HelpFaq[] {
  return guides.flatMap((g) => {
    const topic = GUIDE_TOPIC[g.id];
    if (!topic || g.status !== "aprovado" || g.availability !== "todas" || g.para) return [];
    return g.faq.filter((f) => !SKIP_QUESTIONS.has(f.q)).map((f) => ({ id: `${g.id}-${slug(f.q)}`, topic, question: QUESTION_CONTEXT[f.q] ?? question(f.q), answer: f.a.trim() }));
  });
}

/** Perguntas de conta, cobrança e reembolso montadas com os dados confirmados em `legal.ts` (vazio = sem pergunta). */
export function accountFaq(): HelpFaq[] {
  const out: HelpFaq[] = [];
  if (POLICIES.accessDuration) out.push({ id: "conta-duracao", topic: "conta", question: "Quanto tempo dura o meu acesso?", answer: `O acesso dura ${POLICIES.accessDuration}.` });
  if (POLICIES.billingModel) out.push({ id: "conta-cobranca", topic: "conta", question: "Como é a cobrança?", answer: POLICIES.billingModel });
  if (POLICIES.refundWindow && POLICIES.refundChannel)
    out.push({
      id: "conta-reembolso",
      topic: "conta",
      question: "Como peço reembolso?",
      answer: `O pedido pode ser feito em até ${POLICIES.refundWindow}, pelo e-mail ${POLICIES.refundChannel}, informando o e-mail usado na compra. Quando a Kiwify confirma o reembolso, o acesso ao app termina.`,
      link: { href: "/termos#reembolso", label: "Ver nos Termos de uso" },
    });
  if (COMPANY.supportChannel && COMPANY.supportChannelLabel)
    out.push({
      id: "ajuda-equipe",
      topic: "ajuda",
      question: "Como falo com a equipe?",
      answer: `Pelo canal oficial de atendimento: ${COMPANY.supportChannelLabel}. Na conversa com a Nina também aparece o botão Falar com a equipe.`,
      link: { href: COMPANY.supportChannel, label: "Abrir o WhatsApp da equipe", external: true },
    });
  return out;
}

const TOPIC_ORDER: HelpTopic[] = ["conta", "navegacao", "aulas", "estudio", "produtos", "virais", "comunidade", "ajuda"];

/** FAQ completa, na ordem dos temas (conta primeiro: é a dúvida mais comum). */
export function officialFaq(): HelpFaq[] {
  const all = [...accountFaq(), ...guideFaq()];
  return TOPIC_ORDER.flatMap((t) => all.filter((f) => f.topic === t));
}

/** Regras da plataforma (combinados de uso). Atualizadas em `RULES_UPDATED_AT`. */
export const RULES_UPDATED_AT = "2026-12-22";
export const PLATFORM_RULES: readonly PlatformRule[] = [
  { id: "respeito", title: "Respeito acima de tudo", body: "Trate as alunas e a equipe com gentileza. Críticas são bem-vindas quando são construtivas." },
  {
    id: "acesso-pessoal",
    title: "O seu acesso é pessoal",
    body: "O link de entrada chega no e-mail da compra e serve só para você. Não encaminhe o link nem compartilhe a sua conta.",
  },
  {
    id: "dados",
    title: "Proteja os seus dados",
    body: "Nunca envie senha, código de acesso, CPF ou dados de cartão em conversas, nem para a Nina. Não publique dados pessoais seus ou de outras pessoas.",
  },
  {
    id: "canais",
    title: "Use os canais oficiais",
    body: "O atendimento é feito pela Nina e pelo WhatsApp oficial da equipe, que aparece na Central de ajuda. Desconfie de contatos fora desses canais.",
  },
  {
    id: "resultados",
    title: "Sem promessa de resultado",
    body: "A formação ensina um método. Não divulgue promessas de ganho garantido: os resultados dependem de cada uma e das regras das plataformas.",
  },
  {
    id: "tiktok",
    title: "Siga as regras do TikTok Shop",
    body: "O app não representa o TikTok Shop. Antes de publicar ou vender, confira sempre as políticas oficiais da plataforma.",
  },
];

/** Orientações de acesso: passo a passo de entrada (guia aprovado) + fatos da conta (legal.ts). */
export function accessGuide() {
  const guide = (guidesFile as { guides: (Guide & { steps: string[]; limitations: string[] })[] }).guides.find((g) => g.id === "app-entrar");
  return {
    steps: guide?.status === "aprovado" ? guide.steps : [],
    notes: guide?.status === "aprovado" ? guide.limitations : [],
    problems: guide?.status === "aprovado" ? guide.faq.map((f) => ({ question: question(f.q), answer: f.a })) : [],
    facts: [
      POLICIES.accessDuration ? { label: "Duração do acesso", value: POLICIES.accessDuration } : null,
      POLICIES.billingModel ? { label: "Cobrança", value: POLICIES.billingModel } : null,
    ].filter((f): f is { label: string; value: string } => f !== null),
  };
}

