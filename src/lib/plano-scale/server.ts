import "server-only";
import { cache } from "react";
import { getViewer, authorizeMemberAction } from "@/lib/auth/viewer";
import { readConfig } from "@/lib/config/env";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { PRIVACY_NOTICE } from "@/config/primeiro-acesso";
import { SCALE_APPROVALS, SCALE_LEGACY_DECISION } from "@/config/scale-lancamento";
import type { ScaleRpc } from "./db-store.ts";
import { resolveScaleContext, type ScaleContext } from "./context.ts";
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
    if (error) throw Object.assign(new Error(error.message), { code: error.code });
    return data;
  };
}

/**
 * Aluna do fluxo antigo (A7): plano anterior ativo OU questionário antigo concluído (a mesma régua da porta de
 * entrada). Assim, com `manter`, quem já respondeu o questionário antigo nunca recebe o cartão do plano novo.
 */
async function hasLegacyPlan(userId: string): Promise<boolean> {
  const admin = createSupabaseAdminClient();
  if (!admin) return false;
  const [plan, sub] = await Promise.all([
    admin.from("user_plan_snapshots").select("user_id", { count: "exact", head: true }).eq("user_id", userId).eq("is_active", true),
    admin.from("onboarding_submissions").select("user_id", { count: "exact", head: true }).eq("user_id", userId).eq("status", "completed"),
  ]);
  if (plan.error || sub.error) throw new Error("Falha ao verificar o plano anterior.");
  return (plan.count ?? 0) > 0 || (sub.count ?? 0) > 0;
}

export type { ScaleContext } from "./context.ts";

/**
 * Decide o modo POR REQUISIÇÃO (`resolveScaleContext`). Falha de banco no modo persistido → erro (a
 * página mostra a falha), nunca troca silenciosa para memória nem “sem SCALE”.
 */
export const getScaleContext = cache(async (): Promise<ScaleContext> => {
  const viewer = await getViewer();
  const config = readConfig();
  return resolveScaleContext({
    env: process.env,
    viewer: viewer.kind === "member" ? { kind: "member", userId: viewer.userId } : viewer.kind === "demo" ? { kind: "demo" } : { kind: "outro" },
    approvals: { ...SCALE_APPROVALS, privacyNotice: PRIVACY_NOTICE.status },
    legacyDecision: SCALE_LEGACY_DECISION,
    rpc: viewer.kind === "member" && config.authMode === "supabase" ? rpcFromAdmin() : null,
    hasLegacyPlan,
  });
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
