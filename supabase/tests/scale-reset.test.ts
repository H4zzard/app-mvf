/**
 * “Reiniciar triagem” de contas de TESTE (D178), contra Postgres com TODAS as migrations (PGlite).
 * Cobre: só admin, só conta de teste, arquivo recuperável, o que é preservado, revisões (repetição e
 * concorrência), aparelho antigo (rascunho e comandos), dois aparelhos, isolamento e reinício completo.
 * Não cobre Supabase Auth/HTTP real (fica para a homologação).
 */
import { before, describe, test } from "node:test";
import assert from "node:assert/strict";
import type { PGlite } from "@electric-sql/pglite";
import { asUser, createAuthUser, createTestDb, grantEntitlement } from "./pg-harness.ts";
import { SCENARIOS } from "../../src/lib/triagem/scenarios.ts";
import { EMPTY_ACCOUNT_SETUP } from "../../src/lib/triagem/account-setup.ts";
import { parseDraft } from "../../src/lib/plano-scale/commands.ts";
import { generateFromStoredDraft, loadScaleState, runScaleCommand, saveTriageDraft, STALE_DEVICE_NOTICE, type ScaleRpc } from "../../src/lib/plano-scale/db-store.ts";
import { bootFromState } from "../../src/lib/plano-scale/boot.ts";
import { decideEntry } from "../../src/lib/plano-scale/entry.ts";
import { B28_CONFIRM, buildScalePlan } from "../../src/lib/plano-scale/engine.ts";
import { EXAMPLE_PROFILES } from "../../src/demo/example-profiles.ts";

let db: PGlite;
const NOW = "2026-12-10T12:00:00.000Z";

function rpcOf(database: PGlite): ScaleRpc {
  return async (name, args) => {
    const keys = Object.keys(args);
    const params = keys.map((k) => (args[k] !== null && typeof args[k] === "object" ? JSON.stringify(args[k]) : args[k]));
    const list = keys.map((k, i) => `${k} => $${i + 1}${args[k] !== null && typeof args[k] === "object" ? "::jsonb" : ""}`).join(", ");
    return database.transaction(async (tx) => {
      await tx.exec("set local role service_role");
      return (await tx.query<{ r: unknown }>(`select public.${name}(${list}) as r`, params)).rows[0]?.r;
    });
  };
}
const rpc = () => rpcOf(db);

let n = 0;
async function account(opts: { test?: boolean; role?: string } = {}): Promise<string> {
  n++;
  const email = `reinicio${n}@example.com`;
  const id = await createAuthUser(db, email);
  await grantEntitlement(db, id, `o-reinicio-${n}`, email);
  if (opts.test) await db.query("insert into public.scale_test_accounts (user_id, label, granted_by) values ($1, 'expert', 'teste automatizado')", [id]);
  if (opts.role) await db.query("insert into public.user_roles (user_id, role, granted_by) values ($1, $2, 'teste')", [id, opts.role]);
  return id;
}

async function draft(uid: string, rev: number, cursor = "revisao") {
  const d = parseDraft({ answers: SCENARIOS.C_aprovada_sem_vendas, setup: EMPTY_ACCOUNT_SETUP, videos: { boas_vindas: "assistido", tribo: "assistido" }, cursor, privacyAccepted: true });
  assert.ok(d);
  return saveTriageDraft(rpc(), uid, rev, d, NOW);
}

/** Conta com triagem entregue, plano SCALE e um “Já fiz”. */
async function withJourney(uid: string) {
  const s = await draft(uid, 0);
  assert.ok(s.ok);
  const g = await generateFromStoredDraft(rpc(), uid, NOW);
  assert.ok(g.ok, "plano gerado");
  const state = await loadScaleState(rpc(), uid);
  const plan = buildScalePlan(state.record!.input, state.record!.progress, { now: NOW });
  const taskId = Object.entries(plan.tasks).find(([id, t]) => t.state === "disponivel" && id !== B28_CONFIRM)?.[0];
  assert.ok(taskId, "há tarefa disponível");
  const c = await runScaleCommand(rpc(), uid, { type: "progress", action: { type: "concluir", taskId } }, NOW, new Set(), state.recordRevision);
  assert.ok(c.ok, "progresso gravado");
  return { taskId };
}

const preview = (actor: string, student: string) =>
  asUser(db, actor, async (tx) => (await tx.query<{ r: Record<string, unknown> }>("select public.scale_admin_reset_preview($1) as r", [student])).rows[0].r);
const reset = (actor: string, student: string, tri: number, rec: number, reason = "Validação da jornada pela expert") =>
  asUser(db, actor, async (tx) => (await tx.query<{ r: Record<string, unknown> }>("select public.scale_admin_reset_triage($1, $2, $3, $4) as r", [student, tri, rec, reason])).rows[0].r);

const count = async (sql: string, uid: string) => Number((await db.query<{ n: number }>(sql, [uid])).rows[0].n);

before(async () => {
  db = await createTestDb();
});

describe("Reiniciar triagem: autorização (D178)", () => {
  test("só admin; aluna, suporte e especialista são recusados e nada muda", async () => {
    const student = await account({ test: true });
    await withJourney(student);
    for (const who of [student, await account(), await account({ role: "support" }), await account({ role: "expert" })]) {
      await assert.rejects(reset(who, student, 2, 2), /forbidden/);
      await assert.rejects(preview(who, student), /forbidden/);
    }
    assert.equal(await count("select count(*)::int as n from public.scale_records where user_id = $1", student), 1);
  });

  test("conta fora da lista de teste não é reiniciada (nem por admin)", async () => {
    const admin = await account({ role: "admin" });
    const real = await account();
    await withJourney(real);
    const p = await preview(admin, real);
    assert.equal(p.is_test_account, false);
    await assert.rejects(reset(admin, real, Number(p.triage_revision), Number(p.record_revision)), /not_test_account/);
    assert.equal(await count("select count(*)::int as n from public.scale_records where user_id = $1", real), 1);
  });

  test("a aluna não se coloca na lista de teste nem lê o arquivo", async () => {
    const student = await account();
    await assert.rejects(asUser(db, student, (tx) => tx.query("insert into public.scale_test_accounts (user_id, label, granted_by) values ($1, 'x', 'eu mesma')", [student])));
    await assert.rejects(asUser(db, student, (tx) => tx.query("select * from public.scale_journey_archive")));
  });
});

describe("Reiniciar triagem: o que muda e o que fica", () => {
  test("arquiva, reinicia e preserva conta, compra, papéis, grupo, plano antigo, histórico e Nina", async () => {
    const admin = await account({ role: "admin" });
    const student = await account({ test: true });
    await db.query("insert into public.scale_rollout (user_id, cohort, granted_by) values ($1, 'homologacao', 'teste')", [student]);
    await db.query("insert into public.onboarding_submissions (user_id, answers, onboarding_version, status, completed_at) values ($1, $2::jsonb, 1, 'completed', now())", [student, JSON.stringify(EXAMPLE_PROFILES[0].profile)]);
    await db.query("insert into public.user_plan_snapshots (user_id, revision, engine_version, onboarding_version, answers, task_ids, plan) values ($1, 1, 'v1', 1, '{}', '{t-a}', '{\"stages\":[]}')", [student]);
    await db.query("insert into public.user_task_progress (user_id, task_id, status, completed_at) values ($1, 't-a', 'completed', now())", [student]);
    await db.query("insert into public.support_conversations (user_id, owner_label) values ($1, 'Aluna Teste')", [student]);
    await withJourney(student);
    const keep = async () => ({
      nina: await count("select count(*)::int as n from public.support_conversations where user_id = $1", student),
      ent: await count("select count(*)::int as n from public.purchase_entitlements where user_id = $1 and access_state = 'active'", student),
      roll: await count("select count(*)::int as n from public.scale_rollout where user_id = $1 and enabled", student),
      old: await count("select count(*)::int as n from public.user_plan_snapshots where user_id = $1 and is_active", student),
      prog: await count("select count(*)::int as n from public.user_task_progress where user_id = $1", student),
      sub: await count("select count(*)::int as n from public.onboarding_submissions where user_id = $1", student),
      hist: await count("select count(*)::int as n from public.scale_plan_history where user_id = $1", student),
      auth: await count("select count(*)::int as n from auth.users where id = $1", student),
    });
    const before_ = await keep();

    const p = await preview(admin, student);
    assert.equal(p.is_test_account, true);
    assert.equal(p.has_record, true);
    assert.equal(p.has_old_plan, true);
    assert.equal(p.triage_status, "completed");
    const out = await reset(admin, student, Number(p.triage_revision), Number(p.record_revision));
    assert.ok(Number(out.archive_id) > 0);

    assert.deepEqual(await keep(), before_, "nada fora da jornada SCALE mudou");
    assert.equal(await count("select count(*)::int as n from public.scale_records where user_id = $1", student), 0, "sem plano SCALE");
    assert.equal(await count("select count(*)::int as n from public.scale_team_answers where user_id = $1", student), 0, "perguntas 3–6 reiniciadas");
    const t = (await db.query<{ status: string; answers: object; videos: object; cursor: string; privacy_version: string | null; revision: number; record_revision_floor: number }>("select * from public.scale_triage where user_id = $1", [student])).rows[0];
    assert.equal(t.status, "draft");
    assert.deepEqual(t.answers, {});
    assert.deepEqual(t.videos, {});
    assert.equal(t.cursor, "video_boas_vindas");
    assert.equal(t.privacy_version, null, "ciência do aviso será pedida de novo");
    assert.equal(t.revision, Number(p.triage_revision) + 1, "a revisão só cresce");
    assert.equal(t.record_revision_floor, Number(p.record_revision));

    const a = (await db.query<{ triage: { answers: object }; team: object; record: { revision: number } }>("select * from public.scale_journey_archive where id = $1", [out.archive_id])).rows[0];
    assert.ok(Object.keys(a.triage.answers).length > 0, "respostas arquivadas");
    assert.ok(a.team && Object.keys(a.team).length > 0, "perguntas 3–6 arquivadas (só por SQL)");
    assert.equal(a.record.revision, Number(p.record_revision), "plano arquivado");
    const audit = await count("select count(*)::int as n from public.admin_audit_log where target_user_id = $1 and action = 'scale.reset'", student);
    assert.equal(audit, 1);
  });

  test("repetir com a mesma prévia não reinicia de novo (sem arquivo duplicado)", async () => {
    const admin = await account({ role: "admin" });
    const student = await account({ test: true });
    await withJourney(student);
    const p = await preview(admin, student);
    await reset(admin, student, Number(p.triage_revision), Number(p.record_revision));
    await assert.rejects(reset(admin, student, Number(p.triage_revision), Number(p.record_revision)), /revision_conflict/);
    assert.equal(await count("select count(*)::int as n from public.scale_journey_archive where user_id = $1", student), 1);
  });

  test("duas equipes ao mesmo tempo: uma reinicia, a outra recebe conflito", async () => {
    const a1 = await account({ role: "admin" });
    const a2 = await account({ role: "admin" });
    const student = await account({ test: true });
    await withJourney(student);
    const p = await preview(a1, student);
    const results = await Promise.allSettled([
      reset(a1, student, Number(p.triage_revision), Number(p.record_revision)),
      reset(a2, student, Number(p.triage_revision), Number(p.record_revision)),
    ]);
    assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
    assert.equal(results.filter((r) => r.status === "rejected").length, 1);
    assert.equal(await count("select count(*)::int as n from public.scale_journey_archive where user_id = $1", student), 1);
  });

  test("conta sem nada para reiniciar: recusa sem gravar", async () => {
    const admin = await account({ role: "admin" });
    const student = await account({ test: true });
    await assert.rejects(reset(admin, student, 0, 0), /nothing_to_reset/);
    assert.equal(await count("select count(*)::int as n from public.scale_journey_archive where user_id = $1", student), 0);
  });

  test("outra aluna não é afetada", async () => {
    const admin = await account({ role: "admin" });
    const student = await account({ test: true });
    const other = await account();
    await withJourney(student);
    await withJourney(other);
    const before_ = (await db.query("select revision, progress from public.scale_records where user_id = $1", [other])).rows[0];
    const p = await preview(admin, student);
    await reset(admin, student, Number(p.triage_revision), Number(p.record_revision));
    assert.deepEqual((await db.query("select revision, progress from public.scale_records where user_id = $1", [other])).rows[0], before_);
  });
});

describe("Reiniciar triagem: aparelhos e reinício completo", () => {
  test("a conta volta ao início do primeiro acesso e refaz tudo; aparelho antigo nunca restaura a jornada anterior", async () => {
    const admin = await account({ role: "admin" });
    const student = await account({ test: true });
    const old = await withJourney(student);
    const oldState = await loadScaleState(rpc(), student);
    const oldTriageRev = oldState.triage!.revision;
    const oldRecordRev = oldState.recordRevision;

    const p = await preview(admin, student);
    await reset(admin, student, Number(p.triage_revision), Number(p.record_revision));

    // Aparelho B (novo acesso): primeiro acesso do zero.
    const fresh = await loadScaleState(rpc(), student);
    const boot = bootFromState(fresh);
    assert.ok(boot.mode === "persistido");
    assert.equal(boot.record, null);
    assert.equal(boot.triage?.cursor, "video_boas_vindas", "começa no vídeo de boas-vindas");
    assert.equal(boot.triage?.consent, null, "aviso de dados de novo");
    assert.deepEqual(boot.triage?.answers, {});
    assert.ok(boot.resetMark > 0, "marca de reinício para a aba antiga descartar o que tem");
    const facts = { viewer: "member" as const, scale: "persistido" as const, hasOldProfile: false, hasOldPlan: false, scaleTriage: "rascunho" as const, scaleRecord: false };
    assert.deepEqual(decideEntry("inicio", facts), { kind: "ir", to: "/primeiro-acesso" });

    // Aparelho A (antigo) tenta gravar o rascunho da jornada anterior: conflito, nada sobrescrito.
    const stale = await draft(student, oldTriageRev);
    assert.equal(stale.ok, false);
    // Aparelho A tenta “Já fiz” sem plano: recusado.
    const noPlan = await runScaleCommand(rpc(), student, { type: "progress", action: { type: "concluir", taskId: old.taskId } }, NOW, new Set(), oldRecordRev);
    assert.equal(noPlan.ok, false);

    // Aparelho B refaz a triagem e gera o plano novo.
    const b1 = await draft(student, fresh.triage!.revision);
    assert.ok(b1.ok, "aparelho B grava");
    const g = await generateFromStoredDraft(rpc(), student, NOW);
    assert.ok(g.ok, "plano novo gerado");
    const now_ = await loadScaleState(rpc(), student);
    assert.ok(now_.recordRevision > oldRecordRev, "o plano novo começa acima de qualquer revisão antiga");
    assert.equal(now_.recordBase, oldRecordRev);
    assert.equal(now_.record?.progress && Object.keys((now_.record.progress as { tasks?: object }).tasks ?? {}).length, 0, "progresso antigo não volta");

    // Aparelho A (revisão antiga) tenta marcar tarefa no plano novo: recusado com o estado atual.
    const staleCmd = await runScaleCommand(rpc(), student, { type: "progress", action: { type: "concluir", taskId: old.taskId } }, NOW, new Set(), oldRecordRev);
    assert.equal(staleCmd.ok, false);
    assert.equal(!staleCmd.ok && staleCmd.message, STALE_DEVICE_NOTICE);
    // Código anterior (sem revisão conhecida) também é recusado depois de um reinício.
    const legacyClient = await runScaleCommand(rpc(), student, { type: "progress", action: { type: "concluir", taskId: old.taskId } }, NOW, new Set());
    assert.equal(legacyClient.ok, false);
    // Aparelho B (conhece o plano novo) grava normalmente.
    const ok = await runScaleCommand(rpc(), student, { type: "progress", action: { type: "concluir", taskId: old.taskId } }, NOW, new Set(), now_.recordRevision);
    assert.ok(ok.ok, "aparelho atualizado continua funcionando");

    assert.equal(await count("select count(*)::int as n from public.scale_plan_history where user_id = $1", student), 2, "histórico com os dois planos");
  });

  test("conta nunca reiniciada: comportamento de antes (revisão conhecida opcional)", async () => {
    const student = await account();
    const j = await withJourney(student);
    const st = await loadScaleState(rpc(), student);
    assert.equal(st.recordBase, 0);
    const r = await runScaleCommand(rpc(), student, { type: "progress", action: { type: "reabrir", taskId: j.taskId } }, NOW, new Set());
    assert.ok(r.ok);
  });
});

describe("Reiniciar triagem: ordem de publicação", () => {
  test("código novo funciona num banco SEM a migration de reinício (só 20261208120000), como produção antes do passo 🔒", async () => {
    const old = await createTestDb((f) => !f.startsWith("20261210120000"));
    const r = rpcOf(old);
    const email = "ordem@example.com";
    const uid = await createAuthUser(old, email);
    await grantEntitlement(old, uid, "o-ordem", email);
    const d = parseDraft({ answers: SCENARIOS.C_aprovada_sem_vendas, setup: EMPTY_ACCOUNT_SETUP, videos: { boas_vindas: "assistido", tribo: "assistido" }, cursor: "revisao", privacyAccepted: true });
    assert.ok(d);
    assert.ok((await saveTriageDraft(r, uid, 0, d, NOW)).ok);
    assert.ok((await generateFromStoredDraft(r, uid, NOW)).ok);
    const st = await loadScaleState(r, uid);
    assert.equal(st.recordBase, 0, "sem a coluna: base 0");
    const boot = bootFromState(st);
    assert.ok(boot.mode === "persistido" && boot.resetMark === 0);
    const plan = buildScalePlan(st.record!.input, st.record!.progress, { now: NOW });
    const taskId = Object.entries(plan.tasks).find(([id, t]) => t.state === "disponivel" && id !== B28_CONFIRM)![0];
    assert.ok((await runScaleCommand(r, uid, { type: "progress", action: { type: "concluir", taskId } }, NOW, new Set(), st.recordRevision)).ok);
    assert.ok((await runScaleCommand(r, uid, { type: "progress", action: { type: "reabrir", taskId } }, NOW, new Set())).ok, "cliente antigo (sem revisão) também");
    await old.close();
  });
});
