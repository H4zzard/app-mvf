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
/**
 * D208 (operador, 23/12/2026): a jornada da Dani vale para TODAS as contas com acesso ativo, sem depender do
 * portão/variáveis do SCALE nem do modo de teste. `"portao"` volta à regra anterior (D190).
 */
export const DANI_RELEASE: "portao" | "todas" = "todas";

/**
 * D208: enquanto o V1 não existe e o canal da apresentação não foi definido, TODAS as alunas têm “Pular vídeo” e
 * “Pular apresentação” (o pulo é registrado à parte: nunca vira “assistido” nem “publicado”). `false` = só no
 * modo de teste da equipe (D196).
 */
export const DANI_SKIP_FOR_ALL = true;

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
  // D193: as 7 aulas da PostIQ do card B22 = pasta “Sistema MVF” do bucket (título e duração do protótipo conferem).
  "PostIQ: cadastro, plano e configurações": "l-postiq-cadastro-plano-e-configuracoes",
  "PostIQ: como adicionar créditos avulsos": "l-postiq-como-adicionar-creditos-avulsos",
  "PostIQ: vídeo IA UGC com produto na mão": "l-postiq-video-ia-ugc-com-produto-na-mao",
  "PostIQ: vídeo IA UGC vestindo o produto": "l-postiq-video-ia-ugc-vestindo-o-produto",
  "PostIQ: vídeo IA UGC sem produto nenhum (B-roll)": "l-postiq-video-ia-ugc-sem-produto-nenhum-b-roll",
  "PostIQ: vídeo IA UGC com produto na mesa": "l-postiq-video-ia-ugc-com-produto-na-mesa",
  "PostIQ: histórico e download de vídeos antigos": "l-postiq-historico-e-download-de-videos-antigos",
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

/**
 * Aulas dos cards ligadas pelo CONTEÚDO (D191, autorizado pelo operador): o título da Dani difere do catálogo por
 * palavra, complemento ou prefixo, mas a transcrição/descrição confirma que é a MESMA aula (evidência em
 * `docs/REDESIGN_DANI_PENDENCIAS_FINAIS.md` §D191). O card continua mostrando o título da Dani; o link abre a aula
 * oficial. Só vale se o título do catálogo for EXATAMENTE `catalogTitle` (há teste). Aula de outro assunto nunca entra.
 */
export const CARD_LESSON_SEMANTIC: Readonly<Record<string, { id: string; catalogTitle: string; evidence: string }>> = {
  "Como acessar a comunidade de avisos MVF": {
    id: "l-acesso-a-comunidade-de-avisos-mvf",
    catalogTitle: "Acesso à comunidade de avisos MVF",
    evidence: "transcrição 011 tem o título da Dani; inventário R2 já pareava os dois",
  },
  "A técnica do aquecimento": {
    id: "l-a-tecnica-do-aquecimento-o-plano-de-48h",
    catalogTitle: "A técnica do aquecimento: o plano de 48h",
    evidence: "mesmo título sem o complemento; transcrição 033",
  },
  "Critérios para escolher seu produto": {
    id: "l-criterios-para-escolher-um-produto",
    catalogTitle: "Critérios para escolher um produto",
    evidence: "transcrição 019 tem o título da Dani; inventário R2 já pareava os dois",
  },
  "Quais métricas importam · Como ver suas métricas na prática": {
    id: "l-quais-metricas-importar-e-por-que",
    catalogTitle: "Quais métricas importam e por quê?",
    evidence: "rótulo do B36 junta as duas aulas de métricas que o B29 cita (a 2ª entra como complementar)",
  },
  "Como planejar uma semana de conteúdo em um dia": {
    id: "l-como-planejar-uma-semana-de-conteudo-em-um-dia-na-pratica",
    catalogTitle: "Como planejar uma semana de conteúdo em um dia na prática",
    evidence: "mesmo título sem o complemento “na prática”; transcrição 043",
  },
  "Edição de vídeo no TikTok": {
    id: "l-como-editar-video-direto-no-tiktok",
    catalogTitle: "Como editar vídeo direto no TikTok",
    evidence: "única aula de edição no TikTok (transcrição 038)",
  },
  "Edição de vídeo no CapCut": {
    id: "l-como-editar-no-capcut",
    catalogTitle: "Como editar no CapCut",
    evidence: "única aula de edição no CapCut (transcrição 039)",
  },
  "Google Flow: criando uma imagem e vídeo POV": {
    id: "l-criando-uma-imagem-e-video-pov",
    catalogTitle: "Criando uma imagem e vídeo POV",
    evidence: "mesmo título sem o prefixo “Google Flow:”, módulo Laboratório de avatares, 11 min",
  },
  "Google Flow: criando vídeo POV": {
    id: "l-criando-video-pov",
    catalogTitle: "Criando vídeo POV",
    evidence: "mesmo título sem o prefixo “Google Flow:”, módulo Laboratório de avatares, 8 min",
  },
};

/**
 * Aulas COMPLEMENTARES por card (D191): aulas oficiais que ensinam um passo do card e que a Dani não citou.
 * Aparecem DEPOIS das aulas da Dani, com o título do catálogo e o rótulo “Aula complementar”, sem mudar nenhum
 * texto do card. Assistir nunca conclui tarefa. Só entra aula do catálogo oficial disponível (há teste).
 */
export const CARD_LESSON_COMPLEMENTS: Readonly<Record<string, readonly { id: string; why: string }[]>> = {
  B07: [{ id: "l-plano-de-execucao-metodo-30-30-30", why: "passo 1: “Siga a sua rotina 30-30-30”" }],
  B15: [
    { id: "l-como-buscar-produtos-campeoes", why: "B15 repete os passos de pesquisa do B13" },
    { id: "l-criterios-para-escolher-um-produto", why: "passos de afinidade, valor agregado e loja" },
  ],
  B18: [{ id: "l-regras-para-ser-parceira-numi", why: "card da parceria NUMI" }],
  B19: [{ id: "l-a-estrutura-de-todo-video-que-vende", why: "passos Gancho, Conteúdo e Chamada para ação" }],
  B28: [{ id: "l-o-que-nao-falar-nos-videos", why: "passos 2–3: o que não prometer e não falar" }],
  B29: [{ id: "l-onde-esta-o-erro", why: "card “Descubra onde está o erro” (visualizações, cliques, vendas)" }],
  B31: [
    { id: "l-painel-do-creator-como-navegar", why: "passos 1–5: painel de creator" },
    { id: "l-como-sacar-dinheiro-prazos", why: "passo 6: “Veja o saque”" },
  ],
  B36: [{ id: "l-como-ver-suas-metricas-na-pratica", why: "2ª aula do rótulo da Dani (“· Como ver suas métricas na prática”)" }],
  B40: [{ id: "l-a-estrutura-de-todo-video-que-vende", why: "gancho na tela nos primeiros segundos" }],
  B41: [
    { id: "l-a-estrutura-de-todo-video-que-vende", why: "ganchos com fala + ação nos primeiros 3 segundos" },
    { id: "l-quantos-videos-postar-por-dia", why: "passo 6: quantos vídeos postar por dia" },
  ],
};

/**
 * Prints que a Dani já fez e que faltavam em passos SEM imagem (D191, conferência visual dos 88 prints). Cada
 * entrada COPIA um quadro/print existente do protótipo (mesma imagem, mesma legenda e o mesmo círculo), só
 * reaproveitado no passo que pede exatamente aquilo. Nada é desenhado, recortado ou legendado de novo.
 * `step` = título EXATO do passo; só entra se o passo não tiver nenhum print (há teste).
 */
export const CARD_PRINT_ADDITIONS: readonly (
  | { card: string; step: string; from: string; guide: [string, string, number[], null][] }
  | { card: string; step: string; from: string; html: string }
)[] = [
  {
    card: "B19",
    step: "Gancho",
    from: "B07 passo 2, quadro 1 (s1: a lupa do Para você)",
    guide: [["s1", "Clique na lupa.", [89.5, 19, 8, 34], null]],
  },
  {
    card: "B40",
    step: "Gancho na tela",
    from: "B07 passo 2, quadro 1 (s1: a lupa do Para você)",
    guide: [["s1", "Clique na lupa.", [89.5, 19, 8, 34], null]],
  },
  {
    card: "B39",
    step: "Acompanhe os resultados",
    from: "B31 passo 4 (v9: GMV, itens vendidos e comissão estimada)",
    html: '<div class="print" style="margin-top:8px"><img src="/jornada-dani/v9.jpg" alt="Vendas no painel"><em class="anel" style="left:2%;top:38%;width:96%;height:60%"></em></div>',
  },
];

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
  status: "aprovado" as "aguardando_aprovacao" | "aprovado",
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
