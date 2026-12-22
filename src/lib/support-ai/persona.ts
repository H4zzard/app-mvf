/**
 * Persona da atendente — ÚNICO lugar para trocar o nome e os textos curtos de interface.
 * Não é segredo (aparece na tela). O system prompt completo fica em `system-prompt.ts`
 * (somente servidor). Módulo puro.
 */
export const ASSISTANT = {
  /** Nome da atendente. Troque aqui e ele muda no chat, no prompt e no TXT. */
  name: "Nina",
  /** Como aparece no cabeçalho do chat. */
  role: "Assistente virtual do MVF",
} as const;

/** Rótulo do remetente na transcrição TXT (ex.: “NINA (ASSISTENTE MVF)”). */
export const transcriptAssistantLabel = () => `${ASSISTANT.name.toUpperCase()} (ASSISTENTE MVF)`;

/** Saudações de abertura (variadas para não soar repetitivo). */
export const GREETINGS = [
  `Oii! Eu sou a ${ASSISTANT.name}, do suporte MVF 💗 Me conta, em que posso te ajudar?`,
  `Oi! Aqui é a ${ASSISTANT.name}. Pode me contar sua dúvida que eu te ajudo.`,
  `Olá! Sou a ${ASSISTANT.name}, do suporte MVF. Como posso te ajudar hoje?`,
];

/** Despedidas do encerramento automático por resolução (curtas, sem nova pergunta). */
export const FAREWELLS = [
  "Que bom que deu certo! 💗 Sempre que precisar, é só chamar.",
  "Perfeito! Fico feliz que resolveu. Qualquer coisa, é só chamar 😊",
  "Que bom! Sempre que precisar, tô por aqui 💛",
];

/**
 * Quando a resposta não está nos documentos aprovados (pedido da equipe, 22/12/2026): acolhedor, sem
 * “não está na minha base”. Com canal oficial, termina apontando “Falar com a equipe” (o botão aparece).
 * Usado no prompt como modelo e pelo servidor para trocar frases robóticas que escaparem (`humanizeUnknown`).
 */
export const UNKNOWN_REPLY =
  "Essa informação eu não tenho por aqui no momento. Mas não se preocupe! Vou te orientar a falar com a nossa equipe de suporte, que poderá te ajudar melhor com essa questão, combinado?";
export const UNKNOWN_REPLY_TEAM_HINT = 'É só tocar em "Falar com a equipe" aqui no chat.';
/** Sem canal oficial configurado: não promete contato (regra da D148/D173). */
export const UNKNOWN_REPLY_NO_CHANNEL =
  "Essa informação eu não tenho por aqui no momento. Mas não se preocupe! Os canais oficiais de atendimento da equipe vão ser divulgados em breve, combinado?";
