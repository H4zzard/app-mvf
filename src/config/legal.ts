/**
 * Dados das páginas legais (privacidade, termos, reembolso, cookies). Fonte única.
 *
 * REGRA: nada aqui é inventado. Campo `null` = ainda não informado pela empresa e aparece na
 * tela como “A confirmar”. Preencha só com dados oficiais validados pelo jurídico.
 * Os fatos técnicos (dados tratados, cookies, fornecedores) refletem o código atual e têm
 * teste (src/lib/legal/legal.test.ts). Mudou a coleta? Atualize aqui e nas páginas.
 */

export const LEGAL_STATUS = {
  /** Data da última revisão destes textos (AAAA-MM-DD). */
  updatedAt: "2026-11-29",
  /** Enquanto houver campos “A confirmar”, os textos são rascunho em validação. */
  draft: true,
} as const;

export const COMPANY = {
  /** Razão social da empresa responsável pelo app (controladora dos dados). */
  legalName: null as string | null,
  /** CNPJ (formato 00.000.000/0000-00). */
  cnpj: null as string | null,
  address: null as string | null,
  /** Canal oficial de atendimento (e-mail ou link https). */
  supportChannel: null as string | null,
  /** Encarregado(a) de dados (LGPD) — nome e canal. */
  dpoName: null as string | null,
  dpoChannel: null as string | null,
};

export const POLICIES = {
  /** Modelo de cobrança da formação (ex.: pagamento único, assinatura) e duração do acesso. */
  billingModel: null as string | null,
  accessDuration: null as string | null,
  /** Prazo e canal para pedir reembolso (garantia/arrependimento) — confirmar com o jurídico. */
  refundWindow: null as string | null,
  refundChannel: null as string | null,
  /** Prazos de guarda. */
  retentionAccountData: null as string | null,
  retentionSupportConversations: null as string | null,
  retentionAfterRefund: null as string | null,
  /** Bases legais de cada finalidade e mecanismo de transferência internacional. */
  legalBases: null as string | null,
  internationalTransfer: null as string | null,
  /** Lei aplicável e foro. */
  jurisdiction: null as string | null,
  /** Regras de uso do conteúdo das aulas (cópia, redistribuição). */
  contentUse: null as string | null,
  /** Regulamento de desafios e premiações (ainda não disponíveis no app). */
  prizesRules: null as string | null,
};

export const TO_CONFIRM = "A confirmar";

/** Valor oficial ou “A confirmar”. */
export const orConfirm = (v: string | null | undefined) => (v && v.trim() ? v.trim() : TO_CONFIRM);

export interface DataItem {
  data: string;
  purpose: string;
  source: string;
}

/** Dados que o app trata HOJE (conferido com o banco e o código). */
export const DATA_INVENTORY: readonly DataItem[] = [
  { data: "E-mail da compra", purpose: "Enviar o link de acesso e conferir se há uma compra ativa", source: "Você (no login) e a Kiwify" },
  { data: "Dados do pedido: número, produto, situação (pago, reembolsado, estornado) e datas", purpose: "Liberar ou encerrar o acesso", source: "Kiwify" },
  { data: "Como prefere ser chamada (primeiro nome ou apelido; pedido no primeiro acesso)", purpose: "Personalizar as mensagens e o plano", source: "Você" },
  { data: "Respostas do questionário: momento no TikTok Shop, formatos, uso de IA, tempo, equipamento, dificuldades e objetivo", purpose: "Montar o seu plano", source: "Você" },
  { data: "Progresso nas etapas do plano", purpose: "Mostrar o próximo passo e o que você já concluiu", source: "Você (uso do app)" },
  { data: "Conversas com a Nina: mensagens, horários, pedido de atendimento humano e o registro do atendimento encerrado", purpose: "Responder dúvidas, dar continuidade, encaminhar à equipe e melhorar o atendimento", source: "Você" },
  { data: "Registros técnicos de acesso (por exemplo, endereço IP e páginas acessadas)", purpose: "Segurança e funcionamento", source: "Hospedagem do app" },
];

export interface Vendor {
  name: string;
  role: string;
  receives: string;
}

/** Fornecedores que recebem dados HOJE. */
export const VENDORS: readonly Vendor[] = [
  { name: "Supabase", role: "Login e banco de dados", receives: "E-mail, dados da conta, do plano, do progresso e das conversas" },
  { name: "Vercel", role: "Hospedagem do app", receives: "Registros técnicos de acesso" },
  { name: "Kiwify", role: "Venda e pagamento da formação", receives: "Dados da compra (o app recebe deles o pedido; não recebe dados de cartão)" },
  { name: "DeepSeek", role: "Inteligência artificial que gera as respostas da Nina", receives: "O texto da conversa e um identificador anônimo (sem seu e-mail ou nome de conta)" },
  { name: "YouTube e Vimeo", role: "Player das aulas, quando houver vídeo publicado", receives: "Dados técnicos do navegador ao reproduzir, em modo de privacidade reforçada" },
  { name: "Provedor de e-mail do link de acesso", role: "Envio do link para entrar", receives: "Seu e-mail" },
];

export interface CookieItem {
  name: string;
  provider: string;
  purpose: string;
  duration: string;
  kind: "essencial";
}

/** Cookies gravados pelo app (conferido com o código e a biblioteca de login). */
export const COOKIES: readonly CookieItem[] = [
  {
    name: "sb-<projeto>-auth-token (pode ser dividido em partes .0, .1…)",
    provider: "Supabase (login)",
    purpose: "Manter você conectada com segurança",
    duration: "Até 400 dias ou até você sair da conta",
    kind: "essencial",
  },
  {
    name: "mvf_return_to",
    provider: "App MVF",
    purpose: "Lembrar a página que você tentava abrir antes de entrar",
    duration: "1 hora (só usado na confirmação do login)",
    kind: "essencial",
  },
];

export const LEGAL_PAGES = [
  { href: "/privacidade", label: "Privacidade" },
  { href: "/termos", label: "Termos de uso" },
  { href: "/reembolso", label: "Reembolso" },
  { href: "/cookies", label: "Cookies" },
] as const;
