/**
 * Aulas oficiais (D183): progresso, concluídas e favoritas contra Postgres com TODAS as migrations
 * (PGlite). Dados fictícios. Casos: compradora ativa, liberação manual, expert, admin, sem acesso,
 * revogada, ID inválido, isolamento entre contas e acesso direto às tabelas.
 */
import { before, describe, test } from "node:test";
import assert from "node:assert/strict";
import type { PGlite } from "@electric-sql/pglite";
import { asAnon, asUser, createAuthUser, createTestDb, expectError } from "./pg-harness.ts";

let db: PGlite;
const ids: Record<string, string> = {};

async function entitlement(uid: string, email: string, order: string, source: string, state = "active") {
  await db.query(
    `insert into public.purchase_entitlements (order_id, product_id, customer_email, user_id, kiwify_status, access_state, source, granted_at, revoked_at)
     values ($1, 'produto-ficticio', $2, $3, $4, $5, $6, now(), case when $5 = 'revoked' then now() else null end)`,
    [order, email, uid, source === "manual" ? "manual" : "paid", state, source],
  );
}

type State = { progress: { lesson_id: string; position_sec: number; duration_sec: number | null; watched_pct: number; completed_at: string | null }[]; favorites: string[] };
const state = (u: string) => asUser(db, ids[u], async (tx) => (await tx.query<{ s: State }>("select public.my_lesson_state() as s")).rows[0].s);
const save = (u: string, lesson: string, pos: number, dur: number | null) =>
  asUser(db, ids[u], async (tx) => (await tx.query<{ r: { watched_pct: number; position_sec: number } }>("select public.lesson_progress_save($1, $2, $3) as r", [lesson, pos, dur])).rows[0].r);
const complete = (u: string, lesson: string, done: boolean) =>
  asUser(db, ids[u], async (tx) => (await tx.query("select public.lesson_set_completed($1, $2)", [lesson, done])).rows[0]);
const favorite = (u: string, lesson: string, on: boolean) => asUser(db, ids[u], async (tx) => (await tx.query("select public.lesson_favorite_set($1, $2)", [lesson, on])).rows[0]);

before(async () => {
  db = await createTestDb();
  for (const k of ["compradora", "manual", "expert", "admin", "sem-acesso", "revogada"]) ids[k] = await createAuthUser(db, `${k}@example.com`);
  await entitlement(ids.compradora, "compradora@example.com", "kiwify-a1", "webhook");
  await entitlement(ids.manual, "manual@example.com", "manual-a1", "manual");
  await db.query("insert into public.user_roles (user_id, role, granted_by) values ($1, 'expert', 'teste'), ($2, 'admin', 'teste')", [ids.expert, ids.admin]);
  await entitlement(ids.revogada, "revogada@example.com", "kiwify-a2", "webhook", "revoked");
});

describe("Aulas: quem pode salvar progresso", () => {
  for (const who of ["compradora", "manual", "expert", "admin"]) {
    test(`${who}: salva posição, conclui e favorita (acesso ativo)`, async () => {
      const r = await save(who, "l-aula-teste", 120, 600);
      assert.equal(r.position_sec, 120);
      assert.equal(r.watched_pct, 20);
      await complete(who, "l-aula-teste", true);
      await favorite(who, "l-aula-teste", true);
      const s = await state(who);
      assert.equal(s.progress[0].lesson_id, "l-aula-teste");
      assert.ok(s.progress[0].completed_at);
      assert.deepEqual(s.favorites, ["l-aula-teste"]);
    });
  }

  for (const who of ["sem-acesso", "revogada"]) {
    test(`${who}: recusada em leitura e escrita`, async () => {
      assert.match(await expectError(save(who, "l-aula-teste", 10, 100)), /forbidden/);
      assert.match(await expectError(state(who)), /forbidden/);
      assert.match(await expectError(favorite(who, "l-aula-teste", true)), /forbidden/);
      assert.match(await expectError(complete(who, "l-aula-teste", true)), /forbidden/);
    });
  }

  test("anônimo não chama nenhuma função nem lê as tabelas", async () => {
    await expectError(asAnon(db, (tx) => tx.query("select public.my_lesson_state()")));
    await expectError(asAnon(db, (tx) => tx.query("select public.lesson_progress_save('l-x', 1, 10)")));
    await expectError(asAnon(db, (tx) => tx.query("select * from public.lesson_progress")));
  });
});

describe("Aulas: regras do progresso", () => {
  test("percentual nunca diminui ao voltar; posição acompanha o vídeo; limites de posição", async () => {
    await save("compradora", "l-pct", 540, 600);
    const back = await save("compradora", "l-pct", 30, 600);
    assert.equal(back.position_sec, 30);
    assert.equal(back.watched_pct, 90, "maior percentual alcançado continua");
    const over = await save("compradora", "l-pct", 99999, 600);
    assert.equal(over.position_sec, 600, "posição limitada à duração");
    const neg = await save("compradora", "l-pct", -5, 600);
    assert.equal(neg.position_sec, 0);
  });

  test("desmarcar conclusão e desfavoritar funcionam; salvar posição não conclui a aula", async () => {
    await save("manual", "l-nao-conclui", 600, 600);
    let s = await state("manual");
    assert.equal(s.progress.find((p) => p.lesson_id === "l-nao-conclui")?.completed_at, null, "100% assistido não marca concluída sozinho");
    await complete("manual", "l-aula-teste", false);
    await favorite("manual", "l-aula-teste", false);
    s = await state("manual");
    assert.equal(s.progress.find((p) => p.lesson_id === "l-aula-teste")?.completed_at, null);
    assert.deepEqual(s.favorites, []);
  });

  test("ID de aula fora do formato é recusado (nunca caminho de arquivo)", async () => {
    for (const bad of ["../segredo.mp4", "Primeiros Passos/aula.mp4", "l-", "L-MAIUSCULA", "l-" + "a".repeat(61)]) {
      assert.match(await expectError(save("compradora", bad, 1, 10)), /invalid_lesson|check/, bad);
    }
  });

  test("cada conta só vê o próprio progresso; tabelas fechadas para leitura direta", async () => {
    const a = await state("expert");
    assert.ok(a.progress.every((p) => p.lesson_id === "l-aula-teste"));
    assert.ok(!a.progress.some((p) => p.lesson_id === "l-pct"), "não vê o progresso da compradora");
    await expectError(asUser(db, ids.compradora, (tx) => tx.query("select * from public.lesson_progress")));
    await expectError(asUser(db, ids.compradora, (tx) => tx.query("insert into public.lesson_favorites (user_id, lesson_id) values ($1, 'l-x')", [ids.compradora])));
  });

  test("acesso revogado depois: deixa de gravar na hora", async () => {
    const id = await createAuthUser(db, "vai-revogar@example.com");
    ids["vai-revogar"] = id;
    await entitlement(id, "vai-revogar@example.com", "kiwify-a3", "webhook");
    await save("vai-revogar", "l-aula-teste", 5, 100);
    await db.query("update public.purchase_entitlements set access_state = 'revoked', revoked_at = now() where order_id = 'kiwify-a3'");
    assert.match(await expectError(save("vai-revogar", "l-aula-teste", 6, 100)), /forbidden/);
  });
});

describe("Aulas: verificação somente leitura (supabase/checks)", () => {
  test("roda antes e depois da migration, sem devolver dado de aluna", async () => {
    const { readFileSync } = await import("node:fs");
    const sql = readFileSync(new URL("../checks/aulas_estado_somente_leitura.sql", import.meta.url), "utf8");
    assert.doesNotMatch(sql, /\b(insert|update|delete|drop|alter|create|grant|revoke|truncate)\b/i);
    const after = await db.query<{ item: string; valor: string }>(sql);
    const v = Object.fromEntries(after.rows.map((r) => [r.item, r.valor]));
    assert.match(v["tabela lesson_progress"], /presente · RLS ligada/);
    assert.equal(v["políticas nas tabelas de aulas (esperado: 0)"], "0");
    assert.doesNotMatch(v["funções (esperado: 4 presentes)"], /ausente/);
    assert.equal(v["anon executa alguma função de aulas? (esperado: não)"], "não");
    const before = await createTestDb((f) => f < "20261212120000");
    const b = Object.fromEntries((await before.query<{ item: string; valor: string }>(sql)).rows.map((r) => [r.item, r.valor]));
    assert.match(b["tabela lesson_progress"], /ausente/);
  });
});
