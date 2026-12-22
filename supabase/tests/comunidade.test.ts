/**
 * Tribo e turmas (D201 + D203), contra Postgres com todas as migrations (PGlite). Dados fictícios.
 * Turma pelo produto da compra ativa; MVF lê só avisos MVF, SCALE lê os dois; só a equipe publica; chat geral fechado
 * para alunas; ocultar (autora ou moderação, auditado); idempotência e limite; votação de presença só da turma SCALE.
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

describe("turmas e canais (D203)", () => {
  test("turma pelo produto ativo: SCALE vence; manual antigo e revogada = sem turma", async () => {
    assert.equal((await me(ids.mvf)).turma, "mvf");
    assert.equal((await me(ids.scale)).turma, "scale");
    assert.equal((await me(ids.ambas)).turma, "scale");
    assert.equal((await me(ids.manual)).turma, null);
    assert.match(await expectError(me(ids.revogada)), /forbidden/);
    assert.match(await expectError(me(ids.semacesso)), /forbidden/);
    assert.match(await expectError(asAnon(db, (tx) => tx.query("select public.community_me()"))), /permission denied/);
  });

  test("MVF lê só os avisos MVF; SCALE lê os dois; equipe lê tudo; chat geral fechado para alunas", async () => {
    await feed(ids.mvf, "avisos-mvf");
    assert.match(await expectError(feed(ids.mvf, "avisos-scale")), /forbidden/);
    await feed(ids.scale, "avisos-scale");
    await feed(ids.scale, "avisos-mvf");
    await feed(ids.ambas, "avisos-mvf");
    assert.match(await expectError(feed(ids.manual, "avisos-mvf")), /forbidden/);
    assert.match(await expectError(feed(ids.manual, "avisos-scale")), /forbidden/);
    for (const ch of ["avisos-mvf", "avisos-scale", "geral"]) for (const u of ["admin", "expert", "moderador", "suporte"]) await feed(ids[u], ch);
    for (const u of ["mvf", "scale", "manual"]) assert.match(await expectError(feed(ids[u], "geral")), /forbidden/, u);
    assert.match(await expectError(feed(ids.semacesso, "avisos-mvf")), /forbidden/);
    assert.match(await expectError(feed(ids.mvf, "outro")), /forbidden/);
  });

  test("só quem tem a tag da equipe publica avisos; aluna nunca escreve (nem no chat geral)", async () => {
    for (const u of ["mvf", "scale", "manual"]) {
      assert.match(await expectError(post(ids[u], "avisos-mvf", "oi")), /forbidden/, u);
      assert.match(await expectError(post(ids[u], "geral", "oi")), /forbidden/, u);
    }
    assert.match(await expectError(post(ids.scale, "avisos-scale", "oi")), /forbidden/);
    assert.match(await expectError(post(ids.admin, "geral", "oi")), /forbidden/);
    await post(ids.admin, "avisos-mvf", "Aviso para a turma MVF");
    await post(ids.expert, "avisos-scale", "Aviso para a turma SCALE");
    await post(ids.suporte, "avisos-mvf", "Aviso do suporte");
    await post(ids.moderador, "avisos-scale", "Aviso da moderação");
    assert.equal((await me(ids.suporte)).can_announce, true);
    assert.equal((await me(ids.mvf)).can_announce, false);
    const mvfFeed = await feed(ids.mvf, "avisos-mvf");
    assert.deepEqual(mvfFeed.map((m) => m.body).sort(), ["Aviso do suporte", "Aviso para a turma MVF"]);
    assert.equal((await feed(ids.scale, "avisos-scale"))[0].tag, "equipe");
    assert.ok((await feed(ids.scale, "avisos-mvf")).some((m) => m.body === "Aviso para a turma MVF"));
    const json = JSON.stringify(mvfFeed);
    assert.doesNotMatch(json, /@example\.com/);
    for (const id of Object.values(ids)) assert.ok(!json.includes(id));
  });
});

describe("avisos: envio e moderação", () => {
  test("idempotente por request_id; mensagem vazia ou longa recusada; 8 por minuto", async () => {
    const req = randomUUID();
    const a = await post(ids.expert, "avisos-mvf", "uma vez", req);
    const b = await post(ids.expert, "avisos-mvf", "uma vez", req);
    assert.equal(a.id, b.id);
    assert.equal(b.duplicate, true);
    assert.match(await expectError(post(ids.expert, "avisos-mvf", "   ")), /invalid_payload/);
    assert.match(await expectError(post(ids.expert, "avisos-mvf", "x".repeat(1001))), /invalid_payload/);
    for (let i = 0; i < 6; i++) await post(ids.expert, "avisos-mvf", `msg ${i}`);
    assert.match(await expectError(post(ids.expert, "avisos-mvf", "demais")), /rate_limited/);
  });

  test("ocultar: a autora oculta o seu; aluna não; moderação oculta e fica na auditoria; nunca apaga", async () => {
    const own = await post(ids.admin, "avisos-scale", "vou apagar");
    const other = await post(ids.admin, "avisos-scale", "a moderação oculta");
    assert.match(await expectError(hide(ids.scale, own.id)), /forbidden/);
    assert.match(await expectError(hide(ids.expert, own.id)), /forbidden/);
    await hide(ids.admin, own.id);
    await hide(ids.moderador, other.id);
    assert.match(await expectError(hide(ids.moderador, other.id)), /not_found/);
    const bodies = (await feed(ids.scale, "avisos-scale")).map((r) => r.body);
    assert.ok(!bodies.includes("vou apagar") && !bodies.includes("a moderação oculta"));
    const kept = await db.query<{ n: number }>("select count(*)::int as n from public.community_messages where id = any($1) and hidden_at is not null", [[own.id, other.id]]);
    assert.equal(kept.rows[0].n, 2);
    const audit = await db.query<{ n: number }>("select count(*)::int as n from public.admin_audit_log where action = 'community.hide'");
    assert.equal(audit.rows[0].n, 1);
  });

  test("nome escolhido (2 a 40, sem e-mail/link); tabelas fechadas para leitura direta", async () => {
    await asUser(db, ids.mvf, (tx) => tx.query("select public.community_set_name('  Bia   Exemplo ')"));
    assert.equal((await me(ids.mvf)).name, "Bia Exemplo");
    for (const bad of ["a", "x".repeat(41), "bia@ex.com", "https://x.com", "<b>"])
      assert.match(await expectError(asUser(db, ids.mvf, (tx) => tx.query("select public.community_set_name($1)", [bad]))), /invalid_payload/, bad);
    for (const t of ["community_messages", "turma_products", "live_rsvps"])
      assert.match(await expectError(asUser(db, ids.mvf, (tx) => tx.query(`select * from public.${t}`))), /permission denied/, t);
  });

  test("gestão: turma das contas só para a equipe de leitura", async () => {
    const r = await asUser(db, ids.suporte, async (tx) => (await tx.query<{ r: Record<string, string> }>("select public.gestao_turmas($1) as r", [[ids.mvf, ids.scale, ids.manual]])).rows[0].r);
    assert.deepEqual(r, { [ids.mvf]: "mvf", [ids.scale]: "scale" });
    assert.match(await expectError(asUser(db, ids.mvf, (tx) => tx.query("select public.gestao_turmas($1)", [[ids.mvf]]))), /forbidden/);
  });
});

type Rsvp = { going_count: number; not_going_count: number; going: { name: string; tag: string | null }[]; not_going: { name: string; tag: string | null }[] | null; mine: boolean | null; can_vote: boolean; staff: boolean };
const LIVE = "lv-0123456789ab";
const vote = (u: string, going: boolean, live = LIVE) =>
  asUser(db, u, async (tx) => (await tx.query<{ r: Rsvp }>("select public.live_rsvp_set($1, $2) as r", [live, going])).rows[0].r);
const rsvps = (u: string, live = LIVE) => asUser(db, u, async (tx) => (await tx.query<{ r: Rsvp }>("select public.live_rsvp_list($1) as r", [live])).rows[0].r);

describe("votação de presença nas lives (D203)", () => {
  test("só a turma SCALE vota; MVF, sem turma, revogada e equipe não votam", async () => {
    for (const u of ["mvf", "manual", "revogada", "semacesso", "admin", "expert"]) assert.match(await expectError(vote(ids[u], true)), /forbidden/, u);
    const r = await vote(ids.scale, true);
    assert.equal(r.mine, true);
    assert.equal(r.can_vote, true);
    await vote(ids.ambas, false);
    const changed = await vote(ids.ambas, true);
    assert.equal(changed.going_count, 2);
    assert.equal(changed.not_going_count, 0);
    await vote(ids.ambas, false);
    assert.match(await expectError(vote(ids.scale, true, "lv-x")), /invalid_payload/);
    assert.match(await expectError(asAnon(db, (tx) => tx.query("select public.live_rsvp_set($1, true)", [LIVE]))), /permission denied/);
  });

  test("MVF vê quem confirmou (com a tag SCALE) mas não vota nem vê nomes de “Não vou”; equipe vê tudo", async () => {
    const mvf = await rsvps(ids.mvf);
    assert.equal(mvf.can_vote, false);
    assert.equal(mvf.going_count, 1);
    assert.equal(mvf.not_going_count, 1);
    assert.deepEqual(mvf.going, [{ name: "Ana Exemplo", tag: "scale" }]);
    assert.equal(mvf.not_going, null);
    const staff = await rsvps(ids.suporte);
    assert.equal(staff.staff, true);
    assert.equal(staff.not_going?.length, 1);
    assert.equal(staff.not_going?.[0].tag, "scale");
    const json = JSON.stringify([mvf, staff]);
    assert.doesNotMatch(json, /@example\.com/);
    for (const id of Object.values(ids)) assert.ok(!json.includes(id));
    assert.match(await expectError(rsvps(ids.semacesso)), /forbidden/);
    assert.equal((await rsvps(ids.mvf, "lv-ffffffffffff")).going_count, 0);
  });
});
