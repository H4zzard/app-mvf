/**
 * Estúdio IA — controle persistente de consumo (D193), Postgres real (PGlite) com TODAS as migrations.
 * Limites por aluna (minuto/dia), um por vez, duplicado, limite global, pausa por erro do provedor,
 * reserva esquecida, registro sem conteúdo e permissões (só service_role; aluna/anônimo nunca).
 */
import { before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { PGlite } from "@electric-sql/pglite";
import { asAnon, asUser, createAuthUser, createTestDb, expectError, grantEntitlement } from "./pg-harness.ts";

let db: PGlite;
const ids: Record<string, string> = {};

before(async () => {
  db = await createTestDb();
  for (const k of ["ana", "bia", "cris", "sem", "equipe"]) {
    ids[k] = await createAuthUser(db, `${k}@exemplo.test`);
    if (k !== "sem") await grantEntitlement(db, ids[k], `kiwify-${k}`, `${k}@exemplo.test`);
  }
  await db.query("insert into public.user_roles (user_id, role, granted_by) values ($1, 'admin', 'teste')", [ids.equipe]);
});

type Begin = { ok: boolean; code?: string };
const LIM = { por_minuto: 4, por_dia: 40, simultaneas: 8, global_por_dia: 3000 };

async function asService<T>(fn: (tx: Parameters<Parameters<PGlite["transaction"]>[0]>[0]) => Promise<T>): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.exec("set local role service_role");
    return fn(tx);
  });
}
const begin = (user: string, limits: object = LIM, request = randomUUID(), mode = "dez", n = 10) =>
  asService(async (tx) => (await tx.query<{ r: Begin }>("select public.studio_ai_begin($1, $2, $3, $4, $5::jsonb) as r", [user, request, mode, n, JSON.stringify(limits)])).rows[0].r);
const finish = (user: string, request: string, status = "ok", code: string | null = null, valid = 10) =>
  asService(async (tx) => (await tx.query<{ r: boolean }>("select public.studio_ai_finish($1, $2, $3, $4, $5, 1234) as r", [user, request, status, code, valid])).rows[0].r);
const clear = () => db.query("delete from public.studio_ai_usage");

describe("Estúdio IA: controle persistente de consumo (D193)", () => {
  test("uma geração por vez por aluna; terminar libera; pedido duplicado é recusado", async () => {
    await clear();
    const r1 = randomUUID();
    assert.deepEqual(await begin(ids.ana, LIM, r1), { ok: true });
    assert.equal((await begin(ids.ana)).code, "ocupado", "segunda aba / clique duplo com outro id");
    assert.equal((await begin(ids.bia)).ok, true, "outra aluna não é afetada");
    assert.equal(await finish(ids.ana, r1), true);
    assert.equal(await finish(ids.ana, r1), false, "fechar de novo não muda nada (idempotente)");
    assert.equal((await begin(ids.ana, LIM, r1)).code, "duplicado", "mesmo request_id nunca gera de novo");
  });

  test("limite por minuto e por dia (dia de São Paulo); recusados não contam", async () => {
    await clear();
    for (let i = 0; i < 4; i++) {
      const r = randomUUID();
      assert.equal((await begin(ids.ana, LIM, r)).ok, true);
      await finish(ids.ana, r, i % 2 ? "erro" : "ok", i % 2 ? "timeout" : null);
    }
    assert.equal((await begin(ids.ana)).code, "limite_minuto", "falha também consome (custou chamada)");
    assert.equal((await begin(ids.ana)).code, "limite_minuto");
    // Passou o minuto: empurra os registros 2 minutos para trás.
    await db.query("update public.studio_ai_usage set created_at = created_at - interval '2 minutes'");
    assert.equal((await begin(ids.ana, { ...LIM, por_dia: 4 })).code, "limite_dia", "recusados não entram na conta do dia");
    // Ontem (antes da meia-noite de São Paulo) não conta para hoje.
    await db.query(
      "update public.studio_ai_usage set created_at = (date_trunc('day', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo') - interval '1 hour'",
    );
    assert.equal((await begin(ids.ana, { ...LIM, por_dia: 4 })).ok, true);
  });

  test("limite global: simultâneas e total do dia (todas as alunas); pausa quando o provedor recusa chave/saldo", async () => {
    await clear();
    const a = randomUUID();
    assert.equal((await begin(ids.ana, { ...LIM, simultaneas: 2 }, a)).ok, true);
    assert.equal((await begin(ids.bia, { ...LIM, simultaneas: 2 })).ok, true);
    assert.equal((await begin(ids.cris, { ...LIM, simultaneas: 2 })).code, "sobrecarga");
    await clear();
    for (const k of ["ana", "bia"]) {
      const r = randomUUID();
      await begin(ids[k], LIM, r);
      await finish(ids[k], r);
    }
    assert.equal((await begin(ids.cris, { ...LIM, global_por_dia: 2 })).code, "limite_global");
    await clear();
    for (const k of ["ana", "bia"]) {
      const r = randomUUID();
      await begin(ids[k], LIM, r);
      await finish(ids[k], r, "erro", "budget", 0);
    }
    assert.equal((await begin(ids.cris, { ...LIM, pausa_erros: 2 })).code, "pausa_provedor", "sem saldo: para de insistir");
    await db.query("update public.studio_ai_usage set finished_at = now() - interval '11 minutes'");
    assert.equal((await begin(ids.cris, { ...LIM, pausa_erros: 2 })).ok, true, "a pausa passa sozinha");
  });

  test("reserva esquecida (instância caiu) expira e libera a aluna; limites vindos do servidor ficam em faixas seguras", async () => {
    await clear();
    assert.equal((await begin(ids.ana)).ok, true);
    await db.query("update public.studio_ai_usage set created_at = now() - interval '10 minutes'");
    assert.equal((await begin(ids.ana)).ok, true);
    const expired = await db.query<{ code: string }>("select code from public.studio_ai_usage where status = 'erro'");
    assert.deepEqual(expired.rows.map((r) => r.code), ["expirado"]);
    await clear();
    // Valor absurdo vindo do ambiente nunca libera mais que o teto (60/min).
    let last: Begin = { ok: true };
    for (let i = 0; i < 62 && last.ok; i++) {
      const r = randomUUID();
      last = await begin(ids.bia, { ...LIM, por_minuto: 100000, por_dia: 100000 }, r);
      if (last.ok) await finish(ids.bia, r);
    }
    assert.equal(last.code, "limite_minuto");
    assert.equal((await db.query<{ n: number }>("select count(*)::int n from public.studio_ai_usage where status = 'ok'")).rows[0].n, 60);
  });

  test("sem acesso ativo: recusado; entrada inválida: erro", async () => {
    await clear();
    assert.equal((await begin(ids.sem)).code, "sem_acesso");
    assert.match(await expectError(begin(ids.ana, LIM, randomUUID(), "livre")), /invalid_input/);
    assert.match(await expectError(begin(ids.ana, LIM, randomUUID(), "dez", 11)), /invalid_input/);
  });

  test("registro de consumo não guarda texto nem dado pessoal", async () => {
    const cols = await db.query<{ column_name: string }>(
      "select column_name from information_schema.columns where table_schema = 'public' and table_name = 'studio_ai_usage' order by ordinal_position",
    );
    assert.deepEqual(cols.rows.map((r) => r.column_name), ["id", "user_id", "request_id", "mode", "requested", "status", "code", "valid", "duration_ms", "created_at", "finished_at"]);
  });

  test("permissões: aluna e anônimo não chamam nada nem leem a tabela; equipe só vê o resumo agregado", async () => {
    assert.match(await expectError(asUser(db, ids.ana, (tx) => tx.query("select public.studio_ai_begin($1, $2, 'dez', 10, '{}'::jsonb)", [ids.ana, randomUUID()]))), /permission denied/);
    assert.match(await expectError(asUser(db, ids.ana, (tx) => tx.query("select public.studio_ai_finish($1, $2, 'ok', null, 10, 1)", [ids.ana, randomUUID()]))), /permission denied/);
    assert.match(await expectError(asUser(db, ids.ana, (tx) => tx.query("select * from public.studio_ai_usage"))), /permission denied/);
    assert.match(await expectError(asAnon(db, (tx) => tx.query("select public.studio_ai_schema_version()"))), /permission denied/);
    assert.match(await expectError(asUser(db, ids.ana, (tx) => tx.query("select public.studio_ai_admin_summary()"))), /forbidden/);
    await clear();
    const r = randomUUID();
    await begin(ids.ana, LIM, r);
    await finish(ids.ana, r);
    const s = await asUser(db, ids.equipe, async (tx) => (await tx.query<{ s: Record<string, number> }>("select public.studio_ai_admin_summary() as s")).rows[0].s);
    assert.equal(s.hoje, 1);
    assert.equal(s.alunas_hoje, 1);
    assert.equal(Object.keys(s).some((k) => /user|email|nome/.test(k)), false);
  });
});

describe("Estúdio IA: verificação somente leitura (supabase/checks)", () => {
  test("roda antes e depois da migration", async () => {
    const { readFileSync } = await import("node:fs");
    const sql = readFileSync(new URL("../checks/estudio_ia_estado_somente_leitura.sql", import.meta.url), "utf8");
    assert.doesNotMatch(sql, /\b(insert|update|delete|drop|alter|create|grant|revoke|truncate)\b/i);
    const after = Object.fromEntries((await db.query<{ item: string; valor: string }>(sql)).rows.map((r) => [r.item, r.valor]));
    assert.match(after["tabela studio_ai_usage"], /presente · RLS ligada/);
    assert.equal(after["políticas (esperado: 0)"], "0");
    assert.equal(after["funções presentes (esperado: 4 de 4)"], "4 de 4");
    assert.equal(after["aluna (authenticated) reserva ou lê consumo? (esperado: não)"], "não");
    const old = await createTestDb((f) => f < "20261219120000");
    const b = Object.fromEntries((await old.query<{ item: string; valor: string }>(sql)).rows.map((r) => [r.item, r.valor]));
    assert.match(b["tabela studio_ai_usage"], /ausente/);
  });
});
