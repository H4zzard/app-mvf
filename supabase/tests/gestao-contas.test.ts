/**
 * Gestão → Alunas (D182): lista e detalhe de TODAS as contas autorizadas, contra Postgres com todas as
 * migrations (PGlite). Dados fictícios. Os 10 casos de aceitação: compra Kiwify, acesso manual, admin,
 * expert, suporte, teste sem triagem, teste com triagem entregue, revogada, vários papéis e sem autorização.
 */
import { before, describe, test } from "node:test";
import assert from "node:assert/strict";
import type { PGlite } from "@electric-sql/pglite";
import { asAnon, asUser, createAuthUser, createTestDb, expectError } from "./pg-harness.ts";

let db: PGlite;
const ids: Record<string, string> = {};

type Row = {
  user_id: string;
  email: string;
  display_name: string | null;
  has_access: boolean;
  triage_status: string | null;
  record_revision: number | null;
  access: { kiwify: boolean; manual: boolean; state: string; roles: string[]; test_label: string | null; rollout: boolean };
};

async function entitlement(uid: string, email: string, order: string, source: string, state = "active") {
  await db.query(
    `insert into public.purchase_entitlements (order_id, product_id, customer_email, user_id, kiwify_status, access_state, source, granted_at, revoked_at)
     values ($1, 'produto-ficticio', $2, $3, $4, $5, $6, now(), case when $5 = 'revoked' then now() else null end)`,
    [order, email, uid, source === "manual" ? "manual" : "paid", state, source],
  );
}
const role = (uid: string, r: string) => db.query("insert into public.user_roles (user_id, role, granted_by) values ($1, $2, 'teste')", [uid, r]);

const list = (actor: string, search = "", filter = "todas", limit = 100, offset = 0) =>
  asUser(db, actor, async (tx) => (await tx.query<{ l: Row[] }>("select public.scale_admin_accounts($1, $2, $3, $4) as l", [search, filter, limit, offset])).rows[0].l);
const detail = (actor: string, student: string) =>
  asUser(db, actor, async (tx) => (await tx.query<{ d: { profile: { email: string }; access: Row["access"]; triage: unknown; record: unknown } }>("select public.scale_admin_detail($1, false) as d", [student])).rows[0].d);

before(async () => {
  db = await createTestDb();
  const mk = async (key: string, name?: string) => {
    ids[key] = await createAuthUser(db, `${key}@example.com`);
    if (name) await db.query("update public.profiles set display_name = $2 where user_id = $1", [ids[key], name]);
  };
  await mk("compradora", "Bruna Fictícia");
  await mk("manual", "Marina Fictícia");
  await mk("admin");
  await mk("expert");
  await mk("suporte");
  await mk("teste-vazio");
  await mk("teste-entregue");
  await mk("revogada");
  await mk("multipapel");
  await mk("sem-autorizacao");
  await mk("dupla-origem");

  await entitlement(ids.compradora, "compradora@example.com", "kiwify-001", "webhook");
  await entitlement(ids.manual, "manual@example.com", "manual-001", "manual");
  await role(ids.admin, "admin");
  await role(ids.expert, "expert");
  await role(ids.suporte, "support");
  for (const k of ["teste-vazio", "teste-entregue"]) {
    await entitlement(ids[k], `${k}@example.com`, `manual-${k}`, "manual");
    await db.query("insert into public.scale_test_accounts (user_id, label, granted_by) values ($1, 'expert', 'teste')", [ids[k]]);
  }
  await db.query("insert into public.scale_rollout (user_id, cohort, enabled, granted_by) values ($1, 'homologacao', true, 'teste')", [ids["teste-entregue"]]);
  await db.transaction(async (tx) => {
    await tx.exec("set local role service_role");
    await tx.query("select public.scale_save_draft($1, 0, 'triagem-1', '{\"q7\":\"sim\"}'::jsonb, '{}'::jsonb, '{}'::jsonb, '{}'::jsonb, 'revisao', null, null)", [ids["teste-entregue"]]);
    await tx.query("select public.scale_save_record($1, 0, 'plano', '0a1b2c3d', 'motor-1', 'metodo-1', 'triagem-1', '{\"q7\":\"sim\"}'::jsonb, '{}'::jsonb, '{}'::jsonb)", [ids["teste-entregue"]]);
  });
  await entitlement(ids.revogada, "revogada@example.com", "kiwify-002", "webhook", "revoked");
  await role(ids.multipapel, "support");
  await role(ids.multipapel, "moderator");
  await role(ids.multipapel, "student");
  await entitlement(ids["dupla-origem"], "dupla-origem@example.com", "kiwify-003", "import");
  await entitlement(ids["dupla-origem"], "dupla-origem@example.com", "manual-003", "manual");
  // “sem-autorizacao”: só conta Auth + perfil (ex.: e-mail que tentou entrar sem compra).
});

describe("Gestão: base autorizada", () => {
  test("todas as contas autorizadas aparecem, mesmo sem triagem ou plano; sem duplicar; sem a conta não autorizada", async () => {
    const all = await list(ids.admin);
    const emails = all.map((r) => r.email);
    for (const k of ["compradora", "manual", "admin", "expert", "suporte", "teste-vazio", "teste-entregue", "revogada", "multipapel", "dupla-origem"]) {
      assert.ok(emails.includes(`${k}@example.com`), `${k} deveria aparecer`);
    }
    assert.ok(!emails.includes("sem-autorizacao@example.com"), "conta sem autorização não aparece");
    assert.equal(new Set(all.map((r) => r.user_id)).size, all.length, "uma linha por conta");
  });

  test("origem, papel, situação, teste e triagem identificados separadamente", async () => {
    const by = Object.fromEntries((await list(ids.admin)).map((r) => [r.email.split("@")[0], r]));
    assert.deepEqual([by.compradora.access.kiwify, by.compradora.access.manual, by.compradora.access.state], [true, false, "ativo"]);
    assert.deepEqual([by.manual.access.kiwify, by.manual.access.manual, by.manual.access.state], [false, true, "ativo"]);
    assert.deepEqual(by.admin.access.roles, ["admin"]);
    assert.equal(by.admin.access.state, "ativo", "equipe tem acesso pelo papel");
    assert.deepEqual(by.expert.access.roles, ["expert"]);
    assert.deepEqual(by.suporte.access.roles, ["support"]);
    assert.equal(by["teste-vazio"].access.test_label, "expert");
    assert.equal(by["teste-vazio"].triage_status, null);
    assert.equal(by["teste-entregue"].triage_status, "completed");
    assert.equal(typeof by["teste-entregue"].record_revision, "number");
    assert.equal(by["teste-entregue"].access.rollout, true);
    assert.deepEqual([by.revogada.access.state, by.revogada.has_access], ["revogado", false]);
    assert.deepEqual(by.multipapel.access.roles, ["moderator", "support"], "papel 'student' não é papel de equipe");
    assert.deepEqual([by["dupla-origem"].access.kiwify, by["dupla-origem"].access.manual], [true, true]);
    for (const r of Object.values(by)) assert.ok(!("answers" in r) && !("team" in r) && !("progress" in r), "lista sem respostas");
  });

  test("filtros: compradoras (só Kiwify), manual, equipe, teste e inativas", async () => {
    const keys = async (f: string) => (await list(ids.admin, "", f)).map((r) => r.email.split("@")[0]).sort();
    assert.deepEqual(await keys("compradoras"), ["compradora", "dupla-origem", "revogada"]);
    assert.ok(!(await keys("compradoras")).includes("manual"), "acesso manual não conta como venda");
    assert.deepEqual(await keys("manual"), ["dupla-origem", "manual", "teste-entregue", "teste-vazio"]);
    assert.deepEqual(await keys("equipe"), ["admin", "expert", "multipapel", "suporte"]);
    assert.deepEqual(await keys("teste"), ["teste-entregue", "teste-vazio"]);
    assert.deepEqual(await keys("inativas"), ["revogada"]);
    assert.match(await expectError(list(ids.admin, "", "todo-mundo")), /invalid_payload/);
  });

  test("busca por nome, e-mail completo e parte do e-mail, em toda a base (não só na página)", async () => {
    assert.deepEqual((await list(ids.admin, "Marina")).map((r) => r.email), ["manual@example.com"]);
    assert.deepEqual((await list(ids.admin, "teste-vazio@example.com")).map((r) => r.email), ["teste-vazio@example.com"]);
    assert.deepEqual((await list(ids.admin, "  TESTE-ENTR ")).map((r) => r.email), ["teste-entregue@example.com"]);
    // Página de 1 item: a busca ainda acha a conta, porque filtra antes de paginar.
    assert.deepEqual((await list(ids.admin, "revogada", "todas", 1, 0)).map((r) => r.email), ["revogada@example.com"]);
    assert.equal((await list(ids.admin, "%")).length, 0, "% literal não vira curinga");
    assert.equal((await list(ids.admin, "sem-autorizacao")).length, 0, "busca não expõe conta fora da base");
  });

  test("paginação estável e sem repetição", async () => {
    const pages = [...(await list(ids.admin, "", "todas", 4, 0)), ...(await list(ids.admin, "", "todas", 4, 4)), ...(await list(ids.admin, "", "todas", 4, 8))];
    const all = await list(ids.admin);
    assert.deepEqual(pages.map((r) => r.user_id), all.map((r) => r.user_id));
  });

  test("assinatura antiga (scale_admin_list) devolve a mesma base, com os campos antigos", async () => {
    const old = await asUser(db, ids.suporte, async (tx) => (await tx.query<{ l: Row[] }>("select public.scale_admin_list('', 100, 0) as l")).rows[0].l);
    assert.deepEqual(old.map((r) => r.user_id), (await list(ids.admin)).map((r) => r.user_id));
    for (const k of ["user_id", "display_name", "email", "has_access", "triage_status", "record_revision", "methodology_version", "updated_at", "rollout"]) {
      assert.ok(k in old[0], k);
    }
  });
});

describe("Gestão: detalhe e permissões", () => {
  test("detalhe abre conta sem triagem e sem plano, com o resumo de acesso", async () => {
    const d = await detail(ids.suporte, ids["teste-vazio"]);
    assert.equal(d.profile.email, "teste-vazio@example.com");
    assert.equal(d.triage, null);
    assert.equal(d.record, null);
    assert.equal(d.access.test_label, "expert");
    const e = await detail(ids.admin, ids.expert);
    assert.deepEqual(e.access.roles, ["expert"]);
  });

  test("conta autorizada sem perfil também abre (e-mail vem da conta)", async () => {
    const id = "11111111-2222-4333-8444-555555555555";
    await db.query("insert into auth.users (id, email) values ($1, 'semperfil@example.com')", [id]);
    await role(id, "moderator");
    assert.ok((await list(ids.admin, "semperfil")).length === 1);
    assert.equal((await detail(ids.admin, id)).profile.email, "semperfil@example.com");
  });

  test("aluna, moderação, conta sem autorização e anônimo não listam nem abrem", async () => {
    for (const actor of [ids.compradora, ids["sem-autorizacao"], ids.multipapel]) {
      // multipapel = suporte + moderação: suporte PODE listar; os demais não.
      if (actor === ids.multipapel) continue;
      assert.match(await expectError(list(actor)), /forbidden/);
      assert.match(await expectError(detail(actor, ids.manual)), /forbidden/);
    }
    const mod = await createAuthUser(db, "so-moderacao@example.com");
    await role(mod, "moderator");
    assert.match(await expectError(list(mod)), /forbidden/);
    assert.match(await expectError(asAnon(db, (tx) => tx.query("select public.scale_admin_accounts('', 'todas', 20, 0)"))), /permission denied/);
  });

  test("dados da equipe (3–6) continuam só para admin; reinício continua só para admin e só conta de teste", async () => {
    assert.match(await expectError(asUser(db, ids.suporte, (tx) => tx.query("select public.scale_admin_detail($1, true)", [ids["teste-entregue"]]))), /forbidden/);
    assert.match(await expectError(asUser(db, ids.suporte, (tx) => tx.query("select public.scale_admin_reset_triage($1, 1, 1, 'motivo')", [ids["teste-entregue"]]))), /forbidden/);
    assert.match(await expectError(asUser(db, ids.expert, (tx) => tx.query("select public.scale_admin_reset_triage($1, 1, 1, 'motivo')", [ids["teste-entregue"]]))), /forbidden/);
    assert.match(await expectError(asUser(db, ids.admin, (tx) => tx.query("select public.scale_admin_reset_triage($1, 0, 0, 'motivo')", [ids.compradora]))), /not_test_account/);
    const p = await asUser(db, ids.admin, async (tx) => (await tx.query<{ r: { is_test_account: boolean; has_record: boolean } }>("select public.scale_admin_reset_preview($1) as r", [ids["teste-entregue"]])).rows[0].r);
    assert.deepEqual([p.is_test_account, p.has_record], [true, true]);
  });

  test("listar e abrir continuam auditados (com o filtro, sem o termo buscado)", async () => {
    const n = async (a: string) => Number((await db.query<{ n: number }>("select count(*)::int n from public.admin_audit_log where action = $1", [a])).rows[0].n);
    const [l0, d0] = [await n("scale.list"), await n("scale.detail")];
    await list(ids.admin, "marina", "manual");
    await detail(ids.admin, ids.manual);
    assert.equal(await n("scale.list"), l0 + 1);
    assert.equal(await n("scale.detail"), d0 + 1);
    const last = (await db.query<{ details: Record<string, unknown> }>("select details from public.admin_audit_log where action = 'scale.list' order by id desc limit 1")).rows[0].details;
    assert.deepEqual(last, { search: true, offset: 0, filter: "manual" });
  });

  test("nenhuma linha nova em compras: a correção não cria matrícula", async () => {
    const before = Number((await db.query<{ n: number }>("select count(*)::int n from public.purchase_entitlements")).rows[0].n);
    await list(ids.admin);
    await detail(ids.admin, ids.expert);
    assert.equal(Number((await db.query<{ n: number }>("select count(*)::int n from public.purchase_entitlements")).rows[0].n), before);
  });
});
