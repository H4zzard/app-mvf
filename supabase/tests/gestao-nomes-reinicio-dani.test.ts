/**
 * Gestão (D190) — migration `20261217120000_gestao_nomes_e_reinicio_dani.sql`, contra Postgres com TODAS as
 * migrations (PGlite). Nome das alunas de fontes reais (nunca do e-mail), busca por nome/e-mail antes da
 * paginação, e “Reiniciar jornada da Dani” (só admin, arquivo, auditoria, revisão, aparelho antigo recusado).
 * Dados fictícios.
 */
import { before, describe, test } from "node:test";
import assert from "node:assert/strict";
import type { PGlite } from "@electric-sql/pglite";
import { asAnon, asUser, createAuthUser, createTestDb, expectError, grantEntitlement } from "./pg-harness.ts";
import { ackDaniPrivacy, loadDaniState, runDaniCommand, type DaniRpc } from "../../src/lib/jornada-dani/db-store.ts";
import { hasPrivacyAck } from "../../src/lib/jornada-dani/registro.ts";
import type { ApplyContext } from "../../src/lib/jornada-dani/registro.ts";
import { toDaniResetPreview, toStudentDetail, toStudentRows, NAME_PENDING } from "../../src/lib/admin/gestao-real.ts";

let db: PGlite;
const ids: Record<string, string> = {};

type Row = { user_id: string; email: string; display_name: string | null; name_source: string | null; dani: { plan: boolean; resets: number } | null };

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
const ctx: () => ApplyContext = () => ({ now: "2026-12-12T10:00:00.000Z", durationSec: () => 600 });

const list = (actor: string, search = "", limit = 100, offset = 0) =>
  asUser(db, actor, async (tx) => (await tx.query<{ l: Row[] }>("select public.scale_admin_accounts($1, 'todas', $2, $3) as l", [search, limit, offset])).rows[0].l);
const detail = (actor: string, student: string) =>
  asUser(db, actor, async (tx) => (await tx.query<{ d: unknown }>("select public.scale_admin_detail($1, false) as d", [student])).rows[0].d);
const preview = (actor: string, student: string) =>
  asUser(db, actor, async (tx) => (await tx.query<{ p: Record<string, unknown> }>("select public.dani_admin_reset_preview($1) as p", [student])).rows[0].p);
const reset = (actor: string, student: string, revision: number, reason: string) =>
  asUser(db, actor, async (tx) => (await tx.query<{ r: { archive_id: number; revision: number; resets: number } }>("select public.dani_admin_reset($1, $2, $3) as r", [student, revision, reason])).rows[0].r);

before(async () => {
  db = await createTestDb();
  const mk = async (key: string) => {
    ids[key] = await createAuthUser(db, `${key}@example.com`);
    await grantEntitlement(db, ids[key], `pedido-${key}`, `${key}@example.com`);
  };
  for (const k of ["jornada", "triagem", "perfil", "questionario", "metadados", "semnome", "todas"]) await mk(k);
  ids.admin = await createAuthUser(db, "admin.d190@example.com");
  ids.suporte = await createAuthUser(db, "suporte.d190@example.com");
  await db.query("insert into public.user_roles (user_id, role, granted_by) values ($1, 'admin', 'teste'), ($2, 'support', 'teste')", [ids.admin, ids.suporte]);

  // Fontes do nome (cada conta com UMA fonte), e uma conta com todas (vale a ordem).
  await db.query("insert into public.dani_journeys (user_id, quiz_version, answers, revision) values ($1, 'dani-1', '{\"1\":\"  Joana   Quiz \"}', 1)", [ids.jornada]);
  await db.query("insert into public.scale_triage (user_id, status, triage_version, answers, revision) values ($1, 'draft', 'triagem-1', '{\"nome\":\"Tati Triagem\"}', 1)", [ids.triagem]);
  await db.query("update public.profiles set display_name = 'Paula Perfil' where user_id = $1", [ids.perfil]);
  await db.query("insert into public.onboarding_submissions (user_id, answers, onboarding_version, status) values ($1, '{\"preferredName\":\"Quitéria\"}', 1, 'completed')", [ids.questionario]);
  await db.query("update auth.users set raw_user_meta_data = '{\"full_name\":\"Mel Metadados\"}' where id = $1", [ids.metadados]);
  await db.query("insert into public.dani_journeys (user_id, quiz_version, answers, revision) values ($1, 'dani-1', '{\"1\":\"Dani Primeiro\"}', 1)", [ids.todas]);
  await db.query("update public.profiles set display_name = 'Outro Nome' where user_id = $1", [ids.todas]);
  await db.query("insert into public.onboarding_submissions (user_id, answers, onboarding_version, status) values ($1, '{\"preferredName\":\"Mais Outro\"}', 1, 'completed')", [ids.todas]);
});

describe("Gestão: nome das alunas (D190)", () => {
  test("nome de cada fonte real, na ordem jornada → triagem → perfil → questionário → conta", async () => {
    const rows = await list(ids.admin);
    const by = (k: string) => rows.find((r) => r.user_id === ids[k]);
    assert.deepEqual([by("jornada")?.display_name, by("jornada")?.name_source], ["Joana Quiz", "jornada"]);
    assert.deepEqual([by("triagem")?.display_name, by("triagem")?.name_source], ["Tati Triagem", "triagem"]);
    assert.deepEqual([by("perfil")?.display_name, by("perfil")?.name_source], ["Paula Perfil", "perfil"]);
    assert.deepEqual([by("questionario")?.display_name, by("questionario")?.name_source], ["Quitéria", "questionario"]);
    assert.deepEqual([by("metadados")?.display_name, by("metadados")?.name_source], ["Mel Metadados", "conta"]);
    assert.deepEqual([by("todas")?.display_name, by("todas")?.name_source], ["Dani Primeiro", "jornada"]);
  });

  test("sem nome em nenhuma fonte: nunca deriva do e-mail; a tela mostra o e-mail + “nome ainda não informado”", async () => {
    const rows = await list(ids.admin);
    const r = rows.find((x) => x.user_id === ids.semnome);
    assert.equal(r?.display_name, null);
    assert.equal(r?.name_source, null);
    const [row] = toStudentRows([r]);
    assert.equal(row.name, null);
    assert.equal(NAME_PENDING, "nome ainda não informado");
    for (const x of rows) if (x.display_name) assert.ok(!x.email.startsWith(`${x.display_name.toLowerCase()}@`), "nome nunca é o prefixo do e-mail");
  });

  test("busca por nome (completo ou parte) e por e-mail (completo ou parte), antes da paginação, sem duplicar", async () => {
    assert.deepEqual((await list(ids.admin, "joana quiz")).map((r) => r.user_id), [ids.jornada]);
    assert.deepEqual((await list(ids.admin, "quit")).map((r) => r.user_id), [ids.questionario]);
    assert.deepEqual((await list(ids.admin, "metadados@example.com")).map((r) => r.user_id), [ids.metadados]);
    assert.deepEqual((await list(ids.admin, "semno")).map((r) => r.user_id), [ids.semnome]);
    // Paginação de 1 em 1: a conta buscada aparece na primeira página, mesmo sendo antiga.
    assert.deepEqual((await list(ids.admin, "paula", 1, 0)).map((r) => r.user_id), [ids.perfil]);
    const all = await list(ids.admin);
    assert.equal(new Set(all.map((r) => r.user_id)).size, all.length, "uma linha por conta");
  });

  test("detalhe traz o mesmo nome e a fonte; jornada da Dani aparece na lista", async () => {
    const d = toStudentDetail(await detail(ids.suporte, ids.jornada), "2026-12-12T10:00:00.000Z", "x");
    assert.equal(d?.name, "Joana Quiz");
    assert.equal(d?.nameSource, "jornada");
    const sem = toStudentDetail(await detail(ids.suporte, ids.semnome), "2026-12-12T10:00:00.000Z", "x");
    assert.equal(sem?.name, null);
    const row = (await list(ids.admin)).find((r) => r.user_id === ids.jornada);
    assert.deepEqual(row?.dani, { plan: false, resets: 0 });
  });
});

describe("Reiniciar jornada da Dani (D190)", () => {
  test("só admin: suporte, aluna e anônimo são recusados (prévia e execução)", async () => {
    assert.match(await expectError(preview(ids.suporte, ids.jornada)), /forbidden/);
    assert.match(await expectError(reset(ids.suporte, ids.jornada, 1, "motivo de teste")), /forbidden/);
    assert.match(await expectError(reset(ids.jornada, ids.jornada, 1, "motivo de teste")), /forbidden/);
    assert.match(
      await expectError(asAnon(db, (tx) => tx.query("select public.dani_admin_reset($1, 1, 'motivo')", [ids.jornada]))),
      /permission denied|not_authenticated/,
    );
    assert.match(await expectError(asAnon(db, (tx) => tx.query("select * from public.dani_journey_archive"))), /permission denied/);
  });

  test("sem jornada: prévia informa (revisão 0); revisão diferente da prévia é recusada (D196 permite reiniciar com a revisão 0)", async () => {
    const p = toDaniResetPreview(await preview(ids.admin, ids.semnome));
    assert.equal(p?.exists, false);
    assert.equal(p?.revision, 0);
    assert.match(await expectError(reset(ids.admin, ids.semnome, 1, "motivo de teste")), /revision_conflict/);
  });

  test("motivo obrigatório (3 a 200) e revisão da prévia (clique duplo / aba velha não reiniciam duas vezes)", async () => {
    assert.match(await expectError(reset(ids.admin, ids.jornada, 1, "  ")), /invalid_payload/);
    assert.match(await expectError(reset(ids.admin, ids.jornada, 1, "x".repeat(201))), /invalid_payload/);
    assert.match(await expectError(reset(ids.admin, ids.jornada, 99, "motivo de teste")), /revision_conflict/);
  });

  test("arquiva ANTES de limpar, limpa a jornada e as respostas da equipe, audita, e preserva o resto", async () => {
    const rpc = rpcOf(db);
    const uid = ids.todas;
    await db.query("insert into public.dani_team_answers (user_id, quiz_version, answers) values ($1, 'dani-1', '{\"3\":\"(11) 90000-0000\"}')", [uid]);
    const before = await preview(ids.admin, uid);
    assert.equal(before.exists, true);
    assert.equal(before.team, true);
    const r = await reset(ids.admin, uid, Number(before.revision), "Pedido da aluna para refazer o quiz");
    assert.equal(r.resets, 1);
    assert.equal(r.revision, Number(before.revision) + 1);

    const arch = await db.query<{ journey: { answers: Record<string, string>; reset_count: number }; team: Record<string, string>; reason: string; actor: string }>(
      "select journey, team, reason, actor from public.dani_journey_archive where id = $1",
      [r.archive_id],
    );
    assert.equal(arch.rows[0].journey.answers["1"], "Dani Primeiro");
    assert.equal(arch.rows[0].team["3"], "(11) 90000-0000");
    assert.equal(arch.rows[0].reason, "Pedido da aluna para refazer o quiz");
    assert.equal(arch.rows[0].actor, ids.admin);

    const state = await loadDaniState(rpc, uid);
    assert.deepEqual(state.answers, {});
    assert.equal(state.generation.status, "ociosa");
    assert.equal(state.cursor, 1);
    assert.equal(state.resets, 1);
    assert.equal((await db.query("select 1 from public.dani_team_answers where user_id = $1", [uid])).rows.length, 0);
    // Acesso e perfil intactos.
    assert.equal((await db.query("select 1 from public.purchase_entitlements where user_id = $1", [uid])).rows.length, 1);
    assert.equal((await db.query<{ display_name: string }>("select display_name from public.profiles where user_id = $1", [uid])).rows[0].display_name, "Outro Nome");

    const audit = await db.query<{ details: { archive_id: number; reason: string } }>("select details from public.admin_audit_log where action = 'dani.reset' and target_user_id = $1", [uid]);
    assert.equal(audit.rows.length, 1);
    assert.equal(audit.rows[0].details.archive_id, r.archive_id);

    // A mesma revisão da prévia não reinicia de novo.
    assert.match(await expectError(reset(ids.admin, uid, Number(before.revision), "Pedido da aluna para refazer o quiz")), /revision_conflict/);
    // Depois do reinício, o nome cai para a próxima fonte (perfil).
    const row = (await list(ids.admin)).find((x) => x.user_id === uid);
    assert.deepEqual([row?.display_name, row?.name_source], ["Outro Nome", "perfil"]);
  });

  test("aba/aparelho aberto antes do reinício é recusado; a tela nova grava normalmente", async () => {
    const rpc = rpcOf(db);
    const uid = ids.jornada;
    const p = await preview(ids.admin, uid);
    await reset(ids.admin, uid, Number(p.revision), "Validação com conta de teste");
    const stale = await runDaniCommand(rpc, uid, { type: "salvar-respostas", answers: { 1: "Velha" }, cursor: 2 }, ctx, 0);
    assert.deepEqual(stale, { ok: false, code: "reiniciada" });
    assert.deepEqual((await loadDaniState(rpc, uid)).answers, {}, "nada da aba velha foi gravado");
    const fresh = await runDaniCommand(rpc, uid, { type: "salvar-respostas", answers: { 1: "Nova" }, cursor: 2 }, ctx, 1);
    assert.equal(fresh.ok, true);
    assert.equal((await loadDaniState(rpc, uid)).answers["1"], "Nova");
  });

  test("nunca em massa: assinatura recebe UMA conta; nenhuma função de reinício sem aluno", async () => {
    const fns = await db.query<{ sig: string }>(
      "select p.oid::regprocedure::text as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname like 'dani_admin_reset%'",
    );
    assert.deepEqual(fns.rows.map((r) => r.sig).sort(), ["dani_admin_reset(uuid,integer,text)", "dani_admin_reset_preview(uuid)"]);
  });
});

describe("Ciência do aviso de dados da jornada (D190)", () => {
  test("grava versão + hora do servidor sem tocar nas respostas; idempotente; versão nova pede de novo", async () => {
    const rpc = rpcOf(db);
    const uid = ids.perfil;
    assert.equal((await loadDaniState(rpc, uid)).privacy, null);
    const r = await ackDaniPrivacy(rpc, uid, "dani-aviso-1");
    assert.equal(r.ok, true);
    const s1 = await loadDaniState(rpc, uid);
    assert.equal(s1.privacy?.version, "dani-aviso-1");
    assert.ok(hasPrivacyAck(s1, "dani-aviso-1"));
    assert.ok(!hasPrivacyAck(s1, "dani-aviso-2"), "texto novo = nova ciência");
    assert.deepEqual(s1.answers, {});
    const again = await ackDaniPrivacy(rpc, uid, "dani-aviso-1");
    assert.equal(again.ok && again.state.revision, s1.revision, "repetir não grava de novo");
  });

  test("só o servidor: aluna e anônimo não chamam a função; sem acesso ativo é recusado", async () => {
    assert.match(await expectError(asUser(db, ids.perfil, (tx) => tx.query("select public.dani_ack_privacy($1, 'dani-aviso-1', 'dani-1')", [ids.perfil]))), /permission denied/);
    assert.match(await expectError(asAnon(db, (tx) => tx.query("select public.dani_ack_privacy($1, 'dani-aviso-1', 'dani-1')", [ids.perfil]))), /permission denied/);
    const sem = await createAuthUser(db, "sem.acesso.d190@example.com");
    assert.match(await expectError(ackDaniPrivacy(rpcOf(db), sem, "dani-aviso-1")), /forbidden/);
  });

  test("reinício pela Gestão limpa a ciência (é pedida de novo) e a aba antiga não confirma por cima", async () => {
    const rpc = rpcOf(db);
    const uid = ids.perfil;
    const p = await preview(ids.admin, uid);
    await reset(ids.admin, uid, Number(p.revision), "Teste do aviso");
    const s = await loadDaniState(rpc, uid);
    assert.equal(s.privacy, null);
    assert.deepEqual(await ackDaniPrivacy(rpc, uid, "dani-aviso-1", 0), { ok: false, code: "reiniciada" });
    assert.equal((await ackDaniPrivacy(rpc, uid, "dani-aviso-1", 1)).ok, true);
  });
});
