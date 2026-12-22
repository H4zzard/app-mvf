import "server-only";
import { createHash } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { getViewer } from "@/lib/auth/viewer";
import { readConfig } from "@/lib/config/env";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { gestaoViewer } from "@/lib/admin/gestao-server";
import { manualEntitlement, type ManualAccountInput } from "@/lib/admin/manual-account";

/**
 * Cria (ou atualiza) UMA conta manual pela Gestão (D201) e, se pedido, envia o convite por link mágico.
 *
 * Exceção consciente à regra “Gestão nunca usa service role” (como os banners, D199): criar conta no Auth e gravar o
 * direito de acesso só é possível com a chave de serviço. Barreiras: modo real + papel admin lido do banco
 * (`students:manage`), validação pura, uma conta por chamada e auditoria em admin_audit_log com o id de quem fez
 * (nunca o e-mail). O convite usa o MESMO envio do login (`signInWithOtp`, sem criar conta nova).
 */
export type ManualAccountResult =
  | { ok: true; created: boolean; reactivated: boolean; invite: "enviado" | "nao_pedido" | "limite" | "falhou" }
  | { ok: false; error: "sem_permissao" | "indisponivel" | "falha" };

export async function createManualAccount(input: ManualAccountInput): Promise<ManualAccountResult> {
  const auth = await gestaoViewer("students:manage");
  if (!auth.ok) return { ok: false, error: auth.error === "indisponivel" ? "indisponivel" : "sem_permissao" };
  const viewer = await getViewer();
  if (viewer.kind !== "member") return { ok: false, error: "sem_permissao" };
  const config = readConfig();
  const admin = createSupabaseAdminClient();
  if (!admin || !config.supabase) return { ok: false, error: "indisponivel" };

  const { email, name, turma } = input;
  const orderId = `manual-${createHash("sha256").update(email).digest("hex").slice(0, 16)}`;

  const found = await admin.rpc("admin_find_user_id_by_email", { p_email: email });
  if (found.error) return fail("buscar", found.error);
  let userId = (found.data as string | null) ?? null;
  const created = !userId;
  if (!userId) {
    const { data, error } = await admin.auth.admin.createUser({ email, email_confirm: true, app_metadata: { provisioned_by: "gestao" } });
    if (error && error.code !== "email_exists") return fail("criar", error);
    userId = data?.user?.id ?? ((await admin.rpc("admin_find_user_id_by_email", { p_email: email })).data as string | null) ?? null;
    if (!userId) return { ok: false, error: "falha" };
  }

  const prev = await admin.from("purchase_entitlements").select("access_state").eq("order_id", orderId).maybeSingle();
  if (prev.error) return fail("ler direito", prev.error);
  const now = new Date().toISOString();
  const profile = await admin.from("profiles").upsert({ user_id: userId, email, display_name: name, updated_at: now }, { onConflict: "user_id" });
  if (profile.error) return fail("perfil", profile.error);
  const ent = await admin.from("purchase_entitlements").upsert(manualEntitlement({ email, turma }, userId, orderId, now), { onConflict: "order_id" });
  if (ent.error) return fail("direito", ent.error);
  const audit = await admin.from("admin_audit_log").insert({
    actor: viewer.userId,
    action: "manual_access_grant",
    target_user_id: userId,
    details: { order_id: orderId, turma, via: "gestao", created, invite: input.invite },
  });
  if (audit.error) return fail("auditoria", audit.error);

  let invite: "enviado" | "nao_pedido" | "limite" | "falhou" = "nao_pedido";
  if (input.invite) {
    // Cliente sem sessão (não mexe no login de quem está na Gestão); mesmo envio do /login.
    const anon = createClient(config.supabase.url, config.supabase.publishableKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { error } = await anon.auth.signInWithOtp({ email, options: { shouldCreateUser: false, emailRedirectTo: `${config.appBaseUrl}/auth/confirm` } });
    if (error) console.warn("[gestao] convite", { code: error.code ?? "sem_codigo", status: error.status ?? null });
    invite = !error ? "enviado" : error.status === 429 || /rate/i.test(error.code ?? "") ? "limite" : "falhou";
  }
  return { ok: true, created, reactivated: prev.data?.access_state === "revoked", invite };
}

function fail(step: string, error: { code?: string; message?: string }): { ok: false; error: "falha" } {
  console.warn("[gestao] conta manual", { step, code: error.code ?? "sem_codigo" });
  return { ok: false, error: "falha" };
}
