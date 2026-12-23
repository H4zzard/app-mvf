/**
 * Dados das páginas legais (privacidade, termos — com o reembolso dentro —, cookies). Fonte única.
 *
 * REGRA: nada aqui é inventado. Campo `null` = ainda não informado pela empresa e aparece na
 * tela como “A confirmar”. Preencha só com dados oficiais validados pelo jurídico.
 * Os fatos técnicos (dados tratados, cookies, fornecedores) refletem o código atual e têm
 * teste (src/lib/legal/legal.test.ts). Mudou a coleta? Atualize aqui e nas páginas.
 */

export const LEGAL_STATUS = {
  /** Data da última revisão destes textos (AAAA-MM-DD). */
  updatedAt: "2026-12-22",
  /** Enquanto houver campos “A confirmar”, os textos são rascunho em validação. */
  draft: true,
} as const;

export const COMPANY = {
  /** Razão social da empresa responsável pelo app (controladora dos dados). Informada pelo operador em 09/12/2026. */
  legalName: "DG Empreendimentos Digitais LTDA" as string | null,
  /** Identificação comercial informada pelo operador. */
  tradeName: "Inva Educação" as string | null,
  /** CNPJ (formato 00.000.000/0000-00). */
  cnpj: "57.691.641/0001-57" as string | null,
  address: "Avenida Paulista, 1636, Conj. 4, 15º pavimento, Sala 1504, Condomínio Paulista Corporate, Bela Vista, São Paulo/SP, CEP 01310-200, Brasil" as string | null,
  /**
   * Canal oficial de atendimento (link https), confirmado pelo operador em 09/12/2026 (D175). Deve ser IGUAL a
   * `MVF_SUPPORT_CONTACT_URL` em produção (o preflight confere). Vale também para pedidos sobre dados pessoais.
   */
  supportChannel: "https://wa.me/5548998138056" as string | null,
  /** Como o canal aparece para a aluna. */
  supportChannelLabel: "WhatsApp +55 (48) 99813-8056" as string | null,
  /** Pedidos sobre dados pessoais: o MESMO canal do atendimento (decisão do operador, D175). */
  privacyChannel: "https://wa.me/5548998138056" as string | null,
  /**
   * Encarregado(a) de dados (LGPD) — nome e canal próprio. Ainda não definido (nem dispensa confirmada). Enquanto
   * isso, pedidos sobre dados vão pelo `privacyChannel`; não apresentar esse canal como o do encarregado.
   */
  dpoName: null as string | null,
  dpoChannel: null as string | null,
};

export const POLICIES = {
  /** Modelo de cobrança e duração do acesso, confirmados pelo operador em 09/12/2026 (D175). */
  billingModel: "Pagamento único, com possibilidade de parcelamento. Sem renovação automática." as string | null,
  accessDuration: "12 meses" as string | null,
  /** Prazo e canal para pedir reembolso (garantia/arrependimento) — confirmar com o jurídico. */
  refundWindow: "7 dias" as string | null,
  refundChannel: "invaeducacao@gmail.com" as string | null,
  /** Prazos de guarda. */
  retentionAccountData: null as string | null,
  retentionSupportConversations: null as string | null,
  retentionAfterRefund: null as string | null,
  /** Prazo para responder pedidos de titular (acesso, correção, exclusão…). */
  rightsResponseTime: null as string | null,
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
  {
    data:
      "Respostas da triagem do plano de ação (MVF SCALE): nome, se mora no Brasil ou no exterior, situação da conta do TikTok e do cadastro de afiliada, seguidores, faixa de comissão mensal declarada, se já publica, perfil com a sua imagem ou 100% IA, formatos, produtos que tem em casa (texto que você escreve), compra de amostra, categorias, horas e dia de produção, maior trava e meta de 30 dias",
    purpose: "Montar o seu plano de ação e mostrar o seu próximo passo. A faixa de comissão define o nível do método no seu plano (só você vê o nível)",
    source: "Você",
  },
  {
    data: "WhatsApp, ocupação, faixa de renda pessoal e objetivo (perguntas 3 a 6 da triagem)",
    purpose: "Acompanhamento individual pela equipe MVF, compreensão do seu contexto profissional e financeiro e das suas expectativas. Não mudam o plano, não aparecem nas telas do plano, não são usadas para publicidade e não vão para a Nina",
    source: "Você",
  },
  { data: "Nome, @ e bio que você escolher para o perfil do TikTok, e o que você declarou sobre a foto", purpose: "Guardar as suas escolhas para você copiar e conferir o perfil", source: "Você" },
  { data: "Versão e data em que você aceitou o aviso de uso de dados", purpose: "Registrar o seu aceite", source: "Você (uso do app)" },
  { data: "Situação dos vídeos de boas-vindas (pendente ou assistido)", purpose: "Mostrar o que falta no primeiro acesso", source: "Você (uso do app)" },
  { data: "Progresso nas etapas do plano", purpose: "Mostrar o próximo passo e o que você já concluiu", source: "Você (uso do app)" },
  {
    data: "Progresso nas aulas: ponto do vídeo em que você parou, quanto já assistiu, aulas concluídas, aulas salvas e quando assistiu por último",
    purpose: "Continuar a aula de onde parou em qualquer aparelho e mostrar o que você já assistiu. Não conclui tarefas do plano",
    source: "Você (uso do app) e o servidor (data e hora)",
  },
  {
    data:
      "Plano de ação gerado e o seu progresso nele: tarefas concluídas, “fazer depois” e “não se aplica”, data do marco de 1.000 seguidores, confirmação dos cuidados antes da primeira venda e registro de cada ação com data e hora",
    purpose: "Mostrar o próximo passo, o que você já fez e manter o plano igual em qualquer aparelho",
    source: "Você (uso do app) e o servidor (data e hora)",
  },
  {
    data:
      "Espaço de trabalho do plano: produto escolhido, análises de produto com os números que você digita (CTR, conversão, criadores, vendas da loja), peça e referências do perfil 100% IA, meta de vídeos por dia, situação escolhida no diagnóstico de métricas e as anotações da otimização semanal",
    purpose: "Guardar as suas escolhas e anotações dentro do plano. Não concluem tarefas e não são avaliadas pelo app",
    source: "Você",
  },
  { data: "Histórico de planos: data de cada montagem ou replanejamento e a versão da metodologia", purpose: "Manter o histórico do seu plano e mostrar se ele é de uma versão anterior", source: "O servidor" },
  { data: "Registro de consultas da equipe (quem consultou, quando e se viu os dados das perguntas 3 a 6)", purpose: "Segurança e prestação de contas", source: "O servidor" },
  { data: "Conversas com a Nina: mensagens, horários, pedido de atendimento humano e o registro do atendimento encerrado", purpose: "Responder dúvidas, dar continuidade, encaminhar à equipe e melhorar o atendimento", source: "Você" },
  {
    data:
      "Estúdio IA: o que você escreve sobre o produto para gerar roteiros. Esse texto é enviado à IA só para escrever os roteiros e NÃO é guardado pelo app; roteiros e rascunhos ficam só na sessão aberta e somem ao recarregar",
    purpose: "Escrever os roteiros que você pediu",
    source: "Você",
  },
  {
    data: "Registro de uso do Estúdio IA: quando você pediu roteiros, quantos, se deu certo e quanto demorou (sem o texto, o produto ou os roteiros), guardado por até 90 dias",
    purpose: "Aplicar o limite de uso por aluna, proteger contra uso excessivo e acompanhar falhas da IA",
    source: "O servidor",
  },
  {
    data: "Notificações no celular (se você ativar): o endereço de notificação de cada aparelho, as chaves dessa inscrição, o tipo de aparelho (iPhone, Android, computador) e se você aceitou ou fechou o convite",
    purpose: "Enviar os avisos da equipe, lives e novidades para o aparelho onde você ativou e mostrar o convite só uma vez. Você desliga quando quiser no Perfil",
    source: "Você (uso do app)",
  },
  { data: "Registros técnicos de acesso (por exemplo, endereço IP e páginas acessadas)", purpose: "Segurança e funcionamento", source: "Hospedagem do app" },
];

/**
 * Quem da equipe vê o quê no plano de ação (matriz ATUAL, proposta A10 aguardando revisão). Conferido
 * com `permissions.ts` e com as funções do banco (`scale_admin_list`/`scale_admin_detail`) por teste.
 */
export const TEAM_ACCESS = {
  /** Papéis que consultam respostas da triagem (inclui a faixa de comissão), plano e progresso. */
  planReaders: ["admin", "support", "expert"] as const,
  /** Papéis que consultam WhatsApp, ocupação, renda pessoal e objetivo (perguntas 3–6). */
  sensitiveReaders: ["admin"] as const,
  /** Toda consulta pelo painel da equipe é registrada no banco. */
  audited: true,
} as const;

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
  {
    name: "DeepSeek",
    role: "Inteligência artificial que gera as respostas da Nina e os roteiros do Estúdio IA",
    receives:
      "Na Nina: o texto da conversa, um identificador anônimo (sem seu e-mail ou nome de conta) e, se você usa o plano de ação, só em que fase dele você está (nunca as respostas da triagem, renda, comissão, WhatsApp ou anotações). No Estúdio IA (ferramenta Roteiro): só o que você escreve sobre o produto no formulário, o texto cadastrado do vídeo viral escolhido (título, legenda e roteiro) e um identificador anônimo; nunca o seu e-mail, nome, respostas da triagem ou do plano",
  },
  {
    name: "Cloudflare (R2)",
    role: "Armazenamento e entrega dos vídeos das aulas",
    receives: "Dados técnicos do navegador ao reproduzir (por exemplo, endereço IP). O link do vídeo é temporário e não leva seu e-mail ou nome",
  },
  { name: "YouTube e Vimeo", role: "Player das aulas, quando houver vídeo publicado", receives: "Dados técnicos do navegador ao reproduzir, em modo de privacidade reforçada" },
  { name: "Provedor de e-mail do link de acesso", role: "Envio do link para entrar", receives: "Seu e-mail" },
  {
    name: "Serviço de notificações do seu aparelho (Google, Apple, Mozilla ou Microsoft, conforme o navegador)",
    role: "Entrega das notificações no celular, só se você ativar",
    receives: "O endereço de notificação do aparelho e o texto da notificação enviada pela equipe (título, mensagem e destino). Nunca o seu e-mail ou nome",
  },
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

/**
 * Outros itens guardados no aparelho, que NÃO são cookies e não têm dado pessoal (D179).
 * Conferidos com o código (`src/lib/app-update/`) por teste.
 */
export interface DeviceStorageItem {
  name: string;
  where: string;
  purpose: string;
  duration: string;
}

export const DEVICE_STORAGE: readonly DeviceStorageItem[] = [
  {
    name: "mvf-static-<versão>",
    where: "Cache do navegador (service worker do app)",
    purpose: "Guardar os arquivos do próprio app (código e estilos) para abrir mais rápido. Nenhuma resposta, plano ou conversa.",
    duration: "Até a próxima versão do app (a anterior é apagada na atualização)",
  },
  {
    name: "mvf-atualizacao e mvf-falha-arquivo",
    where: "Armazenamento da aba (sessionStorage)",
    purpose: "Evitar que o app recarregue mais de uma vez seguida ao se atualizar.",
    duration: "Some ao fechar a aba ou o app",
  },
];

export const LEGAL_PAGES = [
  { href: "/privacidade", label: "Privacidade" },
  { href: "/termos", label: "Termos de uso" },
  { href: "/cookies", label: "Cookies" },
] as const;
