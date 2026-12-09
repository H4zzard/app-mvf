import "server-only";
import { cache } from "react";
import { getViewer, authorizeMemberAction } from "@/lib/auth/viewer";
import { readConfig } from "@/lib/config/env";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { PRIVACY_NOTICE } from "@/config/primeiro-acesso";
import { SCALE_APPROVALS } from "@/config/scale-lancamento";
import { decideScaleGate, scaleEnvMode, type ScaleGate } from "./activation.ts";
import { loadScaleState, schemaVersion, SCALE_SCHEMA_VERSION, type ScaleRpc, type ScaleServerState } from "./db-store.ts";
import { bootFromState, type ScaleBoot } from "./boot.ts";

/**
 * Servidor do MVF SCALE (Etapa 06). Único ponto que cria o `rpc` com service role para as funções
 * `scale_*` — e SÓ depois de verificar a sessão (getClaims + my_access) e o portão de ativação.
 * Nada daqui vai ao navegador além do que as Actions devolvem explicitamente.
 */

function rpcFromAdmin(): ScaleRpc | null {
  const admin = createSupabaseAdminClient();
  if (!admin) return null;
  return async (fn, args) => {
    const { data, error } = await admin.rpc(fn, args);
    // Só a mensagem do banco (ex.: revision_conflict); nunca payload em log.
    if (error) throw new Error(error.message);
    return data;
  };
}

async function hasLegacyPlan(userId: string): Promise<boolean> {
  const admin = createSupabaseAdminClient();
  if (!admin) return false;
  const { count, error } = await admin.from("user_plan_snapshots").select("user_id", { count: "exact", head: true }).eq("user_id", userId).eq("is_active", true);
  if (error) throw new Error("Falha ao verificar o plano anterior.");
  return (count ?? 0) > 0;
}

export interface ScaleContext {
  gate: ScaleGate;
  /** Só no modo persistido: identidade verificada + rpc + estado lido do banco. */
  member: { userId: string; rpc: ScaleRpc; state: ScaleServerState } | null;
}

/**
 * Decide o modo POR REQUISIÇÃO. Falha de banco no modo persistido → erro (a página mostra a
 * falha), nunca troca silenciosa para memória.
 */
export const getScaleContext = cache(async (): Promise<ScaleContext> => {
  const viewer = await getViewer();
  const env = process.env;
  const base = {
    env,
    viewer: viewer.kind === "demo" ? ("demo" as const) : viewer.kind === "member" ? ("member" as const) : ("outro" as const),
    expectedSchemaVersion: SCALE_SCHEMA_VERSION,
    approvals: { ...SCALE_APPROVALS, privacyNotice: PRIVACY_NOTICE.status },
  };
  if (scaleEnvMode(env) === "desligado" || viewer.kind !== "member") {
    return { gate: decideScaleGate({ ...base, serverStore: false, schemaVersion: null, cohort: null, hasLegacyPlan: false, hasScaleData: false }), member: null };
  }
  const config = readConfig();
  const rpc = config.authMode === "supabase" ? rpcFromAdmin() : null;
  if (!rpc) return { gate: decideScaleGate({ ...base, serverStore: false, schemaVersion: null, cohort: null, hasLegacyPlan: false, hasScaleData: false }), member: null };

  let version: number | null = null;
  try {
    version = await schemaVersion(rpc);
  } catch {
    version = null; // função ausente = migration não aplicada → desligado
  }
  if (version !== SCALE_SCHEMA_VERSION) {
    return { gate: decideScaleGate({ ...base, serverStore: true, schemaVersion: version, cohort: null, hasLegacyPlan: false, hasScaleData: false }), member: null };
  }
  const [state, legacy] = await Promise.all([loadScaleState(rpc, viewer.userId), hasLegacyPlan(viewer.userId)]);
  const gate = decideScaleGate({
    ...base,
    serverStore: true,
    schemaVersion: version,
    cohort: state.rollout,
    hasLegacyPlan: legacy,
    hasScaleData: Boolean(state.triage || state.record),
  });
  return { gate, member: gate.mode === "persistido" ? { userId: viewer.userId, rpc, state } : null };
});

export type ScaleActionAuth = { ok: true; userId: string; rpc: ScaleRpc } | { ok: false; message: string };

/**
 * Para Server Actions: reautoriza a aluna (sessão + matrícula) e o portão a cada chamada.
 * Só o modo persistido grava; demo/memória nunca chama o banco.
 */
export async function authorizeScaleAction(): Promise<ScaleActionAuth> {
  const auth = await authorizeMemberAction();
  if (!auth.ok) return { ok: false, message: auth.error === "unauthenticated" ? "Sua sessão expirou. Entre de novo." : "Seu acesso não está ativo." };
  const ctx = await getScaleContext();
  if (ctx.gate.mode !== "persistido" || !ctx.member || ctx.member.userId !== auth.viewer.userId) {
    return { ok: false, message: "O plano MVF SCALE não está disponível para a sua conta." };
  }
  return { ok: true, userId: auth.viewer.userId, rpc: ctx.member.rpc };
}

export interface ScaleShellState {
  /** Menu “Plano” e Início podem levar ao plano SCALE. */
  enabled: boolean;
  owner: string;
  boot: ScaleBoot | null;
}

/** Para o layout privado: modo + estado inicial da PRÓPRIA aluna (nada de outra conta). */
export async function scaleShellState(): Promise<ScaleShellState> {
  const viewer = await getViewer();
  const owner = viewer.kind === "member" ? viewer.userId : "demo";
  const ctx = await getScaleContext();
  if (ctx.gate.mode === "memoria") return { enabled: true, owner, boot: { mode: "memoria" } };
  if (ctx.gate.mode === "persistido" && ctx.member) return { enabled: true, owner, boot: bootFromState(ctx.member.state, ctx.gate.invite) };
  return { enabled: false, owner, boot: null };
}
