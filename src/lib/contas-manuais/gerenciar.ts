import "server-only";
import { createHash } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { getViewer } from "@/lib/auth/viewer";
import { readConfig } from "@/lib/config/env";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { gestaoViewer } from "@/lib/admin/gestao-server";
import { manualEntitlement } from "@/lib/admin/manual-account";
import { decideRoleChange, decideTurmaChange, MANAGEABLE_ROLES, summarizeAccess, type AccountAccessSummary, type ManageableRole, type RoleChangeError, type TurmaChangeError } from "@/lib/admin/account-manage";
import { normalizeEmail } from "@/lib/kiwify/rules";
import type { TurmaId } from "@/config/turmas";

/**
 * Gerenciar UMA conta pela Gestão (D207): papéis da equipe, turma, acesso manual e reenvio do convite.
 *
 * Mesma exceção consciente das contas manuais (D201): papéis e direitos de acesso só são graváveis com a chave de
 * serviço. Barreiras: Gestão real + papel admin lido do banco (`students:manage`) em CADA chamada, travas puras
 * (`account-manage.ts`), uma conta por chamada e auditoria em admin_audit_log com o id de quem fez (nunca o e-mail).
 */
export type ManageError = "sem_permissao" | "indisponivel" | "nao_encontrada" | "falha" | RoleChangeError | TurmaChangeError | "sem_manual" | "limite" | "sem_email";

export interface AccountManagement {
  self: boolean;
  email: string | null;
  roles: ManageableRole[];
  adminCount: number;
  access: AccountAccessSummary;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function context(): Promise<{ ok: true; actorId: string; db: NonNullable<ReturnType<typeof createSupabaseAdminClient>> } | { ok: false; error: ManageError }> {
  const auth = await gestaoViewer("students:manage");
  if (!auth.ok) return { ok: false, error: auth.error === "indisponivel" ? "indisponivel" : "sem_permissao" };
  const viewer = await getViewer();
  if (viewer.kind !== "member") return { ok: false, error: "sem_permissao" };
  const db = createSupabaseAdminClient();
  if (!db) return { ok: false, error: "indisponivel" };
  return { ok: true, actorId: viewer.userId, db };
}

function fail(step: string, error: { code?: string }): { ok: false; error: "falha" } {
  console.warn("[gestao] gerenciar conta", { step, code: error.code ?? "sem_codigo" });
  return { ok: false, error: "falha" };
}

type Db = NonNullable<ReturnType<typeof createSupabaseAdminClient>>;

async function snapshot(db: Db, targetId: string) {
  const [user, roles, admins, ents] = await Promise.all([
    db.auth.admin.getUserById(targetId),
    db.from("user_roles").select("role").eq("user_id", targetId),
    db.from("user_roles").select("user_id", { count: "exact", head: true }).eq("role", "admin"),
    db.from("purchase_entitlements").select("order_id, product_id, source, access_state").eq("user_id", targetId),
  ]);
  if (user.error || !user.data?.user) return null;
  if (roles.error || admins.error || ents.error) throw new Error("leitura");
  return {
    email: normalizeEmail(user.data.user.email ?? "") ?? null,
    roles: (roles.data ?? []).map((r) => String(r.role)),
    adminCount: admins.count ?? 0,
    access: summarizeAccess((ents.data ?? []).map((e) => ({ orderId: String(e.order_id), productId: String(e.product_id), source: String(e.source), state: String(e.access_state) }))),
  };
}

async function audit(db: Db, actorId: string, action: string, targetId: string, details: Record<string, unknown>) {
  const { error } = await db.from("admin_audit_log").insert({ actor: actorId, action, target_user_id: targetId, details: { ...details, via: "gestao" } });
  if (error) console.warn("[gestao] auditoria", { action, code: error.code ?? "sem_codigo" });
  return !error;
}

/** Situação da conta para o cartão “Gerenciar conta” (só admin). */
export async function loadAccountManagement(targetId: string): Promise<{ ok: true; value: AccountManagement } | { ok: false; error: ManageError }> {
  if (!UUID.test(targetId)) return { ok: false, error: "nao_encontrada" };
  const c = await context();
  if (!c.ok) return c;
  try {
    const s = await snapshot(c.db, targetId);
    if (!s) return { ok: false, error: "nao_encontrada" };
    return { ok: true, value: { self: c.actorId === targetId, email: s.email, roles: MANAGEABLE_ROLES.filter((r) => s.roles.includes(r)), adminCount: s.adminCount, access: s.access } };
  } catch {
    return { ok: false, error: "falha" };
  }
}

export async function setAccountRole(targetId: string, role: unknown, grant: boolean): Promise<{ ok: true } | { ok: false; error: ManageError }> {
  if (!UUID.test(targetId)) return { ok: false, error: "nao_encontrada" };
  const c = await context();
  if (!c.ok) return c;
  let s;
  try {
    s = await snapshot(c.db, targetId);
  } catch {
    return { ok: false, error: "falha" };
  }
  if (!s) return { ok: false, error: "nao_encontrada" };
  const d = decideRoleChange({ actorId: c.actorId, targetId, role, grant, currentRoles: s.roles, adminCount: s.adminCount });
  if (!d.ok) return d;
  const op = grant
    ? await c.db.from("user_roles").upsert({ user_id: targetId, role: d.role, granted_by: `gestao:${c.actorId}` }, { onConflict: "user_id,role" })
    : await c.db.from("user_roles").delete().eq("user_id", targetId).eq("role", d.role);
  if (op.error) return fail(grant ? "conceder papel" : "remover papel", op.error);
  // Trava do último admin conferida de novo DEPOIS (duas pessoas removendo ao mesmo tempo): desfaz se zerou.
  if (!grant && d.role === "admin") {
    const after = await c.db.from("user_roles").select("user_id", { count: "exact", head: true }).eq("role", "admin");
    if (!after.error && (after.count ?? 0) < 1) {
      await c.db.from("user_roles").upsert({ user_id: targetId, role: "admin", granted_by: `gestao:${c.actorId}` }, { onConflict: "user_id,role" });
      return { ok: false, error: "ultimo_admin" };
    }
  }
  await audit(c.db, c.actorId, grant ? "role_grant" : "role_revoke", targetId, { role: d.role });
  return { ok: true };
}

const manualOrderId = (email: string) => `manual-${createHash("sha256").update(email).digest("hex").slice(0, 16)}`;

/** Mudar a turma (MVF ↔ SCALE) = acesso manual ativo com o produto da turma (mesmo pedido sintético do D201). */
export async function setAccountTurma(targetId: string, to: unknown): Promise<{ ok: true; turma: TurmaId } | { ok: false; error: ManageError }> {
  if (!UUID.test(targetId)) return { ok: false, error: "nao_encontrada" };
  const c = await context();
  if (!c.ok) return c;
  let s;
  try {
    s = await snapshot(c.db, targetId);
  } catch {
    return { ok: false, error: "falha" };
  }
  if (!s) return { ok: false, error: "nao_encontrada" };
  if (!s.email) return { ok: false, error: "sem_email" };
  const d = decideTurmaChange(s.access, to);
  if (!d.ok) return d;
  const orderId = s.access.manual?.orderId ?? manualOrderId(s.email);
  const now = new Date().toISOString();
  const ent = await c.db.from("purchase_entitlements").upsert(manualEntitlement({ email: s.email, turma: d.turma }, targetId, orderId, now), { onConflict: "order_id" });
  if (ent.error) return fail("turma", ent.error);
  await audit(c.db, c.actorId, "turma_set", targetId, { order_id: orderId, from: s.access.turma, to: d.turma });
  return { ok: true, turma: d.turma };
}

/** Encerrar ou reativar o acesso MANUAL (compras da Kiwify seguem o pedido: reembolso/estorno encerram sozinhos). */
export async function setManualAccess(targetId: string, active: boolean): Promise<{ ok: true } | { ok: false; error: ManageError }> {
  if (!UUID.test(targetId)) return { ok: false, error: "nao_encontrada" };
  const c = await context();
  if (!c.ok) return c;
  let s;
  try {
    s = await snapshot(c.db, targetId);
  } catch {
    return { ok: false, error: "falha" };
  }
  if (!s) return { ok: false, error: "nao_encontrada" };
  if (!s.access.manual) return { ok: false, error: "sem_manual" };
  if (s.access.manual.active === active) return { ok: false, error: "sem_mudanca" };
  const now = new Date().toISOString();
  const op = await c.db
    .from("purchase_entitlements")
    .update(active ? { access_state: "active", revoked_at: null, revoked_reason: null, updated_at: now } : { access_state: "revoked", revoked_at: now, revoked_reason: "gestao", updated_at: now })
    .eq("order_id", s.access.manual.orderId)
    .eq("source", "manual");
  if (op.error) return fail(active ? "reativar" : "encerrar", op.error);
  await audit(c.db, c.actorId, active ? "manual_access_restore" : "manual_access_revoke", targetId, { order_id: s.access.manual.orderId });
  return { ok: true };
}

/** Reenviar o link de acesso (o MESMO envio do login; nunca cria conta). */
export async function resendInvite(targetId: string): Promise<{ ok: true } | { ok: false; error: ManageError }> {
  if (!UUID.test(targetId)) return { ok: false, error: "nao_encontrada" };
  const c = await context();
  if (!c.ok) return c;
  const config = readConfig();
  if (!config.supabase) return { ok: false, error: "indisponivel" };
  const user = await c.db.auth.admin.getUserById(targetId);
  if (user.error || !user.data?.user) return { ok: false, error: "nao_encontrada" };
  const email = normalizeEmail(user.data.user.email ?? "");
  if (!email) return { ok: false, error: "sem_email" };
  // Cliente sem sessão (não mexe no login de quem está na Gestão).
  const anon = createClient(config.supabase.url, config.supabase.publishableKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error } = await anon.auth.signInWithOtp({ email, options: { shouldCreateUser: false, emailRedirectTo: `${config.appBaseUrl}/auth/confirm` } });
  if (error) {
    console.warn("[gestao] reenviar convite", { code: error.code ?? "sem_codigo", status: error.status ?? null });
    return { ok: false, error: error.status === 429 || /rate/i.test(error.code ?? "") ? "limite" : "falha" };
  }
  await audit(c.db, c.actorId, "invite_resend", targetId, {});
  return { ok: true };
}
