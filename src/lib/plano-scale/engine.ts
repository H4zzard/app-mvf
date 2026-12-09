/**
 * Motor determinístico do plano MVF SCALE (Etapa 02).
 *
 * `buildScalePlan(input, progress, { now })` → plano. Mesmas respostas + mesmo progresso + mesmo
 * `now` (+ mesma versão do catálogo) = MESMO plano. Sem IA, sem rede, sem `Date` interno, sem
 * aleatoriedade. Datas e progresso chegam explicitamente.
 */
import type { TriagemPlanInput } from "../triagem/contract.ts";
import { TRIAGEM_VERSION } from "../triagem/questions.ts";
import {
  BLOCKS,
  GROWTH_HIGHLIGHT_DAYS,
  LESSON_REFS,
  LEVEL_TABLE,
  METHODOLOGY_VERSION,
  SHOP_LOCK_MESSAGE,
  STAGES,
  THIRTY_DAY_LINKS,
  THIRTY_DAY_TABLE,
  getBlock,
  taskIdOf,
} from "./catalog.ts";
import { RULES, b13Collapsed, b29Highlighted, hasPriorSales, shopUnlockedVia, type RuleContext } from "./rules.ts";
import {
  TRACKABLE_KINDS,
  type BlockDef,
  type BlockId,
  type CatalogItem,
  type ItemView,
  type NextAction,
  type PlacedBlock,
  type PlanStageView,
  type RelatedRef,
  type ScalePlan,
  type ScaleProgress,
  type StageNumber,
  type TaskState,
} from "./types.ts";

export const ENGINE_VERSION = "scale-motor-1" as const;

/** Aviso neutro para alunas nos blocos que dependem de regras externas (proibição 7). */
export const EXTERNAL_RULES_NOTE = "As regras e as telas do TikTok mudam com frequência. Na dúvida, confira no próprio TikTok e nas aulas oficiais.";

export const EDITORIAL_HOLD_REASON = "Orientação aguardando aprovação da equipe.";

export const B28_CONFIRM = taskIdOf("B28", "confirmar");
export const MILESTONE_TASK = taskIdOf("B07", "4");

const DAY_LABEL: Record<TriagemPlanInput["diaProducao"], string> = {
  segunda: "segunda-feira",
  terca: "terça-feira",
  quarta: "quarta-feira",
  quinta: "quinta-feira",
  sexta: "sexta-feira",
  sabado: "sábado",
  domingo: "domingo",
};
const HOURS_LABEL: Record<TriagemPlanInput["horasSemana"], string> = { de_1_a_2h: "1–2h", "3h": "3h", de_4_a_6h: "4–6h", mais_de_6h: "mais de 6h" };

export const EMPTY_PROGRESS: ScaleProgress = { version: 1, tasks: {}, milestones: { milSeguidores: null }, growthStartedAt: null, events: [] };

const isTrackable = (it: CatalogItem) => TRACKABLE_KINDS.includes(it.kind);

function fill(text: string, i: TriagemPlanInput): string {
  return text
    .replaceAll("{nome}", i.nome)
    .replaceAll("{dia}", DAY_LABEL[i.diaProducao])
    .replaceAll("{horas}", HOURS_LABEL[i.horasSemana])
    .replaceAll("{quais}", i.produtosEmCasa?.tem === "sim" ? i.produtosEmCasa.quais : "");
}

/** Hash FNV-1a 32 bits de um JSON com chaves ordenadas (identidade determinística da jornada). */
export function stableHash(value: unknown): string {
  const json = JSON.stringify(value, (_k, v) => (v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b))) : v));
  let h = 0x811c9dc5;
  for (let k = 0; k < json.length; k++) {
    h ^= json.charCodeAt(k);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}

/**
 * Itens aplicáveis de um bloco (variantes e condições resolvidas). Conteúdo que aguarda aprovação
 * da equipe (`awaitingApproval`) fica no catálogo, mas fora do plano da aluna.
 */
function applicableItems(block: BlockDef, ctx: RuleContext): CatalogItem[] {
  return block.items.filter((it) => !it.awaitingApproval && (!it.when || RULES[it.when](ctx)));
}

export function blockApplies(block: BlockDef, ctx: RuleContext): boolean {
  return RULES[block.appliesWhen](ctx);
}

export interface EngineOptions {
  /** Instante de referência (ISO). Usado só para o destaque do B08. */
  now: string;
  /**
   * Prévia da equipe (só o desenvolvimento em memória): inclui blocos que aguardam aprovação
   * operacional (ex.: B01), bloqueados. Padrão = FALSE: alunas nunca recebem orientação não
   * aprovada, e ela não entra no progresso nem nas referências (falha fechada).
   */
  previewHeld?: boolean;
}

export function buildScalePlan(input: TriagemPlanInput, progress: ScaleProgress, opts: EngineOptions): ScalePlan {
  const via = shopUnlockedVia(input, progress.milestones.milSeguidores);
  const ctx: RuleContext = { input, shopUnlocked: via !== null };
  const done = (id: string) => progress.tasks[id]?.status === "concluida";
  const priorSales = hasPriorSales(input);

  // 1) Blocos aplicáveis, tarefas e estado de conclusão.
  interface Resolved {
    block: BlockDef;
    items: CatalogItem[];
    taskIds: string[];
    complete: boolean;
    inHistory: boolean;
  }
  const resolved = new Map<BlockId, Resolved>();
  for (const block of BLOCKS) {
    if (block.editorial === "aguarda_aprovacao_operacional" && opts.previewHeld !== true) continue;
    if (!blockApplies(block, ctx)) continue;
    const items = applicableItems(block, ctx);
    const taskIds = items.filter(isTrackable).map((it) => taskIdOf(block.id, it.key));
    const complete = taskIds.length > 0 && taskIds.every(done);
    resolved.set(block.id, { block, items, taskIds, complete, inHistory: Boolean(block.hideWhenComplete) && complete });
  }

  // Referências internas só para blocos/etapas presentes na jornada ativa (nunca link quebrado).
  const activeBlock = (id: BlockId) => {
    const r = resolved.get(id);
    return r && !r.inHistory ? r : null;
  };
  function relatedOf(blocks: readonly BlockId[] = [], stagesRef: readonly StageNumber[] = []): RelatedRef[] {
    const out: RelatedRef[] = [];
    for (const id of blocks) {
      const r = activeBlock(id);
      if (r) out.push({ kind: "bloco", blockId: id, title: r.block.title, stage: r.block.stage });
    }
    for (const n of stagesRef) {
      const st = STAGES.find((x) => x.number === n);
      if (st && st.blocks.some((b) => activeBlock(b))) out.push({ kind: "etapa", stage: n, title: st.title });
    }
    return out;
  }

  const shopLocked = (stage: StageNumber, it: CatalogItem) => !ctx.shopUnlocked && (stage === 3 || Boolean(it.requiresShop));

  function stateOf(block: BlockDef, it: CatalogItem): { state: TaskState; reason?: string } {
    const id = taskIdOf(block.id, it.key);
    const rec = progress.tasks[id];
    if (rec?.status === "concluida") return { state: "concluida" };
    // Conteúdo aguardando aprovação operacional (ex.: B01): indisponível como ação até aprovar,
    // sem travar o resto do plano (a próxima ação pula).
    if (block.editorial === "aguarda_aprovacao_operacional") return { state: "bloqueada", reason: EDITORIAL_HOLD_REASON };
    if (shopLocked(block.stage, it)) return { state: "bloqueada", reason: SHOP_LOCK_MESSAGE };
    if (it.saleVideo && !done(B28_CONFIRM)) return { state: "bloqueada", reason: "Antes do primeiro vídeo de venda, confira “Para não tomar punição” (B28)." };
    if (it.waitsFor && !done(taskIdOf(block.id, it.waitsFor))) return { state: "aguardando_resultado", reason: "Disponível depois da aprovação do TikTok." };
    if (it.needsPriorResult && !priorSales) return { state: "aguardando_resultado", reason: "Disponível quando você tiver o primeiro vídeo que vendeu." };
    if (rec?.status === "adiada") return { state: "adiada" };
    return { state: "disponivel" };
  }

  function view(r: Resolved, stage: StageNumber, placement: PlacedBlock["placement"]): PlacedBlock {
    const { block } = r;
    const locked = block.stage === 3 && !ctx.shopUnlocked;
    const items: ItemView[] = r.items.map((it) => {
      const base: ItemView = { key: it.key, kind: it.kind, text: fill(it.text, input), group: it.group };
      if (it.pickTextBy) {
        base.text = it.pickTextBy.texts[input[it.pickTextBy.field]] ?? "";
        const links = it.pickTextBy.links?.[input[it.pickTextBy.field]];
        if (links?.length) base.related = relatedOf(links);
      }
      if (it.related) base.related = relatedOf(it.related.blocks, it.related.stages);
      if (base.related && base.related.length === 0) delete base.related;
      if (it.title) base.title = it.title;
      if (it.expected) base.expected = it.expected;
      if (it.approvalStep) base.approvalStep = true;
      if (it.support) base.support = true;
      if (it.requiresShop) base.requiresShop = true;
      if (it.pickRowBy === "meta30Dias") {
        const row = THIRTY_DAY_TABLE.rows[input.meta30Dias];
        base.table = { columns: THIRTY_DAY_TABLE.columns, rows: [row] };
        base.goal = row[0];
        base.weeks = ([1, 2, 3, 4] as const).map((n) => {
          const related = relatedOf(THIRTY_DAY_LINKS[input.meta30Dias][n - 1]);
          return { number: n, text: row[n], related, relatedDone: related.filter((ref) => ref.kind === "bloco" && resolved.get(ref.blockId)?.complete).length };
        });
      } else if (it.pickRowBy === "comissao") {
        base.table = { columns: LEVEL_TABLE.columns, rows: [LEVEL_TABLE.rows[input.comissao]] };
        base.levels = (Object.keys(LEVEL_TABLE.rows) as (keyof typeof LEVEL_TABLE.rows)[]).map((id) => {
          const [commission, label, focus] = LEVEL_TABLE.rows[id];
          return { id, commission, label, focus, current: id === input.comissao };
        });
      }
      else if (it.table) base.table = it.table;
      if (it.options) base.options = it.options;
      if (it.lesson) base.lesson = LESSON_REFS[it.lesson];
      if (it.printPending) base.printPending = true;
      if (it.futureTool) base.futureTool = it.futureTool;
      if (it.milestone) base.milestone = it.milestone;
      if (it.saleVideo) base.saleVideo = true;
      if (isTrackable(it)) {
        const s = stateOf(block, it);
        base.taskId = taskIdOf(block.id, it.key);
        base.state = s.state;
        if (s.reason) base.reason = s.reason;
      }
      return base;
    });
    const highlighted =
      (block.id === "B29" && b29Highlighted(input)) ||
      (block.id === "B08" && b08Highlighted(progress, opts.now, ctx.shopUnlocked));
    return {
      blockId: block.id,
      title: block.title,
      placement,
      homeStage: block.stage,
      highlighted,
      collapsed: block.id === "B13" && b13Collapsed(input),
      locked,
      lockReason: locked ? SHOP_LOCK_MESSAGE : null,
      complete: r.complete,
      pendingInfo: block.pendingInfoWhen && input.vitrine === null ? block.pendingInfoWhen.text : null,
      editorial: block.editorial,
      externalReview: block.externalReview ?? null,
      items,
    };
  }

  // 2) Etapas na ordem oficial; blocos “também aqui” (B29 na Etapa 5).
  const stages: PlanStageView[] = STAGES.map((s) => {
    const blocks: PlacedBlock[] = [];
    for (const id of s.blocks) {
      const r = resolved.get(id);
      if (r && !r.inHistory) blocks.push(view(r, s.number, "principal"));
    }
    for (const b of BLOCKS) {
      if (b.alsoIn?.stage === s.number && RULES[b.alsoIn.when](ctx)) {
        const r = resolved.get(b.id);
        if (r && !r.inHistory) blocks.push(view(r, s.number, "tambem_aqui"));
      }
    }
    const locked = s.number === 3 && !ctx.shopUnlocked;
    return { number: s.number, title: s.title, intro: s.intro, locked, lockReason: locked ? SHOP_LOCK_MESSAGE : null, blocks };
  });

  // 3) B28 antecipado: antes do primeiro bloco com vídeo de venda não bloqueado pelo Shop.
  const b28 = resolved.get("B28");
  if (b28 && !done(B28_CONFIRM)) {
    outer: for (const st of stages) {
      for (let k = 0; k < st.blocks.length; k++) {
        const pb = st.blocks[k];
        const def = getBlock(pb.blockId);
        const hasSale = resolved.get(pb.blockId)?.items.some((it) => it.saleVideo && !shopLocked(def.stage, it));
        if (hasSale && st.number !== 8) {
          st.blocks.splice(k, 0, view(b28, st.number, "antecipado"));
          break outer;
        }
      }
    }
  }

  const visibleStages = stages.filter((s) => s.blocks.length > 0);

  // 4) Tarefas canônicas (uma vez só, mesmo com o bloco em duas posições).
  const tasks: ScalePlan["tasks"] = {};
  for (const r of resolved.values()) {
    for (const it of r.items.filter(isTrackable)) {
      const id = taskIdOf(r.block.id, it.key);
      tasks[id] = { blockId: r.block.id, state: stateOf(r.block, it).state, text: fill(it.text, input), saleVideo: Boolean(it.saleVideo), ...(it.milestone ? { milestone: it.milestone } : {}) };
    }
  }
  const all = Object.values(tasks);
  const progressSummary = {
    done: all.filter((t) => t.state === "concluida").length,
    total: all.length,
    postponed: all.filter((t) => t.state === "adiada").length,
    locked: all.filter((t) => t.state === "bloqueada").length,
  };

  // 5) Próxima ação: ordem metodológica, pulando concluídas, bloqueadas, adiadas e aguardando.
  const seen = new Set<string>();
  const postponed: string[] = [];
  let nextAction: NextAction | null = null;
  for (const st of visibleStages) {
    for (const pb of st.blocks) {
      for (const it of pb.items) {
        if (!it.taskId || seen.has(it.taskId)) continue;
        seen.add(it.taskId);
        if (it.state === "adiada") postponed.push(it.taskId);
        if (!nextAction && it.state === "disponivel") nextAction = { kind: "tarefa", taskId: it.taskId, blockId: pb.blockId, stage: st.number };
      }
    }
  }
  if (!nextAction) {
    if (postponed.length) nextAction = { kind: "retomar_adiadas", taskIds: postponed };
    else if (all.some((t) => t.state === "bloqueada" || t.state === "aguardando_resultado")) {
      nextAction = { kind: "aguardando", reason: ctx.shopUnlocked ? "As próximas tarefas dependem de um resultado de vendas." : SHOP_LOCK_MESSAGE };
    } else nextAction = { kind: "concluido" };
  }

  const levelRow = LEVEL_TABLE.rows[input.comissao];
  const activeIds = new Set(Object.keys(tasks));

  return {
    engineVersion: ENGINE_VERSION,
    methodologyVersion: METHODOLOGY_VERSION,
    triagemVersion: TRIAGEM_VERSION,
    journeyId: stableHash(input),
    name: input.nome,
    shop: {
      unlocked: ctx.shopUnlocked,
      via,
      followersDeclared: input.seguidores,
      affiliateDeclared: input.contaAfiliada,
      affiliateApprovalVerified: false,
    },
    level: { id: input.comissao, label: levelRow[1], focus: levelRow[2] },
    stages: visibleStages,
    history: [
      ...[...resolved.values()].filter((r) => r.inHistory).map((r) => ({ blockId: r.block.id, title: r.block.title, reason: "concluido" as const })),
      // Crescimento: saiu da jornada ativa porque ela marcou 1.000 seguidores (preservado no histórico).
      ...(via === "marco" ? (["B07", "B08"] as const).map((id) => ({ blockId: id, title: getBlock(id).title, reason: "marco_mil_seguidores" as const })) : []),
    ],
    inactiveRecords: Object.keys(progress.tasks)
      .filter((id) => !activeIds.has(id))
      .sort(),
    progress: progressSummary,
    nextAction,
    tasks,
  };
}

/** B08 em destaque após 7 dias de crescimento sem o marco (início explícito, não temporizador). */
export function b08Highlighted(progress: ScaleProgress, now: string, shopUnlocked: boolean): boolean {
  if (shopUnlocked || !progress.growthStartedAt) return false;
  const elapsed = Date.parse(now) - Date.parse(progress.growthStartedAt);
  return Number.isFinite(elapsed) && elapsed >= GROWTH_HIGHLIGHT_DAYS * 24 * 60 * 60 * 1000;
}
