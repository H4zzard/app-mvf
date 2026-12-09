/**
 * Geração do plano (PDF p. 18–19) — lógica pura + orquestração com o armazenamento.
 *
 * “Por trás: salvar as respostas e montar o plano ao mesmo tempo. Não usa IA.”
 * - Idempotente: as mesmas respostas já salvas não geram de novo (retry e retomada seguros).
 * - O plano anterior só é substituído DEPOIS de o novo ser montado e validado.
 * - O progresso é preservado por ID estável; replanejar nunca apaga registros.
 * - O espaço de trabalho (Etapa 04: produto escolhido, análises, meta diária) também é preservado.
 */
import type { TriagemSubmission } from "../triagem/contract.ts";
import { TRIAGEM_VERSION } from "../triagem/questions.ts";
import { METHODOLOGY_VERSION } from "./catalog.ts";
import { ENGINE_VERSION, EMPTY_PROGRESS, buildScalePlan, stableHash } from "./engine.ts";
import { seedFromTriagem, startGrowthIfNeeded } from "./progress.ts";
import { workspaceOf, type ScalePlanStore, type ScaleRecord } from "./storage.ts";
import { EMPTY_WORKSPACE } from "./workspace.ts";
import type { ScalePlan } from "./types.ts";

export type GenerationResult = { ok: true; record: ScaleRecord; plan: ScalePlan; reused: boolean } | { ok: false; message: string };

export const GENERATION_ERROR = "Não conseguimos montar seu plano agora";

/**
 * Monta e salva o plano a partir da entrega da triagem. Recebe SÓ a submissão; usa apenas o
 * `planInput` (os dados da equipe ficam de fora do armazenamento do plano).
 */
export async function generatePlan(store: ScalePlanStore, submission: TriagemSubmission, now: string): Promise<GenerationResult> {
  const input = submission.planInput;
  const journeyId = stableHash(input);
  try {
    const existing = await store.loadRecord();
    const gen = await store.loadGeneration();
    if (existing && existing.journeyId === journeyId && gen.status === "concluida" && gen.journeyId === journeyId) {
      return { ok: true, record: existing, plan: buildScalePlan(existing.input, existing.progress, { now }), reused: true };
    }
    await store.saveGeneration({ status: "em_andamento", journeyId, startedAt: now });
    const record = composeRecord(existing, input, now);
    const plan = buildScalePlan(record.input, record.progress, { now });
    await store.saveRecord(record);
    await store.saveGeneration({ status: "concluida", journeyId, finishedAt: now });
    return { ok: true, record, plan, reused: false };
  } catch {
    await store.saveGeneration({ status: "falhou", journeyId, message: GENERATION_ERROR }).catch(() => undefined);
    return { ok: false, message: GENERATION_ERROR };
  }
}

/**
 * Monta o registro novo a partir das entradas validadas, preservando por ID estável o progresso e o
 * espaço de trabalho do registro anterior. Lança erro se o plano não passar nos invariantes
 * (o anterior continua valendo). Fonte única para a memória e para o banco.
 */
export function composeRecord(existing: ScaleRecord | null, input: TriagemSubmission["planInput"], now: string): ScaleRecord {
  let progress = existing?.progress ?? EMPTY_PROGRESS;
  progress = seedFromTriagem(progress, input, now);
  progress = startGrowthIfNeeded(progress, input, now);
  validatePlan(buildScalePlan(input, progress, { now }));
  return {
    version: 1,
    engineVersion: ENGINE_VERSION,
    methodologyVersion: METHODOLOGY_VERSION,
    triagemVersion: TRIAGEM_VERSION,
    journeyId: stableHash(input),
    input,
    progress,
    // Replanejar preserva as escolhas da aluna (produto, análises, meta): não dependem das respostas.
    workspace: existing ? workspaceOf(existing) : EMPTY_WORKSPACE,
    savedAt: now,
  };
}

/**
 * “Se ela fechar no meio: ao voltar, abre o plano se já foi salvo; se não, gera de novo.”
 */
export async function resumeOrGenerate(store: ScalePlanStore, submission: TriagemSubmission, now: string): Promise<GenerationResult> {
  return generatePlan(store, submission, now);
}

/** Invariantes mínimos antes de salvar (falha → erro recuperável, sem perder respostas). */
export function validatePlan(plan: ScalePlan): void {
  if (plan.stages.length === 0) throw new Error("Plano vazio.");
  const ids = Object.keys(plan.tasks);
  if (ids.some((id) => !/^t-[a-z0-9-]{1,60}$/.test(id))) throw new Error("ID de tarefa inválido.");
}

/* ------------------------------------------------------------------ */
/* Linha do tempo da tela “Gerando seu plano de ação…” (p. 18–19)       */
/* ------------------------------------------------------------------ */

export const GENERATION_STEPS = ["Lendo suas respostas", "Vendo o momento do seu perfil", "Separando suas aulas", "Montando o passo a passo"] as const;
export const GENERATION_MIN_MS = 6000;
export const GENERATION_STEP_MS = 1500;
/** “Se demorar: a barra para em 95%.” */
export const GENERATION_HOLD_PERCENT = 95;

export type GenerationOutcome = "pendente" | "ok" | "erro";

export interface GenerationView {
  phase: "gerando" | "pronto" | "erro";
  percent: number;
  stepsDone: number;
}

/**
 * Estado visual pelo tempo decorrido e pelo resultado REAL. 100% e “Seu plano está pronto” só
 * com o plano salvo E a animação (6 s) terminada. Pendente: no máximo 95% e 3 etapas marcadas.
 */
export function generationView(elapsedMs: number, outcome: GenerationOutcome): GenerationView {
  if (outcome === "erro") return { phase: "erro", percent: 0, stepsDone: 0 };
  const t = Math.max(0, elapsedMs);
  const linear = Math.floor((Math.min(t, GENERATION_MIN_MS) / GENERATION_MIN_MS) * 100);
  const steps = Math.min(GENERATION_STEPS.length, Math.floor(t / GENERATION_STEP_MS));
  if (outcome === "ok" && t >= GENERATION_MIN_MS) return { phase: "pronto", percent: 100, stepsDone: GENERATION_STEPS.length };
  return { phase: "gerando", percent: Math.min(linear, GENERATION_HOLD_PERCENT), stepsDone: Math.min(steps, GENERATION_STEPS.length - 1) };
}
