/**
 * Auditoria de segurança do banco (Etapa 06, Marco 06.3) — todas as migrations, Postgres real (PGlite).
 * Funções SECURITY DEFINER, privilégios de anon/authenticated, RLS e políticas.
 */
import { before, test } from "node:test";
import assert from "node:assert/strict";
import type { PGlite } from "@electric-sql/pglite";
import { createTestDb } from "./pg-harness.ts";

let db: PGlite;
before(async () => {
  db = await createTestDb();
});

/** Únicas funções de privilégio elevado que a aluna (authenticated) pode chamar. Mudou? Revise e atualize. */
const AUTHENTICATED_DEFINERS = new Set([
  "private.has_active_access",
  "private.is_support_staff",
  "public.apply_onboarding",
  "public.my_access",
  "public.save_onboarding_draft",
  "public.set_task_status",
  "public.support_admin_export",
  "public.support_admin_get",
  "public.support_admin_list",
  "public.support_append_student_message",
  "public.support_begin_close",
  "public.support_request_handoff",
  "public.support_start_conversation",
  // Etapa 06: gestão SCALE (papel conferido no banco, leitura auditada).
  "private.has_staff_role",
  "public.scale_admin_detail",
  "public.scale_admin_list",
  // D182: lista de contas autorizadas com filtro (mesmos papéis e auditoria da lista).
  "public.scale_admin_accounts",
  // D178: reinício de CONTA DE TESTE (só admin, conferido no banco; auditado).
  "public.scale_admin_reset_preview",
  "public.scale_admin_reset_triage",
  // D183: progresso das aulas oficiais (identidade da sessão + acesso ativo, conferidos no banco).
  "private.lesson_actor",
  "public.my_lesson_state",
  "public.lesson_progress_save",
  "public.lesson_set_completed",
  "public.lesson_favorite_set",
  // D189: Gestão lê a jornada da Dani (mesmos papéis, identidade e auditoria de scale_admin_detail; só leitura).
  "public.dani_admin_detail",
  // D190: reinício da jornada da Dani pela Gestão (papel admin conferido via auth.uid(), uma conta, arquivo e auditoria).
  "public.dani_admin_reset_preview",
  "public.dani_admin_reset",
  // D196: “Reiniciar quiz” de qualquer conta usa as mesmas funções; modo de teste da jornada por conta (só admin via
  // auth.uid(), motivo obrigatório, auditado). A leitura do app (`dani_test_access_enabled`) é só service_role.
  "public.dani_admin_test_access_set",
  // D192: Gestão real de conteúdo (papel conferido no banco via auth.uid(); escritas auditadas) e leitura do
  // PUBLICADO pelas alunas (acesso ativo conferido no banco).
  "public.gestao_content_list",
  // Comunidade e turmas (D201): identidade por auth.uid(); acesso, turma e papel conferidos no banco.
  "public.community_me",
  "public.community_feed",
  "public.community_post",
  "public.community_hide",
  "public.community_set_name",
  "public.gestao_turmas",
  "public.live_rsvp_list",
  "public.live_rsvp_set",
  // D206: notificações push (cada conta só mexe nos próprios aparelhos; disparo e visão geral só admin, auditado).
  "public.push_me",
  "public.push_prompt_mark",
  "public.push_subscribe",
  "public.push_unsubscribe",
  "public.push_admin_overview",
  "public.push_admin_campaign_start",
  "public.push_admin_campaign_finish",
  "public.gestao_content_history",
  "public.gestao_content_queue",
  "public.gestao_content_save_draft",
  "public.gestao_content_discard_draft",
  "public.gestao_content_publish",
  "public.gestao_content_unpublish",
  "public.gestao_content_restore",
  "public.gestao_content_publish_error",
  "public.gestao_content_seed",
  "public.content_published",
  "public.gestao_overview",
  "public.gestao_audit_list",
  // D193: resumo AGREGADO do consumo do Estúdio IA para a equipe (papel conferido via auth.uid(); sem aluna identificada).
  "public.studio_ai_admin_summary",
]);

interface Fn {
  name: string;
  definer: boolean;
  cfg: string[] | null;
  anon: boolean;
  auth: boolean;
  src: string;
  args: string;
}

async function functions(): Promise<Fn[]> {
  const r = await db.query<Fn>(`
    select n.nspname || '.' || p.proname as name, p.prosecdef as definer, p.proconfig as cfg,
      has_function_privilege('anon', p.oid, 'execute') as anon,
      has_function_privilege('authenticated', p.oid, 'execute') as auth,
      p.prosrc as src, pg_get_function_identity_arguments(p.oid) as args
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'private')`);
  return r.rows;
}

test("nenhuma função é executável por anon", async () => {
  for (const f of await functions()) assert.equal(f.anon, false, f.name);
});

test("toda SECURITY DEFINER tem search_path fixo e vazio", async () => {
  for (const f of await functions()) {
    if (!f.definer) continue;
    assert.ok((f.cfg ?? []).some((c) => /^search_path=(""|)$/.test(c)), `${f.name}: ${f.cfg}`);
  }
});

test("SECURITY DEFINER chamável pela aluna: só a lista revisada, e a identidade vem de auth.uid()", async () => {
  for (const f of await functions()) {
    if (!f.definer || !f.auth) continue;
    assert.ok(AUTHENTICATED_DEFINERS.has(f.name), `${f.name} chamável por authenticated sem revisão`);
    if (f.name.startsWith("private.")) continue; // auxiliares de RLS recebem o uid da política
    assert.match(f.src, /auth\.uid\(\)|private\.is_support_staff|my_access/, `${f.name} não deriva a identidade da sessão`);
    assert.ok(!/\bp_user\b/.test(f.args), `${f.name} aceita usuária como parâmetro`);
  }
});

test("funções da API (public) que recebem a usuária por parâmetro (p_user) nunca são chamáveis pela aluna", async () => {
  // `private.*` são auxiliares das políticas de RLS: o schema `private` NÃO pode ser exposto na API do
  // Supabase (Settings › API › Exposed schemas) — item do checklist em docs/SCALE_HOMOLOGACAO.md.
  for (const f of await functions()) {
    if (f.name.startsWith("public.") && /\bp_user\b/.test(f.args)) assert.equal(f.auth, false, f.name);
  }
});

test("RLS ligada em todas as tabelas de public", async () => {
  const r = await db.query<{ relname: string; relrowsecurity: boolean }>(
    "select c.relname, c.relrowsecurity from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r'",
  );
  assert.ok(r.rows.length > 10);
  for (const t of r.rows) assert.equal(t.relrowsecurity, true, t.relname);
});

test("nenhuma política para anon e nenhuma política sem condição (using true)", async () => {
  const r = await db.query<{ tablename: string; policyname: string; roles: string[] | string; qual: string | null; with_check: string | null }>(
    "select tablename, policyname, roles, qual, with_check from pg_policies where schemaname = 'public'",
  );
  for (const p of r.rows) {
    const roles = Array.isArray(p.roles) ? p.roles : String(p.roles).replace(/[{}]/g, "").split(",");
    assert.ok(!roles.includes("anon") && !roles.includes("public"), `${p.tablename}.${p.policyname}: ${roles}`);
    for (const cond of [p.qual, p.with_check]) {
      if (cond !== null) assert.notEqual(cond.trim().toLowerCase(), "true", `${p.tablename}.${p.policyname} permissiva`);
    }
  }
});

test("a aluna não altera papéis nem matrículas (nem as próprias)", async () => {
  const r = await db.query<{ t: string; ins: boolean; upd: boolean; del: boolean }>(`
    select t, has_table_privilege('authenticated', 'public.' || t, 'insert') ins,
      has_table_privilege('authenticated', 'public.' || t, 'update') upd,
      has_table_privilege('authenticated', 'public.' || t, 'delete') del
    from unnest(array['user_roles','purchase_entitlements','webhook_events','import_runs','admin_audit_log','scale_rollout']) t`);
  for (const x of r.rows) assert.deepEqual([x.ins, x.upd, x.del], [false, false, false], x.t);
});
