"use client";

/**
 * Sessão do primeiro acesso + plano MVF SCALE no NAVEGADOR, em MEMÓRIA (Etapa 02, só no dev).
 * Fonte única do estado da triagem e do plano entre `/primeiro-acesso` e `/meu-plano/scale`.
 * Sobrevive à navegação dentro do app; some ao recarregar, fechar a aba ou reiniciar o servidor.
 * Sem localStorage. A persistência real (conta da aluna, banco) é da Etapa 06.
 */
import { useSyncExternalStore } from "react";
import { reduceFirstAccess, type FirstAccessAction, type FirstAccessState } from "@/lib/triagem/flow";
import type { TriagemSubmission } from "@/lib/triagem/contract";
import { createMemoryStore } from "@/lib/plano-scale/storage";
import type { ScaleRecord } from "@/lib/plano-scale/storage";
import { generatePlan, type GenerationResult } from "@/lib/plano-scale/generation";
import { buildScalePlan } from "@/lib/plano-scale/engine";
import { applyProgress, type ProgressAction } from "@/lib/plano-scale/progress";
import type { ScalePlan } from "@/lib/plano-scale/types";

const store = createMemoryStore();

interface Snapshot {
  triage: FirstAccessState | null;
  record: ScaleRecord | null;
}

let snapshot: Snapshot = { triage: null, record: null };
const listeners = new Set<() => void>();

function set(next: Partial<Snapshot>) {
  snapshot = { ...snapshot, ...next };
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

const SERVER_SNAPSHOT: Snapshot = { triage: null, record: null };

export function useScaleSession(): Snapshot {
  return useSyncExternalStore(
    subscribe,
    () => snapshot,
    () => SERVER_SNAPSHOT,
  );
}

/* ---------------- Triagem ---------------- */

/** `fallback`: estado inicial da tela quando a sessão ainda não tem triagem. */
export function dispatchTriage(action: FirstAccessAction, fallback: FirstAccessState) {
  const current = snapshot.triage ?? fallback;
  const next = reduceFirstAccess(current, action);
  if (next !== current) set({ triage: next });
}

/* ---------------- Geração ---------------- */

export type DevSimulation = "lento" | "erro" | null;

/**
 * Monta e salva o plano. `simulation` (só no desenvolvimento) força demora ou um erro na gravação
 * para testar a tela “Gerando seu plano”.
 */
export async function runGeneration(submission: TriagemSubmission, simulation: DevSimulation): Promise<GenerationResult> {
  store.simulate(simulation === "lento" ? { saveDelayMs: 9000 } : simulation === "erro" ? { failSaves: 1 } : {});
  const result = await generatePlan(store, submission, new Date().toISOString());
  store.simulate({});
  if (result.ok) set({ record: result.record });
  return result;
}

export async function generationFinishedFor(journeyId: string): Promise<boolean> {
  const g = await store.loadGeneration();
  return g.status === "concluida" && g.journeyId === journeyId;
}

/* ---------------- Plano e progresso ---------------- */

export function planOf(record: ScaleRecord): ScalePlan {
  return buildScalePlan(record.input, record.progress, { now: new Date().toISOString() });
}

/** Aplica “Já fiz”, “Fazer depois”, “Desfazer” ou o marco de 1.000 seguidores e salva. */
export async function updateProgress(action: ProgressAction): Promise<string | null> {
  const record = snapshot.record;
  if (!record) return "Nenhum plano nesta sessão.";
  const result = applyProgress(planOf(record), record.progress, action);
  if (!result.ok) return result.reason;
  const next: ScaleRecord = { ...record, progress: result.progress, savedAt: action.at };
  set({ record: next });
  await store.saveRecord(next);
  return null;
}

/** “Editar respostas” a partir do plano: volta a triagem para a revisão (as respostas ficam). */
export function reopenTriage(): boolean {
  if (!snapshot.triage) return false;
  set({ triage: reduceFirstAccess(snapshot.triage, { type: "reopen" }) });
  return true;
}
