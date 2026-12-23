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
  /**
   * Portão da JORNADA DA DANI (D190): as MESMAS regras do SCALE (ambiente, grupo/rollout, aprovações,
   * migration), exceto a A7 “manter” — a transição das alunas antigas para a jornada nova foi autorizada
   * pelo operador. O SCALE continua com A7 = manter. Nada antigo é lido, convertido ou apagado.
   */
  dani: { gate: ScaleGate; member: { userId: string; rpc: ScaleRpc } | null };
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
  /** Aluna do fluxo antigo: plano anterior válido (snapshot ativo, D176). Deve LANÇAR em falha de consulta. */
  hasLegacyPlan: (userId: string) => Promise<boolean>;
  /**
   * Liberação da jornada da Dani (D208, `DANI_RELEASE`): `"todas"` abre a jornada para toda conta real com acesso
   * ativo, sem depender do ambiente/grupo/aprovações do SCALE (o SCALE continua com o portão dele). Padrão: portão.
   */
  daniRelease?: "portao" | "todas";
}

export async function resolveScaleContext(d: ScaleContextDeps): Promise<ScaleContext> {
  const ctx = await resolveScaleBase(d);
  // D208: jornada liberada para todas. A memória do desenvolvimento e o portão já aberto ficam como estão;
  // a jornada confere a própria migration (`dani_schema_version`) e o aviso de dados dela.
  if (d.daniRelease !== "todas" || d.viewer.kind !== "member" || !d.rpc) return ctx;
  if (ctx.dani.gate.mode !== "desligado") return ctx;
  const gate: ScaleGate = { mode: "persistido", envMode: "lancamento", allowVideoSimulation: false, invite: false, pending: [] };
  return { ...ctx, dani: { gate, member: { userId: d.viewer.userId, rpc: d.rpc } } };
}

async function resolveScaleBase(d: ScaleContextDeps): Promise<ScaleContext> {
  const base = {
    env: d.env,
    viewer: d.viewer.kind === "demo" ? ("demo" as const) : d.viewer.kind === "member" ? ("member" as const) : ("outro" as const),
    expectedSchemaVersion: SCALE_SCHEMA_VERSION,
    approvals: d.approvals,
    legacyDecision: d.legacyDecision,
  };
  const off = { serverStore: false, schemaVersion: null, cohort: null, hasLegacyPlan: false, hasScaleData: false };
  const same = (gate: ScaleGate): ScaleContext => ({ gate, member: null, dani: { gate, member: null } });
  if (scaleEnvMode(d.env) === "desligado" || d.viewer.kind !== "member") return same(decideScaleGate({ ...base, ...off }));
  if (!d.rpc) return same(decideScaleGate({ ...base, ...off }));
  const userId = d.viewer.userId;

  let version: number | null = null;
  try {
    version = await schemaVersion(d.rpc);
  } catch (e) {
    if (!isMissingScaleFunction(e)) throw e;
    version = null;
  }
  if (version !== SCALE_SCHEMA_VERSION) {
    return same(decideScaleGate({ ...base, ...off, serverStore: true, schemaVersion: version }));
  }
  const [state, legacy] = await Promise.all([loadScaleState(d.rpc, userId), d.hasLegacyPlan(userId)]);
  const facts = {
    ...base,
    serverStore: true,
    schemaVersion: version,
    cohort: state.rollout,
    hasLegacyPlan: legacy,
    hasScaleData: Boolean(state.triage || state.record),
  };
  const gate = decideScaleGate(facts);
  const daniGate = decideScaleGate({ ...facts, hasLegacyPlan: false });
  return {
    gate,
    member: gate.mode === "persistido" ? { userId, rpc: d.rpc, state } : null,
    dani: { gate: daniGate, member: daniGate.mode === "persistido" ? { userId, rpc: d.rpc } : null },
  };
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
