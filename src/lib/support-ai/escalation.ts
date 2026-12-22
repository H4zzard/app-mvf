/**
 * Assuntos que exigem a EQUIPE (o assistente não resolve nem decide).
 * Detecção conservadora: oferecer o encaminhamento nunca é um erro grave;
 * fingir que resolveu, sim. Módulo puro.
 */
import { normalize } from "../support/search.ts";

export type HandoffTopic = "reembolso" | "cobranca" | "pagamento" | "acesso_persistente" | "matricula" | "conta_sensivel" | "reclamacao" | "humano";

export const HANDOFF_LABEL: Record<HandoffTopic, string> = {
  reembolso: "Reembolso",
  cobranca: "Cobrança",
  pagamento: "Erro de pagamento",
  acesso_persistente: "Problema de acesso que continua",
  matricula: "Matrícula não reconhecida",
  conta_sensivel: "Alteração na conta",
  reclamacao: "Reclamação",
  humano: "Atendimento humano",
};

const RULES: [HandoffTopic, RegExp][] = [
  ["reembolso", /\b(reembols\w*|estorn\w*|devolu[cç][aã]o do (meu )?dinheiro|quero (meu )?dinheiro de volta|cancelar (a )?compra)\b/],
  ["cobranca", /\b(cobra(do|da|ram|ndo|nca|n[cç]a)|cobrou|cobran[cç]a|duas vezes|em dobro|fatura)\b/],
  ["pagamento", /\b((pagamento|cartao|compra)( \w+){0,2} (recusad[oa]|negad[oa]|nao (foi )?aprovad[oa]|falhou|deu erro)|erro (no|de|do) pagamento|pix nao (caiu|compensou)|boleto)\b/],
  ["matricula", /\b(matricula|compra) (nao (foi )?(reconhecida|encontrada|aparece|liberada)|sumiu)|nao (encontra|acha|reconhece) (minha )?(compra|matricula)\b/],
  ["acesso_persistente", /\b(continuo|continua|ainda|de novo|faz dias|ja tentei)\b.{0,40}\b(sem acesso|nao (consigo|da para|da pra) (entrar|acessar|logar)|acesso (bloqueado|negado|indisponivel))\b/],
  ["conta_sensivel", /\b(trocar|mudar|alterar) (o |meu )?(e-?mail|cpf|titular)|excluir (minha )?conta|apagar (meus )?dados\b/],
  ["reclamacao", /\b(reclama[cç][aã]o|procon|reclame aqui|absurdo)\b/],
  // Pedido de pessoa/equipe (qualquer forma comum). Pergunta “você é humana?” NÃO entra: exige verbo de pedido.
  [
    "humano",
    new RegExp(
      [
        "\\b(atendimento|suporte|atendente) (humano|humana|real|de verdade|pessoal)\\b",
        "\\batendimento com (uma |um )?(pessoa|humano|humana|atendente)\\b",
        "\\b(falar|conversar|ser atendid[oa]|atendimento) (com|por) (um |uma |o |a |alguem d[ao] |algum[a]? )?(humano|humana|pessoa|atendente|equipe|suporte|funcionari[oa])\\b",
        "\\b(quero|queria|preciso|gostaria de) (falar|conversar) com alguem\\b",
        "\\b(chama|chamar|chame|chamem|quero|queria|preciso( de)?|cade|cad[eê]|me (passa|passe|transfere|transfira|encaminha|encaminhe|coloca|coloque))( pra| para| com)? (um |uma |o |a |algum[a]? )?(humano|humana|atendente|pessoa)\\b",
        "\\bpessoa (real|de verdade)\\b",
        "\\b(whats ?app|whats|zap|contato|telefone|numero|link) (do|da|de) (suporte|equipe|atendimento|atendente)\\b",
      ].join("|"),
    ),
  ],
];

/**
 * A resposta manda a aluna tocar em “Falar com a equipe”? Então o cartão com o botão TEM de aparecer
 * (a Nina nunca cita um botão que não está na tela).
 */
export function replyPointsToTeam(reply: string): boolean {
  return /falar com a (nossa )?equipe/.test(normalize(reply));
}

/** Primeiro assunto sensível encontrado no texto (ou null). */
export function detectHandoff(text: string): HandoffTopic | null {
  const t = normalize(text);
  for (const [topic, re] of RULES) if (re.test(t)) return topic;
  return null;
}
