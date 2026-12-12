/**
 * Jornada da Dani (D185): de onde vêm os vídeos obrigatórios e onde a apresentação é publicada.
 * Puro (sem imports). Mudar qualquer valor = decisão registrada em docs/DECISOES.md + teste.
 */

/**
 * Vídeo de cada tela das boas-vindas = aula OFICIAL do catálogo, tocada do R2 com URL assinada.
 * Correspondência só por título idêntico ao da spec §12.1 (há teste):
 * - V1 “Como o curso funciona · Módulo 1”: NÃO existe no bucket → `null` (pendência visível; nunca
 *   substituir por outra aula, nunca marcar como assistido).
 * - V2 “Tribo das senhoras · Módulo 1” → `l-tribo-das-senhoras`.
 * - V3 “Decisão para se tornar uma senhora · Módulo 1” → `l-decisao-para-se-tornar-uma-senhora`.
 */
export const WELCOME_VIDEO_LESSONS = {
  V1: null,
  V2: "l-tribo-das-senhoras",
  V3: "l-decisao-para-se-tornar-uma-senhora",
} as const satisfies Record<"V1" | "V2" | "V3", string | null>;

/** Títulos da §12.1 (fonte da correspondência acima). */
export const WELCOME_VIDEO_SPEC_TITLES = {
  V1: "Como o curso funciona",
  V2: "Tribo das senhoras",
  V3: "Decisão para se tornar uma senhora",
} as const;

/**
 * Canal da apresentação (PRES). A Dani deixou em aberto (§5 “Para o dev”, §13): dentro ou fora do
 * app. Enquanto for `null`, o botão “Publicar no canal da comunidade” não publica e a tela diz que
 * o canal ainda não foi definido — nunca “Apresentação publicada”.
 */
export const PRESENTATION_CHANNEL: { id: string; label: string } | null = null;

/** Aviso exibido no lugar da publicação enquanto não há canal (pendência §13). */
export const PRESENTATION_PENDING = "O canal de apresentações ainda não foi definido pela equipe. Nada foi publicado.";

/** Aviso exibido no vídeo sem mídia (pendência V1). */
export const VIDEO_PENDING = "Vídeo ainda não disponível";

/**
 * Aulas dos cards (spec §12.1, etapa 04, D187) → aula OFICIAL do catálogo (R2). Só título IDÊNTICO
 * (maiúsculas/minúsculas e espaços das pontas ignorados); há teste conferindo com o catálogo oficial e
 * com o arquivo de mídia. Título sem aula idêntica fica FORA desta lista: o card mostra a aula como
 * pendente (“Em breve”), nunca outra aula de nome parecido. Mudar = decisão registrada + teste.
 */
export const CARD_LESSON_IDS: Readonly<Record<string, string>> = {
  "Tribo das senhoras": "l-tribo-das-senhoras",
  "Decisão para se tornar uma senhora": "l-decisao-para-se-tornar-uma-senhora",
  "Como começar estando fora do Brasil": "l-como-comecar-estando-fora-do-brasil",
  "Criando sua conta do jeito certo": "l-criando-sua-conta-do-jeito-certo",
  "Bio magnética": "l-bio-magnetica",
  "Como conseguir seus 2 mil seguidores": "l-como-conseguir-seus-2-mil-seguidores",
  "Como se cadastrar no TikTok Shop": "l-como-se-cadastrar-no-tiktok-shop",
  "Como criar sua vitrine no perfil e adicionar produtos": "l-como-criar-sua-vitrine-no-perfil-e-adicionar-produtos",
  "Como colocar o link do produto no seu vídeo": "l-como-colocar-o-link-do-produto-no-seu-video",
  "Como buscar produtos campeões": "l-como-buscar-produtos-campeoes",
  "Como pedir suas amostras na prática": "l-como-pedir-suas-amostras-na-pratica",
  "Como pegar seu link de parceira NUMI": "l-como-pegar-seu-link-de-parceira-numi",
  "SAC da NUMI": "l-sac-da-numi",
  "Vídeo falado na prática": "l-video-falado-na-pratica",
  "B-roll e POV na prática": "l-b-roll-e-pov-na-pratica",
  "Como criar takes sem mostrar o rosto": "l-como-criar-takes-sem-mostrar-o-rosto",
  "Falado sem mostrar o rosto na prática": "l-falado-sem-mostrar-o-rosto-na-pratica",
  "Como criar vídeos usando IA": "l-como-criar-videos-usando-ia",
  "Plano de execução: Método 30-30-30": "l-plano-de-execucao-metodo-30-30-30",
  "Respondendo comentários que vendem": "l-respondendo-comentarios-que-vende",
  "Como não tomar punição no TikTok Shop": "l-como-nao-tomar-punicao-no-tiktok-shop",
  "O que fazer se eu tomar uma punição?": "l-o-que-fazer-se-eu-tomar-uma-punicao",
  "Como ver suas métricas na prática": "l-como-ver-suas-metricas-na-pratica",
};

/**
 * Aulas dos cards com diferença SÓ de grafia/pontuação (D190, autorizado pelo operador): mesma aula, mesmo
 * módulo, identidade inequívoca. O card continua mostrando o título da Dani (texto do card nunca muda); o
 * link abre a aula oficial. Há teste: além da diferença declarada, as palavras são iguais. Diferença de
 * PALAVRA (ex.: “seu”/“um”, subtítulo, prefixo “Google Flow:”) nunca entra aqui.
 */
export const CARD_LESSON_SPELLING: Readonly<Record<string, { id: string; catalogTitle: string; difference: string }>> = {
  "Quais métricas importam e por quê": {
    id: "l-quais-metricas-importar-e-por-que",
    catalogTitle: "Quais métricas importam e por quê?",
    difference: "só o ponto de interrogação",
  },
  "Amostras reembolsáveis e gratuita": {
    id: "l-amostras-reembolsaveis-e-gratuita",
    catalogTitle: "Amostras reembolsáveis e gratuitas",
    difference: "só o plural de “gratuita” (o próprio ID da aula, do arquivo original, usa “gratuita”)",
  },
};

/** Aula do botão “Ver como pegar meu link de parceira” (B18, `data-act="lesson"`): a 1ª aula do próprio card. */
export const B18_LINK_LESSON = "Como pegar seu link de parceira NUMI";

/** Estúdio IA (B22 “Abrir o Estúdio IA”, spec §13): a aba real do app. */
export const ESTUDIO_IA_HREF = "/estudio-ia";
/** “Falar com o suporte” (spec §7.8): o chat do app (Nina). */
export const SUPORTE_CHAT_HREF = "/suporte/chat";

/**
 * Aviso de uso de dados da jornada da Dani (etapa 06, D189). O quiz da Dani coleta dados que o aviso v5
 * (`PRIVACY_NOTICE`, escrito para a triagem SCALE) não descreve (respostas novas, ferramentas, diário,
 * metas, histórico) e a Dani não desenhou a tela do aceite. Enquanto não estiver `aprovado` pelo
 * operador, a jornada NÃO grava nada no modo `lancamento` (só no grupo de homologação, como o SCALE).
 * Proposta de texto para revisão: docs/PRIVACIDADE_JORNADA_DANI.md. Aprovar = decisão registrada.
 */
export const DANI_PRIVACY_NOTICE = {
  status: "aguardando_aprovacao" as "aguardando_aprovacao" | "aprovado",
  /** Versão do texto abaixo. Mudou o texto? Nova versão: a ciência é pedida de novo (D190). */
  version: "dani-aviso-1",
} as const;

/**
 * Tela de ciência ANTES da primeira pergunta (D190, spec §2 “Aceite de uso de dados (LGPD) antes de entrar”).
 * Texto = proposta da §3 de docs/PRIVACIDADE_JORNADA_DANI.md, literal (há teste). Descreve só o que o app
 * faz; NÃO cita base legal nem retenção (pendentes no jurídico). O aceite é CIÊNCIA, não consentimento
 * genérico. Enquanto o aviso não estiver aprovado, a tela mostra “Texto em revisão” e o modo `lancamento`
 * continua fechado (`daniPersistBlock`): só homologação e a memória do desenvolvimento chegam aqui.
 */
export const DANI_PRIVACY_TEXT = {
  title: "Antes de começar: como usamos as suas respostas",
  items: [
    {
      t: "Como usamos as suas respostas.",
      d: "O seu plano é montado com as respostas sobre o seu momento no TikTok, se você quer aparecer nos vídeos, produtos, categorias, rotina, maior trava e meta. WhatsApp, ocupação, renda, objetivo e comissão mensal ficam com a equipe MVF e não mudam o seu plano.",
    },
    {
      t: "Onde fica guardado.",
      d: "Respostas, plano, progresso, o que você marca e escreve nas ferramentas dos cards (como @, bio, números da calculadora, diário e metas) e o rascunho da sua apresentação ficam na sua conta, não no aparelho.",
    },
    {
      t: "Quem pode ver.",
      d: "Só pessoas autorizadas da equipe MVF; WhatsApp, ocupação, renda, objetivo e comissão só a administração. Cada consulta fica registrada. A Nina não recebe as suas respostas.",
    },
    { t: "Seus direitos.", d: "Pedir acesso, correção, cópia ou exclusão pelo canal oficial." },
    { t: "O que o aceite significa.", d: "Confirma que você leu e entendeu; não autoriza outro uso." },
  ],
  confirm: "Li e entendi",
  pending: "Texto em revisão: ainda não aprovado pela equipe jurídica.",
} as const;
