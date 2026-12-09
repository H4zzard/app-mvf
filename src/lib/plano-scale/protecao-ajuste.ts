/**
 * Etapa 8 da jornada (Etapa 05 de desenvolvimento): proteção (B28), diagnóstico (B29) e
 * otimização (B30). Puro: sem React, sem `Date`, sem rede, sem IA.
 *
 * Os textos oficiais continuam no catálogo (`catalog.ts`); aqui ficam só as regras de interação:
 * - B28: a confirmação canônica (`t-s-b28-confirmar`) só pode ser registrada depois de a aluna
 *   marcar os 6 cuidados. Abrir a tela, ler ou ver a aula não confirma nada.
 * - B29: a SITUAÇÃO é escolhida pela aluna entre as 4 linhas da tabela da p. 17. O app não
 *   calcula “retenção baixa” nem “CTR alto”: não há limites aprovados para vídeos (os 4% / 10% do
 *   B13 são critérios de PRODUTO e não se aplicam aqui).
 * - B30: anotações opcionais da aluna (o que ela mesma informou). Nada é sincronizado com o TikTok.
 */
import { B28_CONFIRM } from "./engine.ts";
import { applyProgress, type ProgressAction, type ProgressResult } from "./progress.ts";
import type { BlockId, RelatedRef, ScalePlan, ScaleProgress } from "./types.ts";

/**
 * Atalhos internos validados: só blocos presentes na jornada ATIVA (mesma regra das referências
 * do motor; bloco no histórico ou fora do perfil nunca vira link).
 */
export function planBlockRefs(plan: ScalePlan, ids: readonly BlockId[]): RelatedRef[] {
  const out: RelatedRef[] = [];
  for (const id of ids) {
    for (const st of plan.stages) {
      const b = st.blocks.find((x) => x.blockId === id && x.placement !== "antecipado");
      if (b) {
        out.push({ kind: "bloco", blockId: id, title: b.title, stage: b.homeStage });
        break;
      }
    }
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* B28 — Para não tomar punição                                       */
/* ------------------------------------------------------------------ */

/** Os 6 cuidados oficiais (p. 17) estão no catálogo; este é o índice do 6º (“Recebeu amostra gratuita, poste.”). */
export const B28_RULES = 6;
export const SAMPLE_RULE_INDEX = 5;

/**
 * Conferência dos cuidados. Os 5 primeiros: “entendi”. O 6º tem duas respostas honestas:
 * “entendi” (vou postar quando receber) ou “não se aplica agora” (não recebi amostra). Nenhuma
 * delas diz que ela pediu ou recebeu amostra.
 */
export interface ProtectionChecklist {
  understood: readonly number[];
  sample: "entendi" | "nao_se_aplica" | null;
}

export const EMPTY_PROTECTION: ProtectionChecklist = { understood: [], sample: null };

export function protectionReady(c: ProtectionChecklist): boolean {
  for (let k = 0; k < SAMPLE_RULE_INDEX; k++) if (!c.understood.includes(k)) return false;
  return c.sample !== null;
}

export const PROTECTION_NOT_READY = "Marque os 6 cuidados antes de confirmar.";
export const PROTECTION_USE_CHECKLIST = "Confirme pela conferência dos 6 cuidados (B28).";

/**
 * Guarda da ação de progresso: a confirmação do B28 NÃO passa pelo caminho genérico (“Já fiz”).
 * Assim nenhum componente consegue confirmar sem a conferência — vale para qualquer tela.
 */
export function guardProgressAction(action: ProgressAction): string | null {
  if (action.type === "concluir" && action.taskId === B28_CONFIRM) return PROTECTION_USE_CHECKLIST;
  return null;
}

/** Única forma de registrar a confirmação canônica do B28 (mesmo ID nas duas posições do bloco). */
export function confirmProtection(plan: ScalePlan, progress: ScaleProgress, checklist: ProtectionChecklist, at: string): ProgressResult {
  if (!protectionReady(checklist)) return { ok: false, reason: PROTECTION_NOT_READY };
  return applyProgress(plan, progress, { type: "concluir", taskId: B28_CONFIRM, at });
}

/* ------------------------------------------------------------------ */
/* B29 — Onde está o erro                                             */
/* ------------------------------------------------------------------ */

/** As 4 situações da tabela da p. 17, na ordem das linhas do catálogo (índice = linha). */
export const DIAGNOSIS_IDS = ["retencao_baixa", "visualiza_nao_clica", "ctr_alto_conversao_baixa", "ctr_baixo_conversao_alta"] as const;
export type DiagnosisId = (typeof DIAGNOSIS_IDS)[number];

export const isDiagnosisId = (v: unknown): v is DiagnosisId => typeof v === "string" && (DIAGNOSIS_IDS as readonly string[]).includes(v);
export const diagnosisRowIndex = (id: DiagnosisId) => DIAGNOSIS_IDS.indexOf(id);

/** Pergunta da ferramenta (texto de interface). */
export const DIAGNOSIS_QUESTION = "O que você está percebendo nos seus últimos vídeos?";
export const DIAGNOSIS_HYPOTHESIS_NOTE = "É uma hipótese do método, não uma certeza. Teste a mudança e compare com os próximos vídeos.";

export type PlanTool = "virais" | "estudio" | "marketplace";

/**
 * Atalhos por situação (PROPOSTA COMPLEMENTAR de UX, a validar). Blocos só viram link se
 * estiverem na jornada ativa; ferramentas só se o servidor as liberar (`safePlanHref`).
 */
export const DIAGNOSIS_LINKS: Readonly<Record<DiagnosisId, { blocks: readonly BlockId[]; tools: readonly PlanTool[] }>> = {
  retencao_baixa: { blocks: ["B19"], tools: ["virais", "estudio"] },
  visualiza_nao_clica: { blocks: ["B19", "B21", "B22"], tools: [] },
  ctr_alto_conversao_baixa: { blocks: ["B13", "B12"], tools: ["marketplace"] },
  ctr_baixo_conversao_alta: { blocks: ["B19", "B23", "B30"], tools: ["virais", "estudio"] },
};

export interface DiagnosisEntry {
  situation: DiagnosisId;
  at: string;
}

export interface DiagnosisState {
  situation: DiagnosisId | null;
  /** Escolhas anteriores (mais recente primeiro), nunca apagadas por trocar de situação. */
  history: DiagnosisEntry[];
}

export const EMPTY_DIAGNOSIS: DiagnosisState = { situation: null, history: [] };
export const DIAGNOSIS_HISTORY_LIMIT = 20;

export function chooseDiagnosis(d: DiagnosisState, situation: DiagnosisId | null, at: string): DiagnosisState | null {
  if (situation !== null && !isDiagnosisId(situation)) return null;
  if (d.situation === situation) return d;
  const history = situation ? [{ situation, at }, ...d.history].slice(0, DIAGNOSIS_HISTORY_LIMIT) : d.history;
  return { situation, history };
}

/* ------------------------------------------------------------------ */
/* B30 — Otimização semanal (anotações da aluna)                      */
/* ------------------------------------------------------------------ */

export const OPTIMIZATION_LIMITS = { entries: 12, product: 80, video: 120, result: 200, keep: 200, change: 200 } as const;

/** Tudo é texto informado pela própria aluna. Nada é verificado nem vem do TikTok. */
export interface OptimizationNote {
  id: string;
  product: string;
  video: string;
  result: string;
  keep: string;
  change: string;
  at: string;
}

export type OptimizationDraft = Omit<OptimizationNote, "id" | "at">;
export const EMPTY_OPTIMIZATION_DRAFT: OptimizationDraft = { product: "", video: "", result: "", keep: "", change: "" };

const clean = (s: string, max: number) =>
  s
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);

export function cleanOptimization(d: OptimizationDraft): OptimizationDraft | { error: string } {
  for (const k of Object.keys(EMPTY_OPTIMIZATION_DRAFT) as (keyof OptimizationDraft)[]) {
    if (d[k].trim().length > OPTIMIZATION_LIMITS[k]) return { error: `Texto longo demais (até ${OPTIMIZATION_LIMITS[k]} caracteres).` };
  }
  const out: OptimizationDraft = {
    product: clean(d.product, OPTIMIZATION_LIMITS.product),
    video: clean(d.video, OPTIMIZATION_LIMITS.video),
    result: clean(d.result, OPTIMIZATION_LIMITS.result),
    keep: clean(d.keep, OPTIMIZATION_LIMITS.keep),
    change: clean(d.change, OPTIMIZATION_LIMITS.change),
  };
  if (!out.video && !out.keep && !out.change) return { error: "Escreva pelo menos o vídeo de referência, o que vai manter ou o que vai mudar." };
  return out;
}
