/**
 * Comunidade real e turmas (D201), contra Postgres com todas as migrations (PGlite). Dados fictícios.
 * Turma pelo produto da compra ativa; avisos separados por turma; só a equipe publica aviso; tag SCALE; ocultar
 * (autora ou moderação, auditado); idempotência e limite por minuto; nada de e-mail na resposta.
 */
import { before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { PGlite } from "@electric-sql/pglite";
import { asAnon, asUser, createAuthUser, createTestDb, expectError } from "./pg-harness.ts";
import { TURMAS } from "../../src/config/turmas.ts";

let db: PGlite;
const ids: Record<string, string> = {};
const MVF = TURMAS.find((t) => t.id === "mvf")!.productIds[0];
const SCALE = TURMAS.find((t) => t.id === "scale")!.productIds[0];

async function buy(uid: string, product: string, state = "active") {
  await db.query(
    `insert into public.purchase_entitlements (order_id, product_id, customer_email, user_id, kiwify_status, access_state, source, granted_at)
     values ($1, $2, 'ficticia@example.com', $3, 'paid', $4, 'import', now())`,
    [randomUUID(), product, uid, state],
  );
}

type Msg = { id: number; channel: string; body: string; author_name: string; tag: string | null; mine: boolean; can_hide: boolean };
const me = (u: string) => asUser(db, u, async (tx) => (await tx.query<{ r: Record<string, unknown> }>("select public.community_me() as r")).rows[0].r);
const feed = (u: string, ch: string) => asUser(db, u, async (tx) => (await tx.query<{ r: Msg[] }>("select public.community_feed($1, null, 50) as r", [ch])).rows[0].r);
const post = (u: string, ch: string, body: string, req = randomUUID()) =>
  asUser(db, u, async (tx) => (await tx.query<{ r: { id: number; duplicate: boolean } }>("select public.community_post($1, $2, $3) as r", [ch, body, req])).rows[0].r);
const hide = (u: string, id: number) => asUser(db, u, async (tx) => (await tx.query("select public.community_hide($1) as r", [id])).rows[0]);

before(async () => {
  db = await createTestDb();
  for (const k of ["mvf", "scale", "ambas", "manual", "revogada", "semacesso", "admin", "expert", "moderador", "suporte"]) ids[k] = await createAuthUser(db, `${k}@example.com`);
  await buy(ids.mvf, MVF);
  await buy(ids.scale, SCALE);
  await buy(ids.ambas, MVF);
  await buy(ids.ambas, SCALE);
  await buy(ids.manual, "manual");
  await buy(ids.revogada, SCALE, "revoked");
  for (const [k, r] of [["admin", "admin"], ["expert", "expert"], ["moderador", "moderator"], ["suporte", "support"]])
    await db.query("insert into public.user_roles (user_id, role, granted_by) values ($1, $2, 'teste')", [ids[k], r]);
  await db.query("update public.profiles set display_name = 'Ana Exemplo' where user_id = $1", [ids.scale]);
});

describe("turmas e canais", () => {
  test("turma pelo produto ativo: SCALE vence; manual antigo e revogada = sem turma", async () => {
    assert.equal((await me(ids.mvf)).turma, "mvf");
    assert.equal((await me(ids.scale)).turma, "scale");
    assert.equal((await me(ids.ambas)).turma, "scale");
    assert.equal((await me(ids.manual)).turma, null);
    assert.match(await expectError(me(ids.revogada)), /forbidden/);
    assert.match(await expectError(me(ids.semacesso)), /forbidden/);
    assert.match(await expectError(asAnon(db, (tx) => tx.query("select public.community_me()"))), /permission denied/);
  });

  test("avisos: cada turma vê só o seu; equipe vê os dois; geral para todas com acesso", async () => {
    for (const u of ["mvf", "scale", "manual", "admin", "suporte"]) await feed(ids[u], "geral");
    await feed(ids.mvf, "avisos-mvf");
    assert.match(await expectError(feed(ids.mvf, "avisos-scale")), /forbidden/);
    await feed(ids.scale, "avisos-scale");
    assert.match(await expectError(feed(ids.scale, "avisos-mvf")), /forbidden/);
    assert.match(await expectError(feed(ids.ambas, "avisos-mvf")), /forbidden/);
    assert.match(await expectError(feed(ids.manual, "avisos-mvf")), /forbidden/);
    for (const ch of ["avisos-mvf", "avisos-scale"]) for (const u of ["admin", "expert", "moderador", "suporte"]) await feed(ids[u], ch);
    assert.match(await expectError(feed(ids.semacesso, "geral")), /forbidden/);
    assert.match(await expectError(feed(ids.mvf, "outro")), /forbidden/);
  });

  test("só admin e especialista publicam avisos; aluna e suporte não", async () => {
    assert.match(await expectError(post(ids.mvf, "avisos-mvf", "oi")), /forbidden/);
    assert.match(await expectError(post(ids.suporte, "avisos-mvf", "oi")), /forbidden/);
    assert.match(await expectError(post(ids.moderador, "avisos-scale", "oi")), /forbidden/);
    await post(ids.admin, "avisos-mvf", "Aviso para a turma MVF");
    await post(ids.expert, "avisos-scale", "Aviso para a turma SCALE");
    assert.equal((await feed(ids.mvf, "avisos-mvf"))[0].body, "Aviso para a turma MVF");
    assert.equal((await feed(ids.scale, "avisos-scale"))[0].tag, "equipe");
  });
});

describe("chat geral", () => {
  test("tag SCALE ao lado do nome; equipe = equipe; sem nome = “Aluna MVF”; nenhum e-mail ou id na resposta", async () => {
    await post(ids.scale, "geral", "Oi, sou da SCALE");
    await post(ids.mvf, "geral", "Oi, sou da MVF");
    await post(ids.admin, "geral", "Bem-vindas!");
    const rows = await feed(ids.mvf, "geral");
    const by = (b: string) => rows.find((r) => r.body === b)!;
    assert.equal(by("Oi, sou da SCALE").tag, "scale");
    assert.equal(by("Oi, sou da SCALE").author_name, "Ana Exemplo");
    assert.equal(by("Oi, sou da MVF").tag, null);
    assert.equal(by("Oi, sou da MVF").author_name, "Aluna MVF");
    assert.equal(by("Oi, sou da MVF").mine, true);
    assert.equal(by("Bem-vindas!").tag, "equipe");
    const json = JSON.stringify(rows);
    assert.doesNotMatch(json, /@example\.com/);
    for (const id of Object.values(ids)) assert.ok(!json.includes(id));
  });

  test("idempotente por request_id; mensagem vazia ou longa recusada; 8 por minuto", async () => {
    const req = randomUUID();
    const a = await post(ids.manual, "geral", "uma vez", req);
    const b = await post(ids.manual, "geral", "uma vez", req);
    assert.equal(a.id, b.id);
    assert.equal(b.duplicate, true);
    assert.match(await expectError(post(ids.manual, "geral", "   ")), /invalid_payload/);
    assert.match(await expectError(post(ids.manual, "geral", "x".repeat(1001))), /invalid_payload/);
    for (let i = 0; i < 7; i++) await post(ids.manual, "geral", `msg ${i}`);
    assert.match(await expectError(post(ids.manual, "geral", "demais")), /rate_limited/);
  });

  test("ocultar: a autora oculta a sua; outra aluna não; moderação oculta e fica na auditoria; nunca apaga", async () => {
    const own = await post(ids.ambas, "geral", "vou apagar");
    const other = await post(ids.ambas, "geral", "a moderação oculta");
    assert.match(await expectError(hide(ids.mvf, own.id)), /forbidden/);
    assert.match(await expectError(hide(ids.expert, own.id)), /forbidden/);
    await hide(ids.ambas, own.id);
    await hide(ids.moderador, other.id);
    assert.match(await expectError(hide(ids.moderador, other.id)), /not_found/);
    const bodies = (await feed(ids.mvf, "geral")).map((r) => r.body);
    assert.ok(!bodies.includes("vou apagar") && !bodies.includes("a moderação oculta"));
    const kept = await db.query<{ n: number }>("select count(*)::int as n from public.community_messages where id = any($1) and hidden_at is not null", [[own.id, other.id]]);
    assert.equal(kept.rows[0].n, 2);
    const audit = await db.query<{ n: number }>("select count(*)::int as n from public.admin_audit_log where action = 'community.hide'");
    assert.equal(audit.rows[0].n, 1);
  });

  test("nome escolhido pela aluna (2 a 40, sem e-mail/link); tabelas fechadas para leitura direta", async () => {
    await asUser(db, ids.mvf, (tx) => tx.query("select public.community_set_name('  Bia   Exemplo ')"));
    assert.equal((await me(ids.mvf)).name, "Bia Exemplo");
    for (const bad of ["a", "x".repeat(41), "bia@ex.com", "https://x.com", "<b>"])
      assert.match(await expectError(asUser(db, ids.mvf, (tx) => tx.query("select public.community_set_name($1)", [bad]))), /invalid_payload/, bad);
    assert.match(await expectError(asUser(db, ids.mvf, (tx) => tx.query("select * from public.community_messages"))), /permission denied/);
    assert.match(await expectError(asUser(db, ids.mvf, (tx) => tx.query("select * from public.turma_products"))), /permission denied/);
  });

  test("gestão: turma das contas só para a equipe de leitura", async () => {
    const r = await asUser(db, ids.suporte, async (tx) => (await tx.query<{ r: Record<string, string> }>("select public.gestao_turmas($1) as r", [[ids.mvf, ids.scale, ids.manual]])).rows[0].r);
    assert.deepEqual(r, { [ids.mvf]: "mvf", [ids.scale]: "scale" });
    assert.match(await expectError(asUser(db, ids.mvf, (tx) => tx.query("select public.gestao_turmas($1)", [[ids.mvf]]))), /forbidden/);
  });
});
