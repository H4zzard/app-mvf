/**
 * D196 — migration `20261220120000_reinicio_quiz_e_teste_jornada.sql` contra Postgres com TODAS as migrations
 * (PGlite). “Reiniciar quiz” para QUALQUER conta (sem jornada, só fluxo antigo, quiz iniciado, plano concluído,
 * equipe), só admin, arquivo com cópia do fluxo antigo, auditoria, aba antiga recusada; modo de teste por conta
 * (só admin, auditado, só service role lê) e atalhos de teste no redutor (nunca “assistido”). Dados fictícios.
 */
import { before, describe, test } from "node:test";
import assert from "node:assert/strict";
import type { PGlite } from "@electric-sql/pglite";
import { asAnon, asUser, createAuthUser, createTestDb, expectError, grantEntitlement } from "./pg-harness.ts";
import { loadDaniState, runDaniCommand, type DaniRpc } from "../../src/lib/jornada-dani/db-store.ts";
import { effectiveDone, welcomeDone, type ApplyContext } from "../../src/lib/jornada-dani/registro.ts";
import { canResetQuiz, toDaniResetPreview } from "../../src/lib/admin/gestao-real.ts";

/** Quiz completo fictício (mesmo formato do teste da jornada). */
const ANSWERS: Record<string, string | string[]> = {
  1: "Teste",
  2: "Sim",
  3: "(11) 90000-0000",
  4: "CLT",
  5: "Até R$ 1.500",
  6: "ter uma renda a mais",
  7: "Não",
  11: "Não quero aparecer",
  15: "Não",
  17: ["Beleza"],
  18: "3 horas",
  19: "Sábado",
  20: ["Falta de tempo"],
};

let db: PGlite;
const ids: Record<string, string> = {};

function rpcOf(database: PGlite): DaniRpc {
  return async (name, args) => {
    const keys = Object.keys(args);
    const params = keys.map((k) => {
      const v = args[k];
      return v !== null && typeof v === "object" ? JSON.stringify(v) : v;
    });
    const list = keys.map((k, i) => `${k} => $${i + 1}${args[k] !== null && typeof args[k] === "object" ? "::jsonb" : ""}`).join(", ");
    return database.transaction(async (tx) => {
      await tx.exec("set local role service_role");
      const r = await tx.query<{ r: unknown }>(`select public.${name}(${list}) as r`, params);
      return r.rows[0]?.r;
    });
  };
}
const ctx = (test: boolean): (() => ApplyContext) => () => ({ now: "2026-12-13T10:00:00.000Z", durationSec: () => 600, test });

const preview = (actor: string, student: string) =>
  asUser(db, actor, async (tx) => (await tx.query<{ p: Record<string, unknown> }>("select public.dani_admin_reset_preview($1) as p", [student])).rows[0].p);
const reset = (actor: string, student: string, revision: number, reason: string) =>
  asUser(db, actor, async (tx) => (await tx.query<{ r: { archive_id: number; revision: number; resets: number } }>("select public.dani_admin_reset($1, $2, $3) as r", [student, revision, reason])).rows[0].r);
const setTest = (actor: string, student: string, on: boolean, reason = "testar a jornada") =>
  asUser(db, actor, async (tx) => (await tx.query<{ r: { enabled: boolean } }>("select public.dani_admin_test_access_set($1, $2, $3) as r", [student, on, reason])).rows[0].r);
const testEnabled = async (student: string) => (await rpcOf(db)("dani_test_access_enabled", { p_user: student })) === true;
const count = async (sql: string, args: unknown[]) => Number((await db.query<{ n: number }>(sql, args)).rows[0].n);

before(async () => {
  db = await createTestDb();
  for (const k of ["nova", "antiga", "iniciada", "concluida", "equipe", "teste", "aluna"]) {
    ids[k] = await createAuthUser(db, `${k}.d196@example.com`);
    await grantEntitlement(db, ids[k], `pedido-d196-${k}`, `${k}.d196@example.com`);
  }
  ids.admin = await createAuthUser(db, "admin.d196@example.com");
  ids.suporte = await createAuthUser(db, "suporte.d196@example.com");
  await db.query("insert into public.user_roles (user_id, role, granted_by) values ($1, 'admin', 'teste'), ($2, 'support', 'teste'), ($3, 'expert', 'teste')", [
    ids.admin,
    ids.suporte,
    ids.equipe,
  ]);
  // Aluna antiga: questionário + plano anterior ativo + progresso de aula (nada disso pode sumir).
  await db.query("insert into public.onboarding_submissions (user_id, answers, onboarding_version, status, completed_at) values ($1, '{\"preferredName\":\"Ana Antiga\"}', 1, 'completed', now())", [ids.antiga]);
  await db.query("insert into public.user_plan_snapshots (user_id, revision, engine_version, onboarding_version, answers, task_ids, plan) values ($1, 1, 'v1', 1, '{}', '{t-a,t-b}', '{\"stages\":[]}')", [ids.antiga]);
  // Quiz iniciado e plano concluído (jornada da Dani).
  await db.query("insert into public.dani_journeys (user_id, quiz_version, answers, cursor, revision) values ($1, 'dani-quiz-1', '{\"1\":\"Ines\"}', 2, 1)", [ids.iniciada]);
});

describe("Reiniciar quiz para qualquer conta (D196)", () => {
  test("prévia: schema 2, conta sem jornada pode reiniciar (revisão 0) e mostra o fluxo antigo", async () => {
    const p = toDaniResetPreview(await preview(ids.antiga, ids.antiga).catch(() => null));
    assert.equal(p, null, "aluna não vê prévia");
    const pa = toDaniResetPreview(await preview(ids.admin, ids.antiga));
    assert.ok(pa);
    assert.equal(pa.schema, 2);
    assert.equal(pa.exists, false);
    assert.equal(pa.revision, 0);
    assert.deepEqual(pa.legacy, { onboarding: true, plan: true });
    assert.equal(pa.testAccess.enabled, false);
    assert.ok(canResetQuiz(pa));
    for (const k of ["nova", "equipe", "teste"]) assert.ok(canResetQuiz(toDaniResetPreview(await preview(ids.admin, ids[k]))!), k);
  });

  test("só admin executa: suporte, expert, aluna e anônimo são recusados", async () => {
    for (const actor of [ids.suporte, ids.equipe, ids.aluna]) {
      assert.match(await expectError(reset(actor, ids.nova, 0, "motivo de teste")), /forbidden|permission denied/);
      assert.match(await expectError(setTest(actor, ids.nova, true)), /forbidden|permission denied/);
    }
    assert.match(await expectError(asAnon(db, (tx) => tx.query("select public.dani_admin_reset($1, 0, 'motivo')", [ids.nova]))), /permission denied|not_authenticated/);
    assert.match(await expectError(asAnon(db, (tx) => tx.query("select * from public.dani_test_access"))), /permission denied/);
    assert.match(await expectError(asUser(db, ids.aluna, (tx) => tx.query("select public.dani_test_access_enabled($1)", [ids.aluna]))), /permission denied/);
  });

  test("aluna antiga: arquiva a CÓPIA do questionário e do plano anterior, cria o quiz pendente, não apaga nada antigo", async () => {
    const r = await reset(ids.admin, ids.antiga, 0, "pedido da aluna");
    assert.equal(r.resets, 1);
    const arch = (await db.query<{ journey: unknown; legacy: { onboarding: { answers: unknown }; plan: { task_ids: string[] } } }>("select journey, legacy from public.dani_journey_archive where id = $1", [r.archive_id])).rows[0];
    assert.deepEqual(arch.journey, {});
    assert.deepEqual(arch.legacy.onboarding.answers, { preferredName: "Ana Antiga" });
    assert.deepEqual(arch.legacy.plan.task_ids, ["t-a", "t-b"]);
    assert.equal(await count("select count(*)::int n from public.onboarding_submissions where user_id = $1", [ids.antiga]), 1);
    assert.equal(await count("select count(*)::int n from public.user_plan_snapshots where user_id = $1 and is_active", [ids.antiga]), 1);
    const s = await loadDaniState(rpcOf(db), ids.antiga);
    assert.equal(s.resets, 1);
    assert.equal(s.cursor, 1);
    assert.deepEqual(s.answers, {});
    assert.equal(s.generation.status, "ociosa");
    const audit = await count("select count(*)::int n from public.admin_audit_log where action = 'dani.reset' and target_user_id = $1", [ids.antiga]);
    assert.equal(audit, 1);
    // Clique duplo / prévia velha: revisão 0 de novo é recusada.
    assert.match(await expectError(reset(ids.admin, ids.antiga, 0, "pedido da aluna")), /revision_conflict/);
  });

  test("quiz iniciado e plano concluído: arquiva e volta à 1ª pergunta; aba antiga recusada", async () => {
    const rpc = rpcOf(db);
    // Plano concluído (via redutor, como no app).
    const g = await runDaniCommand(rpc, ids.concluida, { type: "gerar", answers: ANSWERS }, ctx(false), 0);
    assert.ok(g.ok);
    for (const k of ["iniciada", "concluida"]) {
      const p = toDaniResetPreview(await preview(ids.admin, ids[k]))!;
      assert.ok(p.exists);
      await reset(ids.admin, ids[k], p.revision, "refazer o quiz");
      const s = await loadDaniState(rpc, ids[k]);
      assert.equal(s.cursor, 1);
      assert.deepEqual(s.answers, {});
      assert.equal(s.generation.status, "ociosa");
      assert.equal(s.resets, 1);
    }
    // Aba aberta antes do reinício (época 0) não grava por cima.
    const stale = await runDaniCommand(rpc, ids.concluida, { type: "salvar-respostas", answers: { 1: "Velha" }, cursor: 2 }, ctx(false), 0);
    assert.deepEqual(stale, { ok: false, code: "reiniciada" });
    const fresh = await runDaniCommand(rpc, ids.concluida, { type: "salvar-respostas", answers: { 1: "Nova" }, cursor: 2 }, ctx(false), 1);
    assert.ok(fresh.ok);
    assert.equal((await loadDaniState(rpc, ids.concluida)).answers[1], "Nova");
  });
});

describe("Modo de teste da jornada por conta (D196)", () => {
  test("ligar/desligar: só admin, motivo obrigatório, auditado; só conta com acesso ativo", async () => {
    assert.match(await expectError(setTest(ids.admin, ids.teste, true, " ")), /invalid_payload/);
    assert.equal(await testEnabled(ids.teste), false);
    await setTest(ids.admin, ids.teste, true);
    assert.equal(await testEnabled(ids.teste), true);
    assert.equal(toDaniResetPreview(await preview(ids.admin, ids.teste))!.testAccess.enabled, true);
    await setTest(ids.admin, ids.teste, false, "teste concluído");
    assert.equal(await testEnabled(ids.teste), false);
    const audits = await count("select count(*)::int n from public.admin_audit_log where action like 'dani.test_access.%' and target_user_id = $1", [ids.teste]);
    assert.equal(audits, 2);
    // Outra conta não é afetada.
    assert.equal(await testEnabled(ids.nova), false);
  });

  test("atalhos: só com o modo de teste; pulo nunca vira “assistido”; desligado, as boas-vindas voltam a faltar", async () => {
    const rpc = rpcOf(db);
    await setTest(ids.admin, ids.teste, true, "testar de novo");
    assert.ok((await runDaniCommand(rpc, ids.teste, { type: "gerar", answers: ANSWERS }, ctx(true), 0)).ok);
    // Sem o modo de teste no contexto: recusado.
    assert.deepEqual(await runDaniCommand(rpc, ids.teste, { type: "video-pulado-teste", slot: "V1" }, ctx(false), 0), { ok: false, code: "so-teste" });
    // Fora de ordem: recusado.
    assert.deepEqual(await runDaniCommand(rpc, ids.teste, { type: "video-pulado-teste", slot: "V2" }, ctx(true), 0), { ok: false, code: "video-fora-de-ordem" });
    assert.deepEqual(await runDaniCommand(rpc, ids.teste, { type: "apresentacao-pulada-teste" }, ctx(true), 0), { ok: false, code: "video-fora-de-ordem" });
    for (const slot of ["V1", "V2", "V3"] as const) assert.ok((await runDaniCommand(rpc, ids.teste, { type: "video-pulado-teste", slot }, ctx(true), 0)).ok, slot);
    // Progresso do mapa ainda bloqueado sem a apresentação.
    assert.deepEqual(await runDaniCommand(rpc, ids.teste, { type: "cheguei-1000" }, ctx(true), 0), { ok: false, code: "boas-vindas-pendentes" });
    assert.ok((await runDaniCommand(rpc, ids.teste, { type: "apresentacao-pulada-teste" }, ctx(true), 0)).ok);
    const s = await loadDaniState(rpc, ids.teste);
    for (const slot of ["V1", "V2", "V3"] as const) {
      assert.equal(s.videos[slot]?.watchedAt, undefined, `${slot} nunca “assistido”`);
      assert.equal(typeof s.videos[slot]?.testSkippedAt, "string");
    }
    assert.equal(s.presentation.publishedAt, null, "nada publicado");
    assert.equal(typeof s.presentation.testSkippedAt, "string");
    assert.equal(welcomeDone(s, true), true);
    assert.equal(welcomeDone(s, false), false, "sem o modo de teste, volta a regra obrigatória");
    assert.equal(effectiveDone(s, false).V1, undefined);
    assert.equal(typeof effectiveDone(s, true).V1, "string");
    // Com o modo de teste, o mapa funciona (Cheguei a 1.000).
    assert.ok((await runDaniCommand(rpc, ids.teste, { type: "cheguei-1000" }, ctx(true), 0)).ok);
    // Desligado: a mesma ação é recusada (boas-vindas pendentes de novo).
    await setTest(ids.admin, ids.teste, false, "fim do teste");
    assert.deepEqual(await runDaniCommand(rpc, ids.teste, { type: "concluir", card: "B07" }, ctx(false), 0), { ok: false, code: "boas-vindas-pendentes" });
  });

  test("conta sem acesso ativo: o modo de teste não vale", async () => {
    const semAcesso = await createAuthUser(db, "sem.acesso.d196@example.com");
    await setTest(ids.admin, semAcesso, true).catch(() => undefined);
    assert.equal(await testEnabled(semAcesso), false);
  });
});

describe("verificação somente leitura (D196)", () => {
  test("item 13 mostra a migration presente, RLS ligada e que a aluna não lê a autorização", async () => {
    const { readFileSync } = await import("node:fs");
    const { join } = await import("node:path");
    const check = readFileSync(join(import.meta.dirname, "..", "checks", "jornada_dani_estado_somente_leitura.sql"), "utf8");
    const rows = await db.transaction(async (tx) => {
      await tx.exec("set transaction read only");
      return (await tx.query<{ ord: number; valor: string }>(check)).rows;
    });
    const v = rows.find((r) => Number(r.ord) === 13)?.valor ?? "";
    assert.match(v, /^presente · modo de teste RLS ligada · contas com teste ligado: \d+ · aluna lê a autorização\? não$/);
  });
});
