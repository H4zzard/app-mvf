/**
 * Contexto SCALE por requisição, PURO com dependências injetadas (D170). O servidor
 * (`server.ts`) injeta a sessão real, o `rpc` com service role e a leitura do plano antigo; os
 * testes de banco (PGlite + migrations) injetam o mesmo `rpc` contra Postgres. Assim o portão, a
 * persistência e a porta de entrada são testados juntos, sem modo demo.
 *
 * Falhas: só “função SCALE ausente” (migration não aplicada) desliga. Qualquer outra falha de
 * leitura SOBE como erro — nunca vira “sem plano” nem “SCALE desligado”.
 */
import { decideScaleGate, scaleEnvMode, type Env, type ScaleGate, type ScaleGateFacts } from "./activation.ts";
import { isMissingScaleFunction, loadScaleState, schemaVersion, SCALE_SCHEMA_VERSION, type ScaleRpc, type ScaleServerState } from "./db-store.ts";
import type { EntryFacts } from "./entry.ts";

export interface ScaleContext {
  gate: ScaleGate;
  /** Só no modo persistido: identidade verificada + rpc + estado lido do banco. */
  member: { userId: string; rpc: ScaleRpc; state: ScaleServerState } | null;
}

export type ContextViewer = { kind: "demo" } | { kind: "member"; userId: string } | { kind: "outro" };

export interface ScaleContextDeps {
  env: Env;
  viewer: ContextViewer;
  approvals: ScaleGateFacts["approvals"];
  /** Decisão A7 versionada (`SCALE_LEGACY_DECISION`). */
  legacyDecision: ScaleGateFacts["legacyDecision"];
  /** null = persistência do servidor não configurada. */
  rpc: ScaleRpc | null;
  /** Aluna do fluxo antigo: plano ativo OU questionário antigo concluído. Deve LANÇAR em falha de consulta. */
  hasLegacyPlan: (userId: string) => Promise<boolean>;
}

export async function resolveScaleContext(d: ScaleContextDeps): Promise<ScaleContext> {
  const base = {
    env: d.env,
    viewer: d.viewer.kind === "demo" ? ("demo" as const) : d.viewer.kind === "member" ? ("member" as const) : ("outro" as const),
    expectedSchemaVersion: SCALE_SCHEMA_VERSION,
    approvals: d.approvals,
    legacyDecision: d.legacyDecision,
  };
  const off = { serverStore: false, schemaVersion: null, cohort: null, hasLegacyPlan: false, hasScaleData: false };
  if (scaleEnvMode(d.env) === "desligado" || d.viewer.kind !== "member") return { gate: decideScaleGate({ ...base, ...off }), member: null };
  if (!d.rpc) return { gate: decideScaleGate({ ...base, ...off }), member: null };
  const userId = d.viewer.userId;

  let version: number | null = null;
  try {
    version = await schemaVersion(d.rpc);
  } catch (e) {
    if (!isMissingScaleFunction(e)) throw e;
    version = null;
  }
  if (version !== SCALE_SCHEMA_VERSION) {
    return { gate: decideScaleGate({ ...base, ...off, serverStore: true, schemaVersion: version }), member: null };
  }
  const [state, legacy] = await Promise.all([loadScaleState(d.rpc, userId), d.hasLegacyPlan(userId)]);
  const gate = decideScaleGate({
    ...base,
    serverStore: true,
    schemaVersion: version,
    cohort: state.rollout,
    hasLegacyPlan: legacy,
    hasScaleData: Boolean(state.triage || state.record),
  });
  return { gate, member: gate.mode === "persistido" ? { userId, rpc: d.rpc, state } : null };
}

/** Fatos da porta de entrada a partir do contexto + estado do fluxo antigo (lido com a sessão da aluna). */
export function entryFactsOf(ctx: ScaleContext, old: { hasOldProfile: boolean; hasOldPlan: boolean }): EntryFacts {
  const state = ctx.gate.mode === "persistido" ? ctx.member?.state : null;
  if (ctx.gate.mode === "persistido" && !state) throw new Error("Estado do plano indisponível.");
  return {
    viewer: "member",
    scale: ctx.gate.mode,
    hasOldProfile: old.hasOldProfile,
    hasOldPlan: old.hasOldPlan,
    scaleTriage: !state?.triage ? "nenhuma" : state.triage.status === "completed" ? "entregue" : "rascunho",
    scaleRecord: Boolean(state?.record),
  };
}
