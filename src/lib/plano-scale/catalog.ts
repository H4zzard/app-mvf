/**
 * Catálogo oficial dos blocos do plano MVF SCALE — B00 a B30, SEM B20 (o PDF não tem B20).
 *
 * Fonte: “FORMULÁRIO DE TRIAGEM – MVF SCALE_.pdf”, p. 6–18. Textos copiados do PDF; nada de
 * dicas próprias. Linhas “Dev:” ficam em `devNotes` (nunca exibidas). Condições são NOMES de
 * regra (avaliadas em `rules.ts`) — o catálogo é só conteúdo.
 *
 * IDs: tarefas = `t-s-<bloco>-<key>` (formato compatível com `user_task_progress`). Nunca
 * renomear uma chave publicada; variantes materialmente diferentes têm chaves próprias.
 */
import type { BlockDef, BlockId, LessonRef, LessonRefId, StageDef } from "./types.ts";
import { applyEditorial, parseEditorial, type EditorialFile } from "./editorial.ts";
import editorialRaw from "../../content/scale-editorial.json" with { type: "json" };

export const METHODOLOGY_VERSION = "mvf-scale-metodologia-1" as const;

/** Regra metodológica do PDF (p. 5 e 9): o TikTok libera o Shop com 1.000 seguidores. A validar antes da produção. */
export const SHOP_FOLLOWER_THRESHOLD = 1000;
/** Meta de crescimento (p. 9): 7 dias. Não é garantia; usada só para destacar o B08. */
export const GROWTH_HIGHLIGHT_DAYS = 7;

/**
 * Ligação ao catálogo OFICIAL (D183): só quando o título da aula é IDÊNTICO ao citado no PDF
 * (ignorando maiúsculas, acentos e pontuação). Parecido não liga: as propostas (comentários que vendem,
 * métricas que importam, violação × punição, Módulo 4 = NUMI) aguardam a equipe em docs/CATALOGO_AULAS_R2.md.
 * Abrir a aula nunca conclui tarefa.
 */
export const LESSON_REFS: Readonly<Record<LessonRefId, LessonRef>> = {
  "aula-cadastro-tiktok-shop": { id: "aula-cadastro-tiktok-shop", title: "Como se cadastrar no TikTok Shop", pdfModule: "Módulo 9", pdfPage: 10, catalogLessonId: "l-como-se-cadastrar-no-tiktok-shop" },
  "aula-vitrine": { id: "aula-vitrine", title: "Como criar sua vitrine no perfil e adicionar produtos", pdfModule: "Módulo 9", pdfPage: 10, catalogLessonId: "l-como-criar-sua-vitrine-no-perfil-e-adicionar-produtos" },
  "aula-link-produto": { id: "aula-link-produto", title: "Como colocar o link do produto no seu vídeo", pdfModule: "Módulo 9", pdfPage: 11, catalogLessonId: "l-como-colocar-o-link-do-produto-no-seu-video" },
  "aula-sacar-dinheiro": { id: "aula-sacar-dinheiro", title: "Como sacar dinheiro + prazos", pdfModule: "Módulo 9", pdfPage: 11, catalogLessonId: "l-como-sacar-dinheiro-prazos" },
  "aula-comentarios-que-vendem": { id: "aula-comentarios-que-vendem", title: "Respondendo comentários que vendem", pdfModule: "Módulo 8", pdfPage: 15, catalogLessonId: null },
  "aula-metricas-importam": { id: "aula-metricas-importam", title: "Quais métricas importam", pdfModule: "Módulo 9", pdfPage: 18, catalogLessonId: null },
  "aula-metricas-na-pratica": { id: "aula-metricas-na-pratica", title: "Como ver suas métricas na prática", pdfModule: "Módulo 9", pdfPage: 18, catalogLessonId: "l-como-ver-suas-metricas-na-pratica" },
  "aula-multiplicacao": { id: "aula-multiplicacao", title: "Aula de multiplicação de vídeos", pdfModule: null, pdfPage: 14, catalogLessonId: null },
  "aula-violacao": { id: "aula-violacao", title: "O que fazer se tomar violação", pdfModule: null, pdfPage: 17, catalogLessonId: null },
  "modulo-4-numi": { id: "modulo-4-numi", title: "Módulo 4 (NUMI)", pdfModule: "Módulo 4", pdfPage: 12, catalogLessonId: null },
  "tutorial-postiq": { id: "tutorial-postiq", title: "Passo a passo da PostIQ", pdfModule: null, pdfPage: 13, catalogLessonId: null },
};

export const STAGES: readonly StageDef[] = [
  { number: 0, title: "Antes de tudo", blocks: ["B00", "B01", "B25"] },
  {
    number: 1,
    title: "Conta e perfil",
    intro: "O seu perfil precisa passar confiança. Quanto mais confiança, mais as pessoas compram o que você indica.",
    blocks: ["B02", "B03", "B04", "B05", "B06"],
  },
  { number: 2, title: "Crescimento (meta: 7 dias)", blocks: ["B07", "B08"] },
  { number: 3, title: "TikTok Shop", blocks: ["B09", "B10", "B11", "B12"] },
  {
    number: 4,
    title: "Produto",
    intro: "Iniciante trabalha um produto por vez. Grave pelo menos 20 vídeos dele antes de decidir trocar.",
    blocks: ["B13", "B14", "B15", "B16", "B17", "B18"],
  },
  { number: 5, title: "Conteúdo", blocks: ["B19", "B21", "B22"] },
  { number: 6, title: "Rotina", blocks: ["B23", "B24"] },
  { number: 7, title: "Meta", blocks: ["B26", "B27"] },
  { number: 8, title: "Proteção e ajuste", blocks: ["B28", "B29", "B30"] },
];

/** Mensagem do PDF (p. 9) para a Etapa 3 antes de liberar. */
export const SHOP_LOCK_MESSAGE = "Libera com 1.000 seguidores";

export const BIO_MODELS = [
  "Mostro os produtos que eu testo e indico só os que eu AMO✨ Veja minha vitrine 👇",
  "Mostro os produtos que eu uso e que valem a pena (e os que não) Veja meus favoritos 👇",
  "Testo e indico só o que funciona de verdade.",
  "Só indico o que eu realmente gosto na minha vitrine 👇",
  "Amiga que vai te ajudar a encontrar produtos no precinho aqui 👇🩷",
  "comprinhas que valem a pena 🩷✨",
  "testando coisas do dia a dia que valem muito a pena! ✨Mas eu só indico o que eu AMO MUITO 🩷",
  "Coisinhas que eu uso e indico pras amigas 🩷✨",
  "descobrindo produtos bons e indicando o que funciona aqui 💛",
  "Sua amiga que te indica os melhores produtinhos 💛✨",
] as const;

export const HANDLE_MODELS = ["@nome.dicas", "@nomesobrenome", "@dicasdanome", "@nome.daily", "@dailydanome", "@nome.rotina", "@rotinadanome", "@nomedicasdaily"] as const;

/**
 * Multiplicação de vídeos (p. 14) — FONTE ESTRUTURADA ÚNICA. Números do PDF, sem alteração.
 * A tabela exibida (`MULTIPLICATION_TABLE`) e a calculadora (`multiplication.ts`) derivam daqui.
 * `formula` é o texto da coluna “Como montar” como está no PDF (um teste confere com os números).
 */
export const MULTIPLICATION_PLANS = [
  { perDay: 1, hooks: 3, developments: 2, free: 1, broll: 0, blocks: 0, formula: "3 ganchos x 2 desenvolvimentos + 1 livre", ready: 7 },
  { perDay: 2, hooks: 4, developments: 3, free: 1, broll: 1, blocks: 0, formula: "4 x 3 + 1 livre + 1 B-roll", ready: 14 },
  { perDay: 3, hooks: 5, developments: 4, free: 0, broll: 1, blocks: 0, formula: "5 x 4 + 1 B-roll", ready: 21 },
  { perDay: 5, hooks: 8, developments: 4, free: 2, broll: 1, blocks: 0, formula: "8 x 4 + 2 livres + 1 B-roll", ready: 35 },
  { perDay: 10, hooks: 0, developments: 0, free: 0, broll: 0, blocks: 4, formula: "4 blocos completos", ready: 88 },
  { perDay: 20, hooks: 0, developments: 0, free: 0, broll: 0, blocks: 7, formula: "7 blocos completos", ready: 154 },
  { perDay: 30, hooks: 0, developments: 0, free: 0, broll: 0, blocks: 10, formula: "10 blocos completos", ready: 220 },
  { perDay: 40, hooks: 0, developments: 0, free: 0, broll: 0, blocks: 13, formula: "13 blocos completos", ready: 286 },
] as const;

/** Bloco completo (p. 14): 6 ganchos x 3 desenvolvimentos + 2 livres + 2 B-roll = 22 vídeos. */
export const FULL_BLOCK = { hooks: 6, developments: 3, free: 2, broll: 2, total: 22 } as const;

/** Tabela de multiplicação (p. 14), derivada de `MULTIPLICATION_PLANS` (colunas do PDF). */
export const MULTIPLICATION_TABLE = {
  columns: ["Por dia", "Por semana", "Como montar", "Vídeos prontos"],
  rows: MULTIPLICATION_PLANS.map((r) => [String(r.perDay), String(r.perDay * 7), r.formula, String(r.ready)]),
};

/** Roteiro de 30 dias (p. 16), linhas pela meta (pergunta 21). Conferido na imagem da página. */
export const THIRTY_DAY_TABLE = {
  columns: ["Meta", "Semana 1", "Semana 2", "Semana 3", "Semana 4"],
  rows: {
    primeira_venda: ["Primeira venda", "Perfil e produto", "20 vídeos em andamento", "Completar 20 e ler os números", "Repetir o que funcionou ou ver o que precisa mudar"],
    chegar_2_mil_seguidores: [
      "Chegar a 2 mil seguidores",
      "Perfil e lives de seguidor todos os dias: chegar a 2 mil",
      "Começar os 20 vídeos do produto",
      "Completar 20 e ler os números",
      "Repetir o que funcionou ou ver o que precisa mudar",
    ],
    vender_com_constancia: ["Vender com constância", "Ler números dos produtos atuais", "Mais vídeos do que vende", "Repost e comentários", "Testar um segundo produto pra achar produto campeão"],
    aumentar_comissao: [
      "Aumentar comissão",
      "Achar o vídeo que mais vendeu",
      "Multiplicar pelo menos 20 vídeos dele com ganchos e conteúdos diferentes",
      "Ver o que está performando melhor",
      "Novo produto candidato a campeão",
    ],
  },
} as const;

/**
 * Atalhos de cada semana do roteiro de 30 dias para blocos JÁ existentes (Etapa 05).
 * PROPOSTA COMPLEMENTAR de UX (não está no PDF; a validar pela equipe). Nunca cria tarefa: só
 * vira link se o bloco estiver na jornada ativa da aluna (mesma validação do motor).
 */
export const THIRTY_DAY_LINKS: Readonly<Record<keyof typeof THIRTY_DAY_TABLE.rows, readonly (readonly BlockId[])[]>> = {
  primeira_venda: [["B02", "B03", "B04", "B05", "B06", "B13"], ["B19", "B21", "B22", "B23"], ["B29"], ["B30", "B29"]],
  chegar_2_mil_seguidores: [["B02", "B03", "B04", "B05", "B06", "B07", "B08"], ["B19", "B21", "B22", "B23"], ["B29"], ["B30", "B29"]],
  vender_com_constancia: [["B29"], ["B23", "B30"], ["B30", "B24"], ["B13"]],
  aumentar_comissao: [["B30", "B29"], ["B23"], ["B29"], ["B13"]],
};

/** Nível (p. 16), pela faixa da pergunta 9 (ID da opção, nunca valor numérico). */
export const LEVEL_TABLE = {
  columns: ["Comissão", "Nível", "Foco"],
  rows: {
    nada: ["Nada ainda", "Iniciante", "Primeira venda, um produto"],
    ate_500: ["Até R$ 500", "Começando", "Repetir o que já vendeu"],
    de_500_a_3_mil: ["R$ 500 a 3 mil", "Em crescimento", "Mais vídeos por dia"],
    de_3_a_10_mil: ["R$ 3 a 10 mil", "Avançada", "Mais produtos campeões"],
    acima_10_mil: ["Acima de R$ 10 mil", "Escala", "Vários produtos e rotina em lote"],
  },
} as const;

/** Maior trava (p. 15): texto fixo por opção da pergunta 20. */
export const BLOCKER_TEXTS = {
  vergonha: "Grave 15 segundos sem postar. Depois poste em terceira pessoa ou B-roll. Compare seu vídeo de hoje com o de amanhã.",
  nao_sei_o_que_falar: "Modele o gancho de um vídeo que já vende. Fale do produto como falaria com uma amiga.",
  nao_sei_escolher_produto: "Comece pelo que você tem em casa e siga o B13.",
  falta_de_tempo: "Siga o 30-30-30 e grave a semana de uma vez seguindo o método de multiplicação de vídeos.",
  nao_sei_editar: "Use o editor do TikTok ou o CapCut: cortar, texto e música. Ou use IA para editar automaticamente.",
  postei_e_nao_vendi: "Veja o B29 e faça os 20 vídeos antes de desistir do produto.",
} as const;

/** Blocos citados pelos textos da maior trava (p. 15). Viram atalho interno só se o bloco estiver no plano. */
export const BLOCKER_LINKS: Readonly<Record<keyof typeof BLOCKER_TEXTS, readonly BlockId[]>> = {
  vergonha: [],
  nao_sei_o_que_falar: [],
  nao_sei_escolher_produto: ["B13"],
  falta_de_tempo: ["B23"],
  nao_sei_editar: [],
  postei_e_nao_vendi: ["B29"],
};

/**
 * Prompt OFICIAL da foto de personagem (p. 8). `{cabelo}` = uma das opções do PDF. Montado por
 * substituição simples (sem IA); a aluna copia e usa no Gemini.
 */
export const AVATAR_PROMPT_TEMPLATE =
  "Crie uma foto realista de uma mulher brasileira, natural, cabelos {cabelo}, tirando uma foto no espelho, com o celular no rosto. Essa foto vai ser usada de perfil em uma rede social, então ela precisa ser nítida. Anexei um exemplo de foto pra você ter referência.";
export const AVATAR_HAIR_OPTIONS = ["castanhos", "loiros", "ruivos", "crespos", "ondulados"] as const;

/** Catálogo ESTRUTURAL (regras, IDs e textos do PDF). Textos publicados pela equipe: `scale-editorial.json`. */
export const STRUCTURAL_BLOCKS: readonly BlockDef[] = [
  /* ---------------- Etapa 0 ---------------- */
  {
    id: "B00",
    title: "Abertura",
    stage: 0,
    pdfPages: [6],
    appearsText: "sempre",
    appliesWhen: "sempre",
    items: [
      {
        key: "texto",
        kind: "explicacao",
        text: "{nome}, esse é o seu plano. Ele foi montado para o momento em que você está hoje. Siga a ordem, uma tarefa de cada vez. A sua comparação é com quem você era ontem.",
      },
    ],
    devNotes: [],
    editorial: "texto_pdf",
  },
  {
    id: "B01",
    title: "Vender no Brasil morando fora",
    stage: 0,
    pdfPages: [6, 7],
    appearsText: "pergunta 2 = Não",
    appliesWhen: "fora_do_brasil",
    items: [
      { key: "1", kind: "tarefa", text: "Baixe uma VPN no celular: ProtonVPN ou Windscribe. A versão gratuita funciona." },
      { key: "2", kind: "tarefa", text: "Ative a VPN e escolha Brasil." },
      { key: "3", kind: "tarefa", text: "Com a VPN ligada, abra o TikTok. Se for criar a conta, selecione Brasil como país." },
      { key: "4", kind: "tarefa", text: "Ligue a VPN sempre antes de entrar no TikTok." },
    ],
    devNotes: ["logo depois entra o B25 (maior trava), cujo texto está na Etapa 6 deste documento."],
    externalReview:
      "Procedimento com VPN: exige aprovação operacional e validação das regras do TikTok Shop para quem mora fora do Brasil antes de publicar. O app não integra VPN.",
    editorial: "aguarda_aprovacao_operacional",
  },
  {
    id: "B25",
    title: "Sua maior trava",
    stage: 0,
    pdfPages: [15],
    appearsText: "pergunta 20, na Etapa 0",
    appliesWhen: "sempre",
    items: [{ key: "texto", kind: "explicacao", text: "", pickTextBy: { field: "trava", texts: BLOCKER_TEXTS, links: BLOCKER_LINKS } }],
    devNotes: [],
    editorial: "texto_pdf",
  },
  /* ---------------- Etapa 1 ---------------- */
  {
    id: "B02",
    title: "Criar a conta do jeito certo",
    stage: 1,
    pdfPages: [7],
    appearsText: "pergunta 12 = Sem conta, ou 8 = Sem perfil",
    appliesWhen: "criar_conta",
    items: [
      { key: "1", kind: "tarefa", title: "E-mail do negócio", expected: "Você tem um e-mail novo, usado só para o negócio.", text: "Crie um e-mail novo, só para o negócio." },
      { key: "2", kind: "tarefa", title: "Conta com esse e-mail", expected: "A conta do TikTok foi criada com o e-mail novo, sem entrar por outra rede social.", text: "Crie a conta do TikTok com esse e-mail. Não entre com outra rede social." },
      { key: "3", kind: "tarefa", title: "Conta pessoal", expected: "A conta está como pessoal, não comercial.", text: "Recomendação do método: deixe a conta como pessoal, e não comercial. As opções de conta do TikTok mudam; na dúvida, confira nas aulas oficiais." },
      { key: "4", kind: "tarefa", title: "Verificação em duas etapas", expected: "A verificação em duas etapas está ligada na sua conta.", text: "Ative a verificação em duas etapas. É ali que o seu dinheiro vai ficar." },
      { key: "5", kind: "tarefa", title: "Diretrizes da Comunidade", expected: "Você leu as Diretrizes da Comunidade por 10 minutos.", text: "Leia as Diretrizes da Comunidade por 10 minutos." },
    ],
    devNotes: [],
    externalReview: "Procedimentos do TikTok (tipo de conta, verificação) a confirmar antes da produção.",
    editorial: "texto_pdf",
  },
  {
    id: "B03",
    title: "Conferir a conta que você já tem",
    stage: 1,
    pdfPages: [7, 8],
    appearsText: "pergunta 12 = Não ou Não sei, ou 12 = Sim sem ter marcado “Já fiz”. Se o B02 aparecer, o B03 não aparece.",
    appliesWhen: "conferir_conta",
    hideWhenComplete: true,
    items: [
      { key: "1", kind: "tarefa", title: "Conta pessoal", text: "A conta é pessoal? O método recomenda conta pessoal. Se estiver como comercial, confira nas aulas oficiais antes de mudar." },
      { key: "2", kind: "tarefa", title: "Público certo", text: "O público dessa conta é o mesmo que vai comprar de você? Se não for, crie uma conta nova." },
      { key: "3", kind: "tarefa", title: "Conta pública", text: "A conta está pública?" },
      { key: "4", kind: "tarefa", title: "Verificação em duas etapas", text: "A verificação em duas etapas está ligada?" },
      { key: "comparar", kind: "explicacao", text: "Agora confira a cara do seu perfil. Compare com os exemplos e marque Está certo ou Ajustar em cada item." },
      {
        key: "tabela-certo-errado",
        kind: "tabela",
        text: "Exemplos certo e errado",
        table: {
          columns: ["Item", "Certo", "Errado"],
          rows: [
            ["Foto (com a sua imagem)", "Rosto nítido, boa luz, receptiva", "Escura, de longe, em grupo, filtro pesado ou logotipo"],
            ["Foto (100% IA)", "Parece uma pessoa real", "Parece imagem de IA"],
            ["Nome", "Seu nome ou o da personagem: \"Ana Souza\"", "Nome de loja ou de produto: \"Loja da Ana\""],
            ["@", "@dicasdaana, @rotinadaana, @anaindica", "@ana84729, @cremesdabeleza"],
            ["Bio", "\"Sua amiga que te indica os melhores produtinhos 💛\"", "Textão, nome de produto ou promessa: \"Creme que acaba com a celulite\""],
          ],
        },
      },
      { key: "conferencia", kind: "escolha", text: "Está certo / Ajustar em cada item (foto, nome, @, bio)." },
    ],
    devNotes: [
      "mostrar os exemplos de foto em imagem.",
      "\"Está certo\" marca o B04 (foto), B05 (nome e @) ou B06 (bio) como feito.",
      "\"Ajustar\" abre o bloco correspondente. Nome e @ são marcados separados, e o B05 só conta como feito com os dois certos.",
    ],
    externalReview: "Procedimentos do TikTok a confirmar antes da produção.",
    editorial: "texto_pdf",
  },
  {
    id: "B04",
    title: "Foto de perfil",
    stage: 1,
    pdfPages: [8],
    appearsText: "sempre, até “Já fiz”",
    appliesWhen: "sempre",
    hideWhenComplete: true,
    items: [
      { key: "img-1", kind: "tarefa", when: "imagem", group: "Com a minha imagem", text: "Use uma foto sua, bem iluminada e receptiva. Nunca logotipo de produto." },
      { key: "img-2", kind: "tarefa", when: "imagem", group: "Com a minha imagem", text: "Coloque em Perfil > Editar perfil > Alterar foto." },
      { key: "ia-1", kind: "tarefa", when: "ia", group: "100% IA", text: "Pesquise no Google: menina tirando foto com o celular no rosto pinterest. Salve uma foto como referência." },
      {
        key: "ia-2",
        kind: "tarefa",
        when: "ia",
        group: "100% IA",
        text: `No Gemini, envie a foto e cole: "${AVATAR_PROMPT_TEMPLATE.replace("{cabelo}", `[${AVATAR_HAIR_OPTIONS.join("/")}]`)}"`,
      },
      { key: "ia-3", kind: "tarefa", when: "ia", group: "100% IA", text: "Confira se parece uma pessoa real, salve e coloque no perfil." },
      { key: "exemplos", kind: "referencia_visual", text: "Exemplo certo e errado em foto.", printPending: true },
    ],
    devNotes: ["mostrar um exemplo certo e um errado em foto."],
    editorial: "texto_pdf",
  },
  {
    id: "B05",
    title: "Nome e @",
    stage: 1,
    pdfPages: [8],
    appearsText: "sempre, até “Já fiz”",
    appliesWhen: "sempre",
    hideWhenComplete: true,
    items: [
      { key: "modelos", kind: "alternativas", text: "Escolha um @ simples e neutro, sem nome de produto nem de nicho:", options: HANDLE_MODELS },
      { key: "arroba", kind: "confirmacao", text: "Escolha um @ simples e neutro, sem nome de produto nem de nicho." },
      { key: "nome-img", kind: "confirmacao", when: "imagem", text: "No nome do perfil, use o seu nome." },
      { key: "nome-ia", kind: "confirmacao", when: "ia", text: "No perfil 100% IA, o nome da personagem." },
      { key: "nao-trave", kind: "explicacao", text: "Não trave aqui. O @ não precisa ser perfeito." },
    ],
    devNotes: ["Nome e @ são marcados separados, e o B05 só conta como feito com os dois certos (p. 8)."],
    editorial: "texto_pdf",
  },
  {
    id: "B06",
    title: "Bio magnética",
    stage: 1,
    pdfPages: [8, 9],
    appearsText: "sempre, até “Já fiz”",
    appliesWhen: "sempre",
    hideWhenComplete: true,
    items: [
      { key: "1", kind: "tarefa", text: "Escolha um modelo, ajuste e cole na bio. Bio curta, sem nome de produto e sem promessa." },
      { key: "modelos", kind: "alternativas", text: "Modelos de bio", options: BIO_MODELS },
      { key: "seletor", kind: "escolha", text: "Escolher, editar e copiar o modelo." },
    ],
    devNotes: [],
    editorial: "texto_pdf",
  },
  /* ---------------- Etapa 2 ---------------- */
  {
    id: "B07",
    title: "Chegar a 1.000 seguidores",
    stage: 2,
    pdfPages: [9],
    appearsText: "Shop liberado = não",
    appliesWhen: "shop_nao_liberado",
    items: [
      { key: "intro", kind: "explicacao", text: "O marco do método é chegar a 1.000 seguidores, número que hoje costuma liberar o TikTok Shop. A meta é chegar lá em 7 dias. Chegar ao número não garante a liberação: quem decide é o TikTok." },
      { key: "1", kind: "tarefa", related: { blocks: ["B23"] }, text: "Faça o aquecimento todos os dias (B23)." },
      { key: "2", kind: "tarefa", text: "Entre em lives de crescimento todos os dias. Procure na aba \"Pra você\"." },
      { key: "3", kind: "tarefa", related: { stages: [4, 5] }, text: "Já poste vídeos do seu produto (Etapas 4 e 5), mesmo sem o carrinho laranja. Você treina e ensina o algoritmo quem é o seu público." },
      { key: "4", kind: "confirmacao", milestone: "mil_seguidores", text: "Quando chegar a 1.000, toque em \"Cheguei a 1.000 seguidores\"." },
      {
        key: "aviso",
        kind: "explicacao",
        text: "Seguidor de live não é cliente: ele ajuda a liberar o Shop, quem compra chega pelo seu conteúdo. O TikTok pode remover seguidores que considerar artificiais, então o prazo varia.",
      },
    ],
    devNotes: [
      "não pedir venda por biosite nem link nesta etapa. No vídeo, o final sugerido é \"me segue pra ver mais\".",
      "Se após 7 dias ela não tocou no botão, mostrar o B08 em destaque.",
    ],
    externalReview: "Regra de 1.000 seguidores do TikTok: validar antes da produção (configurável em SHOP_FOLLOWER_THRESHOLD).",
    editorial: "texto_pdf",
  },
  {
    id: "B08",
    title: "Vídeos de engajamento (reforço)",
    stage: 2,
    pdfPages: [9],
    appearsText: "dentro da Etapa 2 (destaque após 7 dias sem o marco)",
    appliesWhen: "shop_nao_liberado",
    items: [
      { key: "1", kind: "tarefa", text: "Poste vídeos que não falam de produto: POV de situação que seu público vive, frases de \"isso sou eu\", trends em alta." },
      { key: "2", kind: "tarefa", text: "Pare quando liberar o Shop e foque nos vídeos de produto." },
    ],
    devNotes: [],
    editorial: "texto_pdf",
  },
  /* ---------------- Etapa 3 ---------------- */
  {
    id: "B09",
    title: "Cadastro de afiliada",
    stage: 3,
    pdfPages: [9, 10],
    appearsText: "pergunta 7 = Não criei",
    appliesWhen: "afiliada_nao_criei",
    items: [
      { key: "intro", kind: "explicacao", text: "Os caminhos abaixo são uma referência e podem mudar conforme a versão do aplicativo. A aprovação, os prazos e os requisitos são decididos pelo TikTok." },
      { key: "1", kind: "tarefa", printPending: true, title: "Documentos e conta bancária", expected: "CPF, documento com foto e conta bancária no seu nome separados. Nada disso é enviado ao app.", text: "Separe CPF, documento com foto (RG ou CNH) e uma conta bancária no seu nome." },
      { key: "2", kind: "tarefa", printPending: true, title: "Perfil", expected: "Você está no seu perfil, no TikTok.", text: "Abra o TikTok e toque em Perfil." },
      { key: "3", kind: "tarefa", printPending: true, title: "Menu", expected: "O menu das três linhas está aberto.", text: "Toque nas três linhas (menu), no alto da tela." },
      { key: "4", kind: "tarefa", printPending: true, title: "TikTok Studio", expected: "O TikTok Studio está aberto.", text: "Toque em TikTok Studio." },
      { key: "5", kind: "tarefa", printPending: true, title: "TikTok Shop para criadores", expected: "A área TikTok Shop para criadores está aberta.", text: "Toque em TikTok Shop para criadores." },
      { key: "6", kind: "tarefa", printPending: true, title: "Inscrição", expected: "A inscrição como CPF foi enviada.", text: "Confira os requisitos e toque em Inscrever-se. Comece como CPF." },
      { key: "7", kind: "tarefa", printPending: true, approvalStep: true, title: "Análise do TikTok", expected: "Quando o TikTok aprovar, marque “Fui aprovada”. Enquanto isso, siga as outras tarefas do plano.", text: "Aguarde a análise do TikTok." },
      { key: "8", kind: "tarefa", printPending: true, waitsFor: "7", title: "Verificação e dados fiscais", expected: "Verificação de identidade e dados fiscais preenchidos no TikTok.", text: "Aprovada, faça a verificação de identidade e preencha os dados fiscais." },
      { key: "9", kind: "tarefa", printPending: true, waitsFor: "7", title: "Conta bancária", expected: "Conta bancária do mesmo CPF cadastrada no TikTok.", text: "Cadastre a conta bancária para receber. Ela precisa ser do mesmo CPF." },
      { key: "aula", kind: "aula", text: "Como se cadastrar no TikTok Shop", lesson: "aula-cadastro-tiktok-shop" },
    ],
    devNotes: ["um print por passo e o vídeo da aula \"Como se cadastrar no TikTok Shop\" (Módulo 9)."],
    externalReview: "Requisitos e passos do cadastro de afiliada do TikTok: validar antes da produção. O app não coleta CPF, documentos nem dados bancários.",
    editorial: "texto_pdf",
  },
  {
    id: "B10",
    title: "Cadastro não aprovado",
    stage: 3,
    pdfPages: [10],
    appearsText: "pergunta 7 = Não aprovada",
    appliesWhen: "afiliada_nao_aprovada",
    items: [
      { key: "1", kind: "tarefa", title: "Motivo", expected: "Você sabe o motivo informado pelo TikTok.", text: "Leia o motivo informado pelo TikTok." },
      { key: "2", kind: "tarefa", title: "Reenvio", expected: "A correção foi enviada no prazo indicado pelo TikTok.", text: "Corrija e envie de novo no prazo indicado pelo TikTok. O reenvio não garante a aprovação." },
      { key: "3", kind: "tarefa", support: true, title: "Suporte do MVF", expected: "Você falou com o suporte do MVF sobre o motivo.", text: "Se não entender o motivo, chame o suporte do MVF." },
    ],
    devNotes: [],
    externalReview: "Prazos e reenvio do TikTok: validar antes da produção.",
    editorial: "texto_pdf",
  },
  {
    id: "B11",
    title: "Vitrine",
    stage: 3,
    pdfPages: [10],
    appearsText: "pergunta 13 = Ainda não ou Não sei",
    appliesWhen: "vitrine_falta",
    recommendedAfter: ["B13"],
    pendingInfoWhen: {
      rule: "vitrine_nao_respondida",
      text: "Você ainda não tinha conta quando respondeu a triagem. Depois de criar a conta, revise a pergunta da vitrine nas suas respostas.",
    },
    items: [
      { key: "intro", kind: "explicacao", text: "A vitrine é a sua loja dentro do TikTok: é onde ficam os produtos que você vende. Os caminhos abaixo são uma referência e podem mudar conforme a versão do aplicativo." },
      { key: "1", kind: "tarefa", printPending: true, title: "TikTok Shop para criadores", expected: "A área TikTok Shop para criadores está aberta.", text: "Toque em Perfil > três linhas > TikTok Studio > TikTok Shop para criadores." },
      { key: "2", kind: "tarefa", printPending: true, title: "Marketplace de afiliados", expected: "O Marketplace de afiliados do TikTok está aberto.", text: "Entre no Marketplace de afiliados." },
      { key: "3", kind: "tarefa", printPending: true, related: { blocks: ["B13"] }, title: "Pesquisar o produto", expected: "O produto escolhido aparece na busca.", text: "Pesquise o produto que você escolheu. Se ainda não escolheu, faça o B13 e volte aqui." },
      { key: "4", kind: "tarefa", printPending: true, title: "Conferir o produto", expected: "Você conferiu a loja, as avaliações e a comissão.", text: "Abra o produto e confira a loja, as avaliações e a comissão." },
      { key: "5", kind: "tarefa", printPending: true, title: "Adicionar à vitrine", expected: "Você tocou em Adicionar à vitrine.", text: "Toque em Adicionar à vitrine. Alguns produtos passam por análise antes de aparecer." },
      { key: "6", kind: "tarefa", printPending: true, title: "Conferir no perfil", expected: "O produto aparece na vitrine do seu perfil.", text: "Volte ao seu perfil, abra a vitrine e confira se o produto está lá." },
      { key: "aula", kind: "aula", text: "Como criar sua vitrine no perfil e adicionar produtos", lesson: "aula-vitrine" },
    ],
    devNotes: ["um print por passo e o vídeo da aula \"Como criar sua vitrine no perfil e adicionar produtos\" (Módulo 9)."],
    externalReview: "Caminho de telas do TikTok: validar antes da produção.",
    editorial: "texto_pdf",
  },
  {
    id: "B12",
    title: "Carrinho laranja e dinheiro",
    stage: 3,
    pdfPages: [10, 11],
    appearsText: "Etapa 3 (sem condição própria no PDF)",
    appliesWhen: "sempre",
    items: [
      { key: "carrinho-1", kind: "tarefa", group: "Como colocar o carrinho laranja no vídeo", printPending: true, title: "Gravar ou carregar", expected: "O vídeo está aberto no editor do TikTok.", text: "Grave o vídeo no TikTok ou toque em Carregar para subir um da galeria." },
      { key: "carrinho-2", kind: "tarefa", group: "Como colocar o carrinho laranja no vídeo", printPending: true, title: "Tela de publicação", expected: "Você está na tela de publicação.", text: "Edite e avance até a tela de publicação." },
      { key: "carrinho-3", kind: "tarefa", group: "Como colocar o carrinho laranja no vídeo", printPending: true, title: "Adicionar link", expected: "A lista de Produtos está aberta.", text: "Toque em Adicionar link e escolha Produtos." },
      { key: "carrinho-4", kind: "tarefa", group: "Como colocar o carrinho laranja no vídeo", printPending: true, title: "Escolher o produto", expected: "O produto do vídeo foi adicionado.", text: "Toque em Adicionar no produto que aparece no vídeo. Tem que ser exatamente o mesmo." },
      { key: "carrinho-5", kind: "tarefa", group: "Como colocar o carrinho laranja no vídeo", printPending: true, title: "Nome curto", expected: "O nome curto do link está confirmado.", text: "Escreva o nome curto que vai aparecer no link e confirme." },
      { key: "carrinho-6", kind: "tarefa", group: "Como colocar o carrinho laranja no vídeo", printPending: true, title: "Publicar e conferir", expected: "O carrinho laranja aparece no vídeo publicado.", saleVideo: true, text: "Publique e confira se o carrinho laranja apareceu." },
      { key: "dinheiro-1", kind: "tarefa", group: "Como acompanhar e sacar o dinheiro", printPending: true, title: "Painel do creator", expected: "O painel TikTok Shop para criadores está aberto.", text: "Abra o painel do creator (TikTok Shop para criadores)." },
      { key: "dinheiro-2", kind: "tarefa", group: "Como acompanhar e sacar o dinheiro", printPending: true, title: "Conta bancária", expected: "Você conferiu a conta bancária cadastrada no TikTok.", text: "Confira a sua conta bancária cadastrada." },
      { key: "dinheiro-3", kind: "tarefa", group: "Como acompanhar e sacar o dinheiro", printPending: true, title: "Saldo e prazos", expected: "Você sabe onde ver o saldo e os prazos de saque.", text: "Veja o saldo e os prazos na área de saque do TikTok Shop." },
      { key: "aula-link", kind: "aula", text: "Como colocar o link do produto no seu vídeo", lesson: "aula-link-produto" },
      { key: "aula-saque", kind: "aula", text: "Como sacar dinheiro + prazos", lesson: "aula-sacar-dinheiro" },
    ],
    devNotes: ["um print por passo e os vídeos das aulas \"Como colocar o link do produto no seu vídeo\" e \"Como sacar dinheiro + prazos\" (Módulo 9)."],
    externalReview: "Regras de pagamento, saque e dia de transferência do TikTok: validar antes da produção.",
    editorial: "texto_pdf",
  },
  /* ---------------- Etapa 4 ---------------- */
  {
    id: "B13",
    title: "Como escolher produto campeão",
    stage: 4,
    pdfPages: [11],
    appearsText: "sempre. Recolhido se pergunta 14 = Sim e uso.",
    appliesWhen: "sempre",
    items: [
      { key: "1", kind: "tarefa", text: "Olhe no Kalodata o que mais vende no TikTok. É o ponto de partida, não a lista final." },
      { key: "2", kind: "tarefa", text: "Afinidade: o seu público compraria isso?" },
      { key: "3", kind: "tarefa", text: "Valor agregado: parece mais caro do que custa?" },
      {
        key: "4",
        kind: "tarefa",
        text: "Critérios do método MVF (não são exigências do TikTok). Métricas dos últimos 7 dias: CTR de pelo menos 4%; conversão de pelo menos 10% (quem comprou dividido por quem pôs no carrinho); no máximo 2.000 criadores vendendo.",
      },
      { key: "5", kind: "tarefa", text: "Loja: com avaliações reais e entregas. Pelo método, menos de 50 vendas e nenhum review, não afilie." },
      { key: "6", kind: "tarefa", text: "Link: teste o mais barato, depois o anunciado, depois o da loja mais forte." },
      { key: "conjunto", kind: "explicacao", text: "Nenhuma métrica decide sozinha: olhe o conjunto." },
    ],
    devNotes: [],
    externalReview: "Critérios numéricos (CTR 4%, conversão 10%, 2.000 criadores, 50 vendas) são conteúdo metodológico versionado; não são garantia de venda.",
    editorial: "texto_pdf",
  },
  {
    id: "B14",
    title: "Comece pelo que você tem em casa",
    stage: 4,
    pdfPages: [11],
    appearsText: "com a minha imagem. Se pergunta 15 = Sim, mostrar os itens que ela escreveu.",
    appliesWhen: "imagem",
    items: [
      { key: "seus-produtos", kind: "explicacao", when: "produtos_em_casa_sim", text: "Os produtos que você tem em casa: {quais}" },
      { key: "1", kind: "tarefa", text: "Procure no TikTok Shop o mesmo produto que você tem. Não vale parecido." },
      { key: "2", kind: "tarefa", text: "Passe o produto pelos critérios do B13.", related: { blocks: ["B13"] } },
      { key: "3", kind: "tarefa", text: "Escolha um para começar." },
      { key: "sem-produto", kind: "explicacao", when: "produtos_em_casa_nao", text: "Se você não tem nenhum, escolha pelo B13 e veja o B16.", related: { blocks: ["B13", "B16"] } },
    ],
    devNotes: [],
    editorial: "texto_pdf",
  },
  {
    id: "B15",
    title: "Perfil 100% IA: roupas",
    stage: 4,
    pdfPages: [11],
    appearsText: "pergunta 11 = 100% IA. Substitui B14.",
    appliesWhen: "ia",
    items: [
      { key: "1", kind: "tarefa", text: "Escolha uma peça de roupa feminina que passe pelos critérios do B13.", related: { blocks: ["B13"] } },
      { key: "2", kind: "tarefa", text: "Use boas fotos do produto, de preferência as da marca." },
    ],
    devNotes: [],
    editorial: "texto_pdf",
  },
  {
    id: "B16",
    title: "Comprar ou pedir amostra",
    stage: 4,
    pdfPages: [11],
    appearsText: "pergunta 16, exceto 100% IA",
    appliesWhen: "imagem_com_compra",
    items: [
      { key: "1", kind: "tarefa", text: "Começando agora, o método sugere a amostra reembolsável, quando a marca oferecer: em geral você paga, cria o conteúdo, cumpre a meta da campanha e recebe o valor de volta, conforme as condições da marca." },
      { key: "2", kind: "tarefa", text: "Antes de pedir, leia as condições da marca e da campanha: o que você precisa publicar, em quanto tempo e como funciona o reembolso." },
      { key: "3", kind: "tarefa", text: "Amostra gratuita depende de cada marca e campanha, e muitas pedem histórico de vendas. Se receber, cumpra a publicação combinada: deixar de postar pode trazer penalidades." },
      { key: "4", kind: "tarefa", text: "Se for comprar, compre uma unidade de um produto que passou no B13.", related: { blocks: ["B13"] } },
    ],
    devNotes: [],
    externalReview: "Regras comerciais de amostras (reembolsável, gratuita a partir de R$ 10 mil de GMV, punição): confirmar antes do lançamento.",
    editorial: "texto_pdf",
  },
  {
    id: "B17",
    title: "Suas categorias",
    stage: 4,
    pdfPages: [11, 12],
    appearsText: "pergunta 17 (pulada no perfil 100% IA). Personaliza vitrine e ideias de vídeo.",
    appliesWhen: "tem_categorias",
    items: [
      { key: "intro", kind: "explicacao", text: "Categorias que combinam com você" },
      { key: "beleza", kind: "explicacao", when: "cat_beleza_maquiagem_skincare", group: "Beleza, maquiagem, skincare", text: "Antes e depois, vídeo falado, b-roll, pov, aplicação em tempo real" },
      { key: "casa", kind: "explicacao", when: "cat_casa", group: "Casa", text: "vídeo falado, mostrando em ação, pov, b-roll" },
      { key: "moda", kind: "explicacao", when: "cat_moda", group: "Moda", text: "Look completo, \"3 jeitos de usar\", prova de roupa, vídeo falado, vídeo em terceira pessoa, pov, b-roll" },
      { key: "saude", kind: "explicacao", when: "cat_saude", group: "Saúde", text: "Uso na rotina e conversa honesta, sem prometer cura, pov, b-roll, vídeo falado" },
      { key: "bebe", kind: "explicacao", when: "cat_bebe", group: "Bebê", text: "Rotina com o bebê, o que mais usa, o que evitou, vídeo falado, b-roll, mostrando em ação" },
      { key: "pet", kind: "explicacao", when: "cat_pet", group: "Pet", text: "O pet usando o produto, antes e depois, b-roll, pov, vídeo falado" },
      { key: "dica", kind: "explicacao", text: "Dica: escolha até 3 categorias e fique com elas durante os primeiros 30 dias, e depois vai analisando o que vai gerando mais vendas." },
    ],
    devNotes: ["Cosmético e Outras não têm linha na tabela do PDF: nenhuma orientação inventada (pendência editorial)."],
    editorial: "texto_pdf",
  },
  {
    id: "B18",
    title: "NUMI",
    stage: 4,
    pdfPages: [12],
    appearsText: "categoria beleza, saúde, cosmético ou skincare",
    appliesWhen: "categorias_numi",
    items: [
      { key: "texto", kind: "explicacao", text: "A NUMI é a marca exclusiva para alunas. Se fizer sentido para o seu público, veja o Módulo 4 e siga as regras de parceira." },
      { key: "aula", kind: "aula", text: "Módulo 4", lesson: "modulo-4-numi" },
    ],
    devNotes: [],
    editorial: "texto_pdf",
  },
  /* ---------------- Etapa 5 ---------------- */
  {
    id: "B19",
    title: "Estrutura de todo vídeo que vende",
    stage: 5,
    pdfPages: [12, 13],
    appearsText: "sempre. Se pergunta 10 = Nunca postei, começa pela tarefa extra.",
    appliesWhen: "sempre",
    items: [
      { key: "extra", kind: "tarefa", when: "nunca_postei", group: "Tarefa extra", text: "Grave um vídeo de 15 segundos com o produto, sem compromisso de postar." },
      { key: "1", kind: "tarefa", text: "Vídeo falado: gancho (ação + frase nos primeiros 3 segundos), conteúdo como amiga indicando, chamada natural para o carrinho laranja." },
      { key: "2", kind: "tarefa", text: "B-roll ou POV: gancho na tela ou visual, com música. Não precisa falar." },
      { key: "3", kind: "tarefa", text: "Legenda como mensagem para uma amiga. Seu perfil não pode parecer catálogo." },
    ],
    devNotes: ["Perfil 100% IA com “Nunca postei”: a tarefa extra (“grave um vídeo de 15 segundos com o produto”) segue a condição do PDF; a forma de fazer no perfil 100% IA aguarda validação editorial."],
    editorial: "texto_pdf",
  },
  {
    id: "B21",
    title: "Seu jeito de aparecer",
    stage: 5,
    pdfPages: [13],
    appearsText: "com a minha imagem. Somar as opções marcadas.",
    appliesWhen: "imagem",
    items: [
      { key: "rosto", kind: "tarefa", when: "aparece_rosto", group: "Rosto", text: "Fale olhando para a câmera, perto de uma janela, com o produto visível." },
      {
        key: "terceira-pessoa",
        kind: "tarefa",
        when: "aparece_terceira_pessoa",
        group: "Terceira pessoa",
        text: "Mesma estrutura do vídeo falado; a câmera mostra mãos, textura e produto, e a sua voz conduz.",
      },
      {
        key: "broll-pov",
        kind: "tarefa",
        when: "aparece_broll_pov",
        group: "B-roll ou POV",
        text: "Takes de 5 a 7 segundos de você com o produto, da dor ou desejo e do uso, com texto na tela e música.",
      },
    ],
    devNotes: ["Somar as opções marcadas (interpretação: uma tarefa por formato escolhido, na ordem do PDF)."],
    editorial: "texto_pdf_a_validar",
  },
  {
    id: "B22",
    title: "Seu perfil 100% IA",
    stage: 5,
    pdfPages: [13],
    appearsText: "100% IA",
    appliesWhen: "ia",
    items: [
      { key: "1", kind: "tarefa", text: "Crie os vídeos na PostIQ, com a personagem vestindo o produto." },
      { key: "2", kind: "tarefa", text: "Prefira conteúdos em que ela não precisa falar." },
      { key: "3", kind: "tarefa", text: "Todo vídeo tem gancho nos primeiros 3 segundos e mostra o produto o tempo inteiro." },
      { key: "4", kind: "tarefa", text: "Assista antes de postar. Se houver erro de mão ou movimento, peça a correção." },
      { key: "5", kind: "tarefa", text: "Ligue o aviso de conteúdo gerado por IA ao publicar." },
      { key: "postiq", kind: "ferramenta_futura", text: "Botão para a PostIQ (link e passo a passo a receber da equipe).", futureTool: { name: "Acesso à PostIQ", deliveryStage: "06" } },
      { key: "postiq-tutorial", kind: "aula", text: "Passo a passo da PostIQ", lesson: "tutorial-postiq" },
    ],
    devNotes: ["botão para a PostIQ. Link e passo a passo a receber da equipe."],
    externalReview: "PostIQ: link, tutorial e condições a receber da equipe. Não há integração.",
    editorial: "texto_pdf",
  },
  /* ---------------- Etapa 6 ---------------- */
  {
    id: "B23",
    title: "Método 30-30-30",
    stage: 6,
    pdfPages: [13, 14],
    appearsText: "sempre",
    appliesWhen: "sempre",
    items: [
      { key: "manha", kind: "explicacao", group: "De manhã, 30 minutos: aquecimento.", text: "De manhã, 30 minutos: aquecimento." },
      { key: "manha-1", kind: "tarefa", group: "De manhã, 30 minutos: aquecimento.", text: "Pesquise conteúdos que o seu público consome." },
      { key: "manha-2", kind: "tarefa", group: "De manhã, 30 minutos: aquecimento.", text: "Assista até o final, salve o link, comente algo de verdade e curta." },
      { key: "semana", kind: "explicacao", group: "Uma vez por semana: gravação", text: "Uma vez por semana: gravação, toda {dia}." },
      { key: "semana-1", kind: "tarefa", group: "Uma vez por semana: gravação", text: "Separe por produto." },
      { key: "semana-2", kind: "tarefa", group: "Uma vez por semana: gravação", text: "Busque vídeos que estão vendendo e modele os ganchos do seu jeito, sem copiar." },
      {
        key: "semana-3",
        kind: "tarefa",
        group: "Uma vez por semana: gravação",
        when: "imagem",
        text: "Grave ganchos e desenvolvimentos (com a chamada) separados e combine na edição. Ex.: 4 ganchos x 3 desenvolvimentos = 12 vídeos.",
      },
      // Variante 100% IA (p. 14): no lugar da gravação, gerar e organizar no dia de produção.
      { key: "semana-ia", kind: "tarefa", when: "ia", group: "Uma vez por semana: gravação", text: "No lugar de gravar, gere e organize os vídeos no dia de produção." },
      { key: "semana-4", kind: "tarefa", group: "Uma vez por semana: gravação", text: "Mude o texto da tela em cada vídeo e deixe tudo nos rascunhos." },
      { key: "noite", kind: "explicacao", text: "À noite, 30 minutos: responda os comentários.", related: { blocks: ["B24"] } },
      {
        key: "multiplicacao",
        kind: "checklist",
        group: "Método de multiplicação de vídeos",
        text: "Você não grava vídeo por vídeo. Grava pedaços e combina na edição.",
        options: [
          "Separe a gravação em blocos. Cada bloco é um produto.",
          "Grave os ganchos separados.",
          "Grave os desenvolvimentos separados, já com a chamada para o carrinho.",
          "Combine cada gancho com cada desenvolvimento e mude o texto da tela em cada vídeo.",
        ],
      },
      {
        key: "multiplicacao-conta",
        kind: "explicacao",
        group: "Método de multiplicação de vídeos",
        text: "Ganchos x desenvolvimentos = total de vídeos. Exemplo: 4 ganchos x 3 desenvolvimentos = 12 vídeos, gravando só 7 trechos. Para completar, some vídeos livres (inteiros, falados ou em terceira pessoa) e B-roll.",
      },
      { key: "tabela", kind: "tabela", group: "Método de multiplicação de vídeos", text: "Escolha quantos vídeos quer postar por dia:", table: MULTIPLICATION_TABLE },
      {
        key: "bloco-completo",
        kind: "explicacao",
        group: "Método de multiplicação de vídeos",
        text: "Bloco completo: 6 ganchos x 3 desenvolvimentos + 2 livres + 2 B-roll = 22 vídeos de um produto. O que sobrar fica de reserva para imprevistos. Os blocos podem ser de produtos diferentes ou do mesmo produto com ganchos novos.",
      },
      {
        key: "tempo",
        kind: "explicacao",
        group: "Método de multiplicação de vídeos",
        text: "Para ter uma ideia de tempo: a Dani grava os vídeos para postar 20 por dia em cerca de 3 horas.",
        awaitingApproval: "Exemplo de tempo atribuído a uma pessoa: só aparece depois da aprovação da equipe (não é garantia para todas).",
      },
      { key: "horas", kind: "explicacao", group: "Método de multiplicação de vídeos", text: "Você disse que pode produzir {horas} por semana." },
      // Etapa 04: ferramenta implementada (calculadora de multiplicação). Escolher a meta NÃO conclui tarefa.
      { key: "seletor", kind: "escolha", group: "Método de multiplicação de vídeos", text: "Escolha quantos vídeos quer postar por dia e veja a conta da linha." },
      { key: "aula", kind: "aula", group: "Método de multiplicação de vídeos", text: "Aula de multiplicação de vídeos", lesson: "aula-multiplicacao" },
    ],
    devNotes: [
      "a aluna escolhe a quantidade e o app mostra a conta daquela linha. Mostrar a resposta 18 (horas por semana) ao lado, sem limitar a escolha. Incluir o vídeo da aula de multiplicação. Acho que tambem precisa ter tipo um grafico visual disso que fica melhor do que ler.",
      "Os 4 passos do método de multiplicação repetem a gravação semanal: cadastrados como checklist de consulta (sem progresso próprio) — interpretação a validar.",
    ],
    editorial: "texto_pdf_a_validar",
  },
  {
    id: "B24",
    title: "Respondendo comentários que vendem",
    stage: 6,
    pdfPages: [14, 15],
    appearsText: "sempre (o PDF não define condição)",
    appliesWhen: "sempre",
    items: [
      { key: "intro", kind: "explicacao", text: "Pergunta nos comentários vira vídeo novo. Quem pergunta \"onde compra?\" já quer comprar." },
      { key: "1", kind: "tarefa", printPending: true, text: "Abra o comentário no seu vídeo." },
      { key: "2", kind: "tarefa", printPending: true, text: "Toque em Responder." },
      { key: "3", kind: "tarefa", printPending: true, text: "Toque no ícone de câmera ao lado do campo de texto." },
      { key: "4", kind: "tarefa", printPending: true, text: "Grave usando a pergunta como gancho, mostre o produto e termine com a chamada para o carrinho." },
      { key: "5", kind: "tarefa", printPending: true, requiresShop: true, saleVideo: true, text: "Publique com o produto marcado (B12).", related: { blocks: ["B12"] } },
      {
        key: "ganchos",
        kind: "alternativas",
        text: "Ganchos para começar:",
        options: ["\"Essa pergunta aparece muito aqui...\"", "\"Eu também achei que não ia funcionar no começo...\"", "\"Muita gente que me segue me pergunta isso...\""],
      },
      { key: "aula", kind: "aula", text: "Respondendo comentários que vendem", lesson: "aula-comentarios-que-vendem" },
    ],
    devNotes: ["um print por passo e o vídeo da aula \"Respondendo comentários que vendem\" (Módulo 8)."],
    editorial: "texto_pdf",
  },
  /* ---------------- Etapa 7 ---------------- */
  {
    id: "B26",
    title: "Roteiro de 30 dias",
    stage: 7,
    pdfPages: [15, 16],
    appearsText: "pergunta 21. Roteiro proposto a partir do método.",
    appliesWhen: "sempre",
    items: [{ key: "roteiro", kind: "tabela", text: "Seu roteiro de 30 dias", table: { columns: THIRTY_DAY_TABLE.columns, rows: [] }, pickRowBy: "meta30Dias" }],
    devNotes: [],
    editorial: "texto_pdf",
  },
  {
    id: "B27",
    title: "Seu nível",
    stage: 7,
    pdfPages: [16],
    appearsText: "pergunta 9",
    appliesWhen: "sempre",
    items: [{ key: "nivel", kind: "tabela", text: "Seu nível", table: { columns: LEVEL_TABLE.columns, rows: [] }, pickRowBy: "comissao" }],
    devNotes: ["Nível metodológico. “Escala” não é matrícula, assinatura nem permissão do produto MVF SCALE."],
    editorial: "texto_pdf",
  },
  /* ---------------- Etapa 8 ---------------- */
  {
    id: "B28",
    title: "Para não tomar punição",
    stage: 8,
    pdfPages: [17],
    appearsText: "sempre, antes do primeiro vídeo de venda",
    appliesWhen: "sempre",
    items: [
      {
        key: "regras",
        kind: "checklist",
        text: "Antes de publicar vídeos de venda, confira. Esses cuidados diminuem o risco, mas não garantem que não haverá punição:",
        options: [
          "O produto do vídeo é o mesmo do carrinho.",
          "Não prometa resultado garantido nem prazo (\"perde X kg em X dias\").",
          "Não diga que cura, trata ou previne doença.",
          "Não fale mal de outra marca nem use marca alheia sem autorização.",
          "Não use só foto de catálogo ou imagem de IA sem mostrar o produto.",
          "Recebeu amostra gratuita, poste.",
        ],
      },
      { key: "confirmar", kind: "confirmacao", text: "Conferi as 6 regras antes do meu primeiro vídeo de venda." },
      { key: "punicao", kind: "explicacao", text: "Se tomar punição: leia o motivo, junte fotos do produto e prints, peça revisão manual e continue postando." },
      { key: "aula", kind: "aula", text: "O que fazer se tomar violação", lesson: "aula-violacao" },
    ],
    devNotes: [
      "Aqui da pra colocar a aula de o que fazer se tomar violacao.",
      "As 6 regras viram checklist de consulta + uma confirmação (interpretação: regras não são tarefas a ‘concluir’). A validar.",
    ],
    externalReview: "Políticas de violação do TikTok: validar antes da produção.",
    editorial: "texto_pdf_a_validar",
  },
  {
    id: "B29",
    title: "Onde está o erro",
    stage: 8,
    pdfPages: [17, 18],
    appearsText: "sempre, na Etapa 8. Para “Sem resultado” ou “Com frequência” na pergunta 10, também na Etapa 5; destaque para “Sem resultado” e “Postei e não vendi”.",
    appliesWhen: "sempre",
    alsoIn: { stage: 5, when: "ja_posta" },
    items: [
      { key: "comparar", kind: "tarefa", text: "Abra as métricas dos seus últimos vídeos e compare:" },
      {
        key: "diagnostico",
        kind: "tabela",
        text: "Onde está o problema",
        table: {
          columns: ["O que você vê", "Onde está o problema", "O que fazer"],
          rows: [
            ["Retenção baixa: saem nos primeiros segundos", "Gancho", "Novo gancho, com ação"],
            ["Visualiza e não clica", "Conteúdo não gerou desejo", "Mostre a dor ou o desejo"],
            [
              "CTR alto e conversão baixa",
              "O vídeo chama atenção, o produto não fecha a venda",
              "Teste os links nesta ordem: o mais barato, o anunciado, o da loja mais forte (mais entregas, vendas e reviews). Depois, o produto",
            ],
            ["CTR baixo e conversão alta", "Conteúdo: quem chega compra, mas poucos chegam", "Melhorar gancho e vídeo"],
          ],
        },
      },
      {
        key: "campeao",
        kind: "explicacao",
        text: "Produto campeão não é o que vendeu uma vez nem o que teve um vídeo viral. É o que vende todo dia, e você só descobre testando no seu perfil. Vídeo que não entregou não quer dizer que o produto não vende.",
      },
      { key: "prints", kind: "referencia_visual", text: "Prints de onde ficam as métricas.", printPending: true },
      { key: "aula-1", kind: "aula", text: "Quais métricas importam", lesson: "aula-metricas-importam" },
      { key: "aula-2", kind: "aula", text: "Como ver suas métricas na prática", lesson: "aula-metricas-na-pratica" },
    ],
    devNotes: [
      "prints de onde ficam as métricas e os vídeos das aulas \"Quais métricas importam\" e \"Como ver suas métricas na prática\" (Módulo 9).",
      "O parágrafo “Abra as métricas… e compare” virou a única tarefa do bloco (interpretação a validar).",
    ],
    editorial: "texto_pdf_a_validar",
  },
  {
    id: "B30",
    title: "Para vender mais com o que já deu certo",
    stage: 8,
    pdfPages: [18],
    appearsText: "sempre (Etapa 8)",
    appliesWhen: "sempre",
    items: [
      { key: "1", kind: "tarefa", needsPriorResult: true, text: "Uma vez por semana, veja qual vídeo vendeu mais e faça mais dele." },
      { key: "2", kind: "tarefa", needsPriorResult: true, text: "Reposte vídeo bom em outro horário, com outra legenda ou música." },
      { key: "3", kind: "tarefa", needsPriorResult: true, text: "Responda de novo comentários antigos de quem demonstrou interesse." },
      { key: "campeao", kind: "explicacao", text: "Produto campeão é o que vende todo dia, não o que viralizou uma vez." },
    ],
    devNotes: ["Sem vendas declaradas, os passos ficam consultáveis e “aguardando resultado” (interpretação a validar)."],
    editorial: "texto_pdf_a_validar",
  },
];

/**
 * Camada editorial: só textos, só quando publicada para ESTA versão da metodologia. Arquivo inválido
 * não entra (o `npm run scale-editorial -- check` e os testes falham antes de chegar aqui).
 */
const editorialCheck = parseEditorial(editorialRaw, STRUCTURAL_BLOCKS, METHODOLOGY_VERSION);
export const EDITORIAL: EditorialFile | null = editorialCheck.ok ? editorialCheck.file : null;
export const BLOCKS: readonly BlockDef[] = applyEditorial(STRUCTURAL_BLOCKS, EDITORIAL, METHODOLOGY_VERSION);

export const BLOCK_IDS: readonly BlockId[] = BLOCKS.map((b) => b.id);

export function getBlock(id: BlockId): BlockDef {
  const b = BLOCKS.find((x) => x.id === id);
  if (!b) throw new Error(`Bloco desconhecido: ${id}`);
  return b;
}

export const taskIdOf = (blockId: BlockId, key: string) => `t-s-${blockId.toLowerCase()}-${key}`;
