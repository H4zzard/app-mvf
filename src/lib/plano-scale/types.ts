/**
 * Contratos do motor do plano MVF SCALE (Etapa 02). Puro: só tipos.
 *
 * O motor é a EVOLUÇÃO VERSIONADA do motor do plano (v1 = `src/lib/personalization`, que continua
 * servindo as alunas reais até a homologação). Ele recebe o `planInput` da triagem oficial
 * (`buildSubmission`, Etapa 01) e junta blocos de texto fixos do PDF, sem IA.
 */
import type { TriagemPlanInput } from "../triagem/contract.ts";

export type BlockId =
  | "B00" | "B01" | "B02" | "B03" | "B04" | "B05" | "B06" | "B07" | "B08" | "B09" | "B10"
  | "B11" | "B12" | "B13" | "B14" | "B15" | "B16" | "B17" | "B18" | "B19" | "B21" | "B22"
  | "B23" | "B24" | "B25" | "B26" | "B27" | "B28" | "B29" | "B30";

/** Etapas METODOLÓGICAS da jornada (0 a 8). Não confundir com as 6 entregas de desenvolvimento. */
export type StageNumber = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

/** Regras nomeadas (fonte das condições em `rules.ts`; o catálogo só referencia o nome). */
export type RuleId =
  | "sempre"
  | "fora_do_brasil"
  | "criar_conta"
  | "conferir_conta"
  | "shop_nao_liberado"
  | "afiliada_nao_criei"
  | "afiliada_nao_aprovada"
  | "vitrine_falta"
  | "imagem"
  | "ia"
  | "imagem_com_compra"
  | "tem_categorias"
  | "categorias_numi"
  | "nunca_postei"
  | "ja_posta"
  | "produtos_em_casa_sim"
  | "produtos_em_casa_nao"
  | "aparece_rosto"
  | "aparece_terceira_pessoa"
  | "aparece_broll_pov"
  | "cat_beleza_maquiagem_skincare"
  | "cat_casa"
  | "cat_moda"
  | "cat_saude"
  | "cat_bebe"
  | "cat_pet"
  | "cat_sem_linha_na_tabela";

/**
 * Tipos de conteúdo. Só `tarefa` e `confirmacao` têm progresso (botões “Já fiz” / “Fazer depois”).
 * Explicação, alternativas, tabela etc. são consulta: nunca dão progresso nem XP.
 */
export type ItemKind =
  | "explicacao"
  | "tarefa"
  | "confirmacao"
  | "escolha"
  | "alternativas"
  | "checklist"
  | "aula"
  | "referencia_visual"
  | "tabela"
  | "ferramenta_futura";

export const TRACKABLE_KINDS: readonly ItemKind[] = ["tarefa", "confirmacao"];

/** Referências de aula citadas no PDF. `catalogLessonId: null` = pendente (nada inventado). */
export type LessonRefId =
  | "aula-cadastro-tiktok-shop"
  | "aula-vitrine"
  | "aula-link-produto"
  | "aula-sacar-dinheiro"
  | "aula-comentarios-que-vendem"
  | "aula-metricas-importam"
  | "aula-metricas-na-pratica"
  | "aula-multiplicacao"
  | "aula-violacao"
  | "modulo-4-numi"
  | "tutorial-postiq";

export interface LessonRef {
  id: LessonRefId;
  /** Título como está no PDF. */
  title: string;
  /** Módulo como o PDF cita (a numeração do app é diferente; não supor correspondência). */
  pdfModule: string | null;
  pdfPage: number;
  /** ID real no catálogo de aulas do app. null = referência pendente. */
  catalogLessonId: string | null;
}

export interface CatalogItem {
  /** Chave estável dentro do bloco. Itens com progresso viram `t-s-<bloco>-<key>`. */
  key: string;
  kind: ItemKind;
  /** Texto oficial. Marcadores: `{nome}`, `{dia}`, `{horas}`, `{quais}`. */
  text: string;
  /** Subtítulo do grupo (ex.: “Como colocar o carrinho laranja no vídeo”). */
  group?: string;
  /** Só aparece quando a regra é verdadeira (ausente = sempre). */
  when?: RuleId;
  /** Alternativas (modelos de @, modelos de bio, ganchos): escolher, não executar todas. */
  options?: readonly string[];
  table?: { columns: readonly string[]; rows: readonly (readonly string[])[] };
  /** Linha da tabela escolhida pela resposta (B26 e B27). */
  pickRowBy?: "meta30Dias" | "comissao";
  /** Texto escolhido pela resposta (B25). */
  pickTextBy?: { field: "trava"; texts: Readonly<Record<string, string>>; links?: Readonly<Record<string, readonly BlockId[]>> };
  /** Título curto do passo (texto de APOIO do app, a validar pela equipe; não é texto do PDF). */
  title?: string;
  /** Resultado esperado (texto de APOIO do app, a validar pela equipe; não é texto do PDF). */
  expected?: string;
  /** Referências internas citadas pelo texto (ex.: “(B23)”, “Etapas 4 e 5”). Só viram link se existirem no plano. */
  related?: { blocks?: readonly BlockId[]; stages?: readonly StageNumber[] };
  /** Só fica disponível depois da tarefa `waitsFor` do MESMO bloco (ex.: B09 8–9 depois da aprovação). */
  waitsFor?: string;
  /** Passo de espera de uma análise externa: a aluna confirma quando acontecer (ex.: B09 passo 7). */
  approvalStep?: boolean;
  /** Mostra o acesso à Central de Ajuda do MVF (ex.: B10 passo 3). */
  support?: boolean;
  lesson?: LessonRefId;
  /** Print do passo previsto no PDF (“um print por passo”); nenhum cadastrado ainda. */
  printPending?: boolean;
  /** A ação exige o TikTok Shop liberado (ex.: publicar com produto marcado). */
  requiresShop?: boolean;
  /** É a publicação de um vídeo de VENDA (B28 vem antes). */
  saleVideo?: boolean;
  /** Depende de um resultado prévio (ex.: um vídeo que vendeu). Consultável; não é a próxima ação sem vendas. */
  needsPriorResult?: boolean;
  /** Confirmação que registra um marco da jornada. */
  milestone?: "mil_seguidores";
  /** Ferramenta interativa prevista para a etapa indicada (não implementada aqui). */
  futureTool?: { name: string; deliveryStage: "03" | "04" | "05" | "06" };
  /** Conteúdo do PDF que só aparece para a aluna depois da aprovação da equipe (motivo). Fica no catálogo, fora do plano. */
  awaitingApproval?: string;
}

export type EditorialStatus = "texto_pdf" | "texto_pdf_a_validar" | "aguarda_aprovacao_operacional";

export interface BlockDef {
  id: BlockId;
  title: string;
  stage: StageNumber;
  /** Página(s) do PDF. */
  pdfPages: readonly number[];
  /** “Aparece:” do PDF (documentação). */
  appearsText: string;
  appliesWhen: RuleId;
  /** “Aparece: sempre, até Já fiz”: concluído sai da jornada ativa e vai para o histórico. */
  hideWhenComplete?: boolean;
  /** Variantes por perfil (B04, B05): a regra escolhe os itens; IDs diferentes por variante. */
  items: readonly CatalogItem[];
  /** Linhas “Dev:” (instrução de implementação, nunca exibidas à aluna). */
  devNotes: readonly string[];
  /** Regras externas (TikTok, VPN, amostras…) a validar antes da produção. */
  externalReview?: string;
  editorial: EditorialStatus;
  /** Bloco também apresentado em outra etapa, com a MESMA identidade e progresso. */
  alsoIn?: { stage: StageNumber; when: RuleId };
  /** Dependência ORIENTATIVA (não bloqueia; nunca cria ciclo). */
  recommendedAfter?: readonly BlockId[];
  /** Informação de triagem que pode faltar e deve ser revisada depois (ex.: vitrine sem conta). */
  pendingInfoWhen?: { rule: "vitrine_nao_respondida"; text: string };
}

export interface StageDef {
  number: StageNumber;
  title: string;
  intro?: string;
  blocks: readonly BlockId[];
}

/* ------------------------------------------------------------------ */
/* Progresso (estado separado do cálculo; datas sempre vindas de fora) */
/* ------------------------------------------------------------------ */

export interface TaskRecord {
  status: "concluida" | "adiada";
  at: string;
  source: "aluna" | "triagem";
}

export interface ProgressEvent {
  seq: number;
  at: string;
  type: "concluir" | "adiar" | "reabrir" | "marco_mil_seguidores" | "inicio_crescimento" | "semente_triagem";
  taskId?: string;
}

export interface ScaleProgress {
  version: 1;
  tasks: Record<string, TaskRecord>;
  milestones: { milSeguidores: string | null };
  /** Início da etapa de crescimento (para o destaque do B08 após 7 dias). */
  growthStartedAt: string | null;
  events: ProgressEvent[];
}

export type TaskState = "disponivel" | "adiada" | "bloqueada" | "concluida" | "aguardando_resultado";

export interface ItemView {
  key: string;
  kind: ItemKind;
  text: string;
  group?: string;
  taskId?: string;
  state?: TaskState;
  /** Motivo do bloqueio / da espera. */
  reason?: string;
  options?: readonly string[];
  table?: { columns: readonly string[]; rows: readonly (readonly string[])[] };
  lesson?: LessonRef;
  printPending?: boolean;
  milestone?: "mil_seguidores";
  saleVideo?: boolean;
  futureTool?: CatalogItem["futureTool"];
  title?: string;
  expected?: string;
  /** Referências internas VALIDADAS (só blocos/etapas presentes no plano atual). */
  related?: RelatedRef[];
  approvalStep?: boolean;
  support?: boolean;
  requiresShop?: boolean;
  /** B26: as 4 semanas da meta escolhida (texto oficial p. 16) + atalhos validados. Orientação, sem progresso. */
  weeks?: ThirtyDayWeek[];
  /** B26: rótulo da meta (pergunta 21). */
  goal?: string;
  /** B27: os 5 níveis na ordem do método, com o atual marcado (pergunta 9). */
  levels?: LevelStep[];
}

export interface ThirtyDayWeek {
  number: 1 | 2 | 3 | 4;
  text: string;
  /** Blocos ligados à semana (proposta complementar); só os presentes na jornada ativa. */
  related: RelatedRef[];
  /** Quantos desses blocos já estão concluídos (estado REAL do motor; a semana em si nunca “conclui”). */
  relatedDone: number;
}

export interface LevelStep {
  id: string;
  commission: string;
  label: string;
  focus: string;
  current: boolean;
}

export type RelatedRef = { kind: "bloco"; blockId: BlockId; title: string; stage: StageNumber } | { kind: "etapa"; stage: StageNumber; title: string };

export type Placement = "principal" | "tambem_aqui" | "antecipado";

export interface PlacedBlock {
  blockId: BlockId;
  title: string;
  placement: Placement;
  /** Etapa de origem do bloco (diferente da atual quando antecipado ou repetido). */
  homeStage: StageNumber;
  highlighted: boolean;
  /** Começa recolhido (B13 com “Sim, e uso”). Recolhido NÃO é concluído. */
  collapsed: boolean;
  locked: boolean;
  lockReason: string | null;
  complete: boolean;
  pendingInfo: string | null;
  editorial: EditorialStatus;
  /** Regra externa a validar antes da produção (TikTok, VPN, pagamentos…). Só informativo. */
  externalReview: string | null;
  items: ItemView[];
}

export interface PlanStageView {
  number: StageNumber;
  title: string;
  intro?: string;
  locked: boolean;
  lockReason: string | null;
  blocks: PlacedBlock[];
}

export interface ShopStatus {
  /** Variável metodológica do PDF (p. 5). Não é aprovação do TikTok. */
  unlocked: boolean;
  via: "seguidores" | "afiliada" | "marco" | null;
  followersDeclared: TriagemPlanInput["seguidores"];
  affiliateDeclared: TriagemPlanInput["contaAfiliada"];
  /** O app NÃO verifica a conta no TikTok. */
  affiliateApprovalVerified: false;
}

export type NextAction =
  | { kind: "tarefa"; taskId: string; blockId: BlockId; stage: StageNumber }
  | { kind: "retomar_adiadas"; taskIds: string[] }
  | { kind: "aguardando"; reason: string }
  | { kind: "concluido" };

export interface ScalePlan {
  engineVersion: string;
  methodologyVersion: string;
  triagemVersion: string;
  /** Hash determinístico das respostas metodológicas (identifica a jornada). */
  journeyId: string;
  name: string;
  shop: ShopStatus;
  level: { id: string; label: string; focus: string };
  stages: PlanStageView[];
  /** Blocos concluídos que saíram da jornada ativa (“fica no histórico”). */
  history: { blockId: BlockId; title: string; reason: "concluido" | "marco_mil_seguidores" }[];
  /** Registros de tarefas que deixaram de se aplicar (preservados, fora do progresso). */
  inactiveRecords: string[];
  progress: { done: number; total: number; postponed: number; locked: number };
  nextAction: NextAction;
  /** Todas as tarefas aplicáveis, por ID canônico (uma vez só, mesmo se o bloco aparece 2 vezes). */
  tasks: Record<string, { blockId: BlockId; state: TaskState; text: string; saleVideo: boolean; milestone?: "mil_seguidores" }>;
}
