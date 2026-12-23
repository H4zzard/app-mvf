/**
 * Notificações push (D206), contra Postgres com todas as migrations (PGlite). Dados fictícios.
 * Cada conta só mexe nos próprios aparelhos; convite registrado uma vez; só admin dispara e vê os endereços;
 * públicos por turma; aparelhos mortos removidos no fim do disparo; auditoria.
 */
import { before, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { PGlite } from "@electric-sql/pglite";
import { asAnon, asUser, createAuthUser, createTestDb, expectError } from "./pg-harness.ts";
import { TURMAS } from "../../src/config/turmas.ts";

let db: PGlite;
const ids: Record<string, string> = {};
const MVF = TURMAS.find((t) => t.id === "mvf")!.productIds[0];
const SCALE = TURMAS.find((t) => t.id === "scale")!.productIds[0];
const KEY = "BElongP256dhPublicKeyFicticia_0123456789-abcdefghijklmnop";
const AUTH = "authSecretFict01";
const ep = (k: string) => `https://push.example.com/send/${k}-${"x".repeat(12)}`;

async function buy(uid: string, product: string, state = "active") {
  await db.query(
    `insert into public.purchase_entitlements (order_id, product_id, customer_email, user_id, kiwify_status, access_state, source, granted_at)
     values ($1, $2, 'ficticia@example.com', $3, 'paid', $4, 'import', now())`,
    [randomUUID(), product, uid, state],
  );
}
const call = <T = Record<string, unknown>>(u: string, sql: string, args: unknown[] = []) =>
  asUser(db, u, async (tx) => (await tx.query<{ r: T }>(`select ${sql} as r`, args)).rows[0].r);
const subscribe = (u: string, endpoint: string, platform = "android") => call(u, "public.push_subscribe($1, $2, $3, $4)", [endpoint, KEY, AUTH, platform]);
type Start = { id: number; targets: { endpoint: string; p256dh: string; auth: string }[] };
const start = (u: string, audience: string, url: string | null = null) => call<Start>(u, "public.push_admin_campaign_start($1, $2, $3, $4)", ["Live hoje", "Às 20h na Tribo", url, audience]);

before(async () => {
  db = await createTestDb();
  for (const k of ["mvf", "scale", "manual", "revogada", "admin", "expert", "outraadmin"]) ids[k] = await createAuthUser(db, `${k}@example.com`);
  await buy(ids.mvf, MVF);
  await buy(ids.scale, SCALE);
  await buy(ids.manual, "manual");
  await buy(ids.revogada, SCALE, "revoked");
  for (const [k, r] of [["admin", "admin"], ["expert", "expert"], ["outraadmin", "admin"]])
    await db.query("insert into public.user_roles (user_id, role, granted_by) values ($1, $2, 'teste')", [ids[k], r]);
});

test("convite aparece uma vez por conta; a primeira resposta fica", async () => {
  assert.equal((await call<{ prompted: boolean }>(ids.mvf, "public.push_me()")).prompted, false);
  await call(ids.mvf, "public.push_prompt_mark($1)", ["fechou"]);
  await call(ids.mvf, "public.push_prompt_mark($1)", ["aceitou"]);
  assert.equal((await call<{ prompted: boolean }>(ids.mvf, "public.push_me()")).prompted, true);
  const r = await db.query<{ outcome: string }>("select outcome from public.push_prompts where user_id = $1", [ids.mvf]);
  assert.equal(r.rows[0].outcome, "fechou");
  assert.match(await expectError(call(ids.mvf, "public.push_prompt_mark($1)", ["talvez"])), /invalid_payload/);
  assert.match(await expectError(call(ids.revogada, "public.push_me()")), /forbidden/);
  assert.match(await expectError(asAnon(db, (tx) => tx.query("select public.push_me()"))), /permission denied/);
});

test("aparelhos: só os próprios; mesmo aparelho troca de conta; validação; sem acesso não inscreve", async () => {
  await subscribe(ids.mvf, ep("mvf"));
  await subscribe(ids.scale, ep("scale"), "iphone");
  await subscribe(ids.manual, ep("manual"), "computador");
  await subscribe(ids.expert, ep("expert"));
  await subscribe(ids.admin, ep("admin"));
  assert.equal((await call<{ devices: number }>(ids.mvf, "public.push_me()")).devices, 1);
  // Outra conta não apaga o aparelho de ninguém.
  await call(ids.scale, "public.push_unsubscribe($1)", [ep("mvf")]);
  assert.equal((await db.query("select 1 from public.push_subscriptions where endpoint = $1", [ep("mvf")])).rows.length, 1);
  // O mesmo aparelho, agora em outra conta, passa para ela.
  await subscribe(ids.scale, ep("troca"));
  await subscribe(ids.mvf, ep("troca"));
  const owner = await db.query<{ user_id: string }>("select user_id from public.push_subscriptions where endpoint = $1", [ep("troca")]);
  assert.equal(owner.rows[0].user_id, ids.mvf);
  await call(ids.mvf, "public.push_unsubscribe($1)", [ep("troca")]);
  assert.match(await expectError(call(ids.mvf, "public.push_subscribe($1, $2, $3, $4)", ["http://inseguro.example.com/abcdefghijk", KEY, AUTH, "android"])), /invalid_payload/);
  assert.match(await expectError(call(ids.mvf, "public.push_subscribe($1, $2, $3, $4)", [ep("y"), "chave com espaço inválida!!!!", AUTH, "android"])), /invalid_payload/);
  assert.match(await expectError(subscribe(ids.revogada, ep("revogada"))), /forbidden/);
  // Aluna nunca lê a tabela direto.
  assert.match(await expectError(asUser(db, ids.mvf, (tx) => tx.query("select * from public.push_subscriptions"))), /permission denied/);
});

test("até 10 aparelhos por conta: o mais antigo sai", async () => {
  const u = await createAuthUser(db, "muitos@example.com");
  await buy(u, MVF);
  for (let i = 0; i < 12; i++) await subscribe(u, ep(`muitos-${i}`));
  const r = await db.query<{ endpoint: string }>("select endpoint from public.push_subscriptions where user_id = $1", [u]);
  assert.equal(r.rows.length, 10);
  await db.query("delete from public.push_subscriptions where user_id = $1", [u]);
});

test("só admin dispara: públicos por turma, equipe recebe todos, teste só os próprios aparelhos", async () => {
  for (const u of ["mvf", "scale", "expert"]) assert.match(await expectError(start(ids[u], "todas")), /forbidden/, u);
  assert.match(await expectError(call(ids.expert, "public.push_admin_overview()")), /forbidden/);
  const targets = async (a: string) => (await start(ids.admin, a)).targets.map((t) => t.endpoint).sort();
  assert.deepEqual(await targets("todas"), [ep("admin"), ep("expert"), ep("manual"), ep("mvf"), ep("scale")].sort());
  assert.deepEqual(await targets("mvf"), [ep("admin"), ep("expert"), ep("manual"), ep("mvf")].sort(), "MVF + sem turma + equipe, sem SCALE");
  assert.deepEqual(await targets("scale"), [ep("admin"), ep("expert"), ep("scale")].sort());
  assert.deepEqual(await targets("equipe"), [ep("admin"), ep("expert")].sort());
  assert.deepEqual(await targets("teste"), [ep("admin")]);
  const ov = await call<{ devices: Record<string, number>; campaigns: unknown[] }>(ids.admin, "public.push_admin_overview()");
  assert.deepEqual(ov.devices, { todas: 5, mvf: 4, scale: 3, equipe: 2, teste: 1 });
  assert.equal(ov.campaigns.length, 5);
  assert.doesNotMatch(JSON.stringify(ov), /push\.example\.com|@example\.com/, "visão geral sem endereço nem e-mail");
  const audit = await db.query<{ n: number }>("select count(*)::int as n from public.admin_audit_log where action = 'push.send' and actor = $1", [ids.admin]);
  assert.equal(audit.rows[0].n, 5);
});

test("destino validado; fim do disparo remove aparelhos mortos; só quem abriu fecha, uma vez", async () => {
  for (const bad of ["//evil.example.com", "javascript:alert(1)", "http://x.example.com", "/\\evil"])
    assert.match(await expectError(start(ids.admin, "teste", bad)), /invalid_payload/, bad);
  await start(ids.admin, "teste", "https://usenumi.com.br/aluna");
  const c = await start(ids.admin, "todas", "/comunidade?canal=lives");
  assert.match(await expectError(call(ids.outraadmin, "public.push_admin_campaign_finish($1, $2, $3, $4)", [c.id, 4, 1, [ep("manual")]])), /not_found/);
  const fin = await call<{ removed: number }>(ids.admin, "public.push_admin_campaign_finish($1, $2, $3, $4)", [c.id, 4, 1, [ep("manual")]]);
  assert.equal(fin.removed, 1);
  assert.equal((await db.query("select 1 from public.push_subscriptions where endpoint = $1", [ep("manual")])).rows.length, 0);
  assert.match(await expectError(call(ids.admin, "public.push_admin_campaign_finish($1, $2, $3, $4)", [c.id, 4, 1, []])), /not_found/, "não fecha duas vezes");
  const row = await db.query<{ sent: number; failed: number; removed: number }>("select sent, failed, removed from public.push_campaigns where id = $1", [c.id]);
  assert.deepEqual(row.rows[0], { sent: 4, failed: 1, removed: 1 });
});

test("limite de 10 disparos por minuto por conta", async () => {
  await db.query("delete from public.push_campaigns where created_by = $1", [ids.outraadmin]);
  for (let i = 0; i < 10; i++) await start(ids.outraadmin, "teste");
  assert.match(await expectError(start(ids.outraadmin, "teste")), /rate_limited/);
});
