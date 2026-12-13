/**
 * MVF SCALE — persistência (migration 20261208120000). Postgres real (PGlite) com todas as migrations.
 * Dados fictícios. A aluna não acessa as tabelas pela API; só o servidor (service_role) grava.
 */
import { before, describe, test } from "node:test";
import assert from "node:assert/strict";
import type { PGlite, Transaction } from "@electric-sql/pglite";
import { asAnon, asUser, createAuthUser, createTestDb, expectError, grantEntitlement, migrationSql } from "./pg-harness.ts";

let db: PGlite;
let ana: string; // compradora ativa
let bia: string; // compradora ativa
let cris: string; // conta sem compra
let suporte: string; // equipe: suporte
let adm: string; // equipe: admin

const asService = <T>(fn: (tx: Transaction) => Promise<T>) =>
  db.transaction(async (tx) => {
    await tx.exec("set local role service_role");
    return fn(tx);
  });

const draft = (tx: Transaction, uid: string, rev: number, answers: object = { q7: "sim" }, team: object = {}, ack: string | null = null) =>
  tx.query<{ r: number }>(
    "select public.scale_save_draft($1, $2, 'triagem-1', $3, '{}'::jsonb, $4, '{}'::jsonb, 'revisao', $5, $6) as r",
    [uid, rev, answers, team, ack ? "aviso-1" : null, ack],
  );

const saveRecord = (tx: Transaction, uid: string, rev: number, kind: "plano" | "estado", progress: object = {}, journey = "0a1b2c3d") =>
  tx.query<{ r: number }>(
    "select public.scale_save_record($1, $2, $3, $4, 'motor-1', 'metodo-1', 'triagem-1', '{\"q7\":\"sim\"}'::jsonb, $5, '{}'::jsonb) as r",
    [uid, rev, kind, journey, progress],
  );

before(async () => {
  db = await createTestDb();
  ana = await createAuthUser(db, "ana.scale@example.com");
  bia = await createAuthUser(db, "bia.scale@example.com");
  cris = await createAuthUser(db, "cris.scale@example.com");
  suporte = await createAuthUser(db, "suporte.scale@example.com");
  adm = await createAuthUser(db, "admin.scale@example.com");
  await db.query("insert into public.user_roles (user_id, role, granted_by) values ($1, 'support', 'teste'), ($2, 'admin', 'teste')", [suporte, adm]);
  await grantEntitlement(db, ana, "order-scale-a", "ana.scale@example.com");
  await grantEntitlement(db, bia, "order-scale-b", "bia.scale@example.com");
});

describe("SCALE: migration", () => {
  test("é idempotente e expõe a versão do schema", async () => {
    await db.exec(migrationSql());
    const v = await asService((tx) => tx.query<{ v: number }>("select public.scale_schema_version() as v"));
    assert.equal(v.rows[0].v, 1);
  });

  test("RLS ligada em todas as tabelas novas", async () => {
    const r = await db.query<{ relname: string; relrowsecurity: boolean }>(
      "select relname, relrowsecurity from pg_class where relname in ('scale_triage','scale_team_answers','scale_records','scale_plan_history','scale_rollout')",
    );
    assert.equal(r.rows.length, 5);
    for (const row of r.rows) assert.equal(row.relrowsecurity, true, row.relname);
  });

  test("nenhuma política permissiva (RLS nega tudo para a API)", async () => {
    const r = await db.query("select * from pg_policies where tablename like 'scale_%'");
    assert.equal(r.rows.length, 0);
  });

  test("funções SCALE são security definer com search_path fixo", async () => {
    const r = await db.query<{ proname: string; prosecdef: boolean; proconfig: string[] | null }>(
      "select proname, prosecdef, proconfig from pg_proc where proname like 'scale\\_%' and pronamespace = 'public'::regnamespace",
    );
    assert.ok(r.rows.length >= 6);
    for (const f of r.rows) {
      assert.ok((f.proconfig ?? []).some((c) => c === "search_path=\"\"" || c === "search_path=''" || c === "search_path="), `${f.proname} sem search_path`);
      if (f.proname !== "scale_schema_version") assert.equal(f.prosecdef, true, f.proname);
    }
  });
});

describe("SCALE: a aluna e o anônimo não acessam pela API", () => {
  for (const table of ["scale_triage", "scale_team_answers", "scale_records", "scale_plan_history", "scale_rollout"]) {
    test(`authenticated não lê nem escreve ${table}`, async () => {
      assert.match(await expectError(asUser(db, ana, (tx) => tx.query(`select * from public.${table}`))), /permission denied/);
      assert.match(
        await expectError(asUser(db, ana, (tx) => tx.query(`delete from public.${table} where user_id = $1`, [ana]))),
        /permission denied/,
      );
    });
  }

  for (const fn of [
    ["scale_load", "select public.scale_load($1)"],
    ["scale_save_draft", "select public.scale_save_draft($1, 0, 'x', '{}', '{}', '{}', '{}', 'revisao', null, null)"],
    ["scale_save_record", "select public.scale_save_record($1, 0, 'plano', '0a1b2c3d', 'm', 'm', 't', '{}', '{}', '{}')"],
    ["scale_set_generation", "select public.scale_set_generation($1, '{\"status\":\"falhou\"}')"],
  ] as const) {
    test(`${fn[0]} não é executável por authenticated nem anon`, async () => {
      assert.match(await expectError(asUser(db, ana, (tx) => tx.query(fn[1], [ana]))), /permission denied/);
      assert.match(await expectError(asAnon(db, (tx) => tx.query(fn[1], [ana]))), /permission denied/);
    });
  }

  test("gestão: aluna e anônimo não listam nem abrem detalhe (o banco confere o papel)", async () => {
    assert.match(await expectError(asUser(db, ana, (tx) => tx.query("select public.scale_admin_list('', 20, 0)"))), /forbidden/);
    assert.match(await expectError(asUser(db, ana, (tx) => tx.query("select public.scale_admin_detail($1, false)", [bia]))), /forbidden/);
    assert.match(await expectError(asAnon(db, (tx) => tx.query("select public.scale_admin_list('', 20, 0)"))), /permission denied/);
  });

  test("a aluna não se coloca no grupo de ativação", async () => {
    const msg = await expectError(
      asUser(db, ana, (tx) => tx.query("insert into public.scale_rollout (user_id, cohort, granted_by) values ($1, 'homolog', 'eu')", [ana])),
    );
    assert.match(msg, /permission denied/);
  });
});

describe("SCALE: matrícula obrigatória", () => {
  test("conta sem compra ativa não grava rascunho nem plano", async () => {
    assert.match(await expectError(asService((tx) => draft(tx, cris, 0))), /forbidden/);
    assert.match(await expectError(asService((tx) => saveRecord(tx, cris, 0, "plano"))), /forbidden/);
  });

  test("usuário nulo é recusado", async () => {
    const msg = await expectError(
      asService((tx) => tx.query("select public.scale_save_draft(null, 0, 'x', '{}', '{}', '{}', '{}', 'revisao', null, null)")),
    );
    assert.match(msg, /not_authenticated/);
  });

  test("acesso revogado (reembolso) bloqueia novas gravações", async () => {
    const dani = await createAuthUser(db, "dani.scale@example.com");
    await grantEntitlement(db, dani, "order-scale-d", "dani.scale@example.com");
    await asService((tx) => draft(tx, dani, 0));
    await db.query("update public.purchase_entitlements set access_state = 'revoked' where order_id = 'order-scale-d'");
    assert.match(await expectError(asService((tx) => draft(tx, dani, 1))), /forbidden/);
  });
});

describe("SCALE: rascunho da triagem", () => {
  test("grava, incrementa a revisão e separa os dados da equipe", async () => {
    const r1 = await asService((tx) => draft(tx, ana, 0, { q7: "sim" }, { q3: "(00) 00000-0000" }));
    assert.equal(r1.rows[0].r, 1);
    const r2 = await asService((tx) => draft(tx, ana, 1, { q7: "sim", q8: "nao" }, { q3: "(00) 00000-0000" }, "2026-12-08T10:00:00Z"));
    assert.equal(r2.rows[0].r, 2);
    const loaded = await asService((tx) => tx.query<{ s: { triage: { answers: object; revision: number; privacy_version: string }; team: object } }>("select public.scale_load($1) as s", [ana]));
    const s = loaded.rows[0].s;
    assert.deepEqual(s.triage.answers, { q7: "sim", q8: "nao" });
    assert.equal(s.triage.revision, 2);
    assert.equal(s.triage.privacy_version, "aviso-1");
    assert.deepEqual(s.team, { q3: "(00) 00000-0000" });
    assert.ok(!("q3" in s.triage.answers), "pergunta da equipe nunca fica com as respostas do motor");
  });

  test("rascunho posterior não apaga a ciência do aviso", async () => {
    await asService((tx) => draft(tx, ana, 2, { q7: "sim" }));
    const s = (await asService((tx) => tx.query<{ s: { triage: { privacy_ack_at: string | null } } }>("select public.scale_load($1) as s", [ana]))).rows[0].s;
    assert.ok(s.triage.privacy_ack_at);
  });

  test("revisão desatualizada (outro aparelho) é recusada: nada se perde em silêncio", async () => {
    const msg = await expectError(asService((tx) => draft(tx, ana, 1, { q7: "nao" })));
    assert.match(msg, /revision_conflict/);
    const s = (await asService((tx) => tx.query<{ s: { triage: { answers: { q7: string } } } }>("select public.scale_load($1) as s", [ana]))).rows[0].s;
    assert.equal(s.triage.answers.q7, "sim");
  });

  test("primeira gravação simultânea em dois aparelhos: uma vence, a outra recebe conflito", async () => {
    const eva = await createAuthUser(db, "eva.scale@example.com");
    await grantEntitlement(db, eva, "order-scale-e", "eva.scale@example.com");
    await asService((tx) => draft(tx, eva, 0));
    assert.match(await expectError(asService((tx) => draft(tx, eva, 0))), /revision_conflict/);
  });

  test("payload que não é objeto é recusado", async () => {
    const msg = await expectError(
      asService((tx) => tx.query("select public.scale_save_draft($1, 3, 'x', '[]', '{}', '{}', '{}', 'revisao', null, null)", [ana])),
    );
    assert.match(msg, /invalid_payload/);
  });
});

describe("SCALE: plano, progresso e histórico", () => {
  test("estado sem plano é recusado (nada de progresso órfão)", async () => {
    assert.match(await expectError(asService((tx) => saveRecord(tx, ana, 0, "estado"))), /record_missing/);
  });

  test("gerar o plano grava registro, histórico e conclui a triagem numa transação", async () => {
    await asService((tx) => tx.query("select public.scale_set_generation($1, '{\"status\":\"em_andamento\"}')", [ana]));
    const r = await asService((tx) => saveRecord(tx, ana, 0, "plano"));
    assert.equal(r.rows[0].r, 1);
    const s = (await asService((tx) => tx.query<{ s: { triage: { status: string; generation: { status: string; journeyId: string } }; record: { revision: number; journey_id: string } } }>("select public.scale_load($1) as s", [ana]))).rows[0].s;
    assert.equal(s.triage.status, "completed");
    assert.equal(s.triage.generation.status, "concluida");
    assert.equal(s.triage.generation.journeyId, "0a1b2c3d");
    assert.equal(s.record.revision, 1);
    const h = await asService((tx) => tx.query("select * from public.scale_plan_history where user_id = $1", [ana]));
    assert.equal(h.rows.length, 1);
  });

  test("repetir a geração com a revisão antiga não duplica a jornada", async () => {
    assert.match(await expectError(asService((tx) => saveRecord(tx, ana, 0, "plano"))), /revision_conflict/);
    const h = await asService((tx) => tx.query("select * from public.scale_plan_history where user_id = $1", [ana]));
    assert.equal(h.rows.length, 1);
  });

  test("progresso com revisão correta grava; com revisão velha é recusado", async () => {
    const r = await asService((tx) => saveRecord(tx, ana, 1, "estado", { "t-s-b02-perfil": { status: "concluida" } }));
    assert.equal(r.rows[0].r, 2);
    assert.match(await expectError(asService((tx) => saveRecord(tx, ana, 1, "estado", {}))), /revision_conflict/);
    const s = (await asService((tx) => tx.query<{ s: { record: { progress: object } } }>("select public.scale_load($1) as s", [ana]))).rows[0].s;
    assert.deepEqual(s.record.progress, { "t-s-b02-perfil": { status: "concluida" } });
  });

  test("replanejar mantém o histórico anterior (append-only)", async () => {
    await asService((tx) => saveRecord(tx, ana, 2, "plano", { "t-s-b02-perfil": { status: "concluida" } }, "1a2b3c4d"));
    const h = await asService((tx) => tx.query<{ journey_id: string }>("select journey_id from public.scale_plan_history where user_id = $1 order by id", [ana]));
    assert.deepEqual(h.rows.map((x) => x.journey_id), ["0a1b2c3d", "1a2b3c4d"]);
  });

  test("falha numa transação não deixa meio plano gravado", async () => {
    const before = (await asService((tx) => tx.query<{ r: number }>("select revision as r from public.scale_records where user_id = $1", [ana]))).rows[0].r;
    await expectError(
      asService(async (tx) => {
        await saveRecord(tx, ana, before, "estado", { x: 1 });
        throw new Error("falha simulada depois de gravar");
      }),
    );
    const after = (await asService((tx) => tx.query<{ r: number }>("select revision as r from public.scale_records where user_id = $1", [ana]))).rows[0].r;
    assert.equal(after, before);
  });

  test("journey_id inválido é recusado pelo banco", async () => {
    const r = (await asService((tx) => tx.query<{ r: number }>("select revision as r from public.scale_records where user_id = $1", [ana]))).rows[0].r;
    assert.match(await expectError(asService((tx) => saveRecord(tx, ana, r, "plano", {}, "../../x"))), /check constraint/);
  });

  test("geração com status desconhecido é recusada", async () => {
    assert.match(
      await expectError(asService((tx) => tx.query("select public.scale_set_generation($1, '{\"status\":\"pronto\"}')", [ana]))),
      /invalid_payload/,
    );
  });
});

describe("SCALE: isolamento entre alunas", () => {
  test("gravar para uma aluna não altera a outra", async () => {
    await asService((tx) => draft(tx, bia, 0, { q7: "nao" }));
    const a = (await asService((tx) => tx.query<{ s: { triage: { answers: { q7: string } } } }>("select public.scale_load($1) as s", [ana]))).rows[0].s;
    const b = (await asService((tx) => tx.query<{ s: { triage: { answers: { q7: string } }; record: null } }>("select public.scale_load($1) as s", [bia]))).rows[0].s;
    assert.equal(a.triage.answers.q7, "sim");
    assert.equal(b.triage.answers.q7, "nao");
    assert.equal(b.record, null);
  });

  test("lista da gestão não traz respostas nem dados da equipe e escapa curingas", async () => {
    const all = (await asUser(db, suporte, (tx) => tx.query<{ l: Array<Record<string, unknown>> }>("select public.scale_admin_list('', 50, 0) as l"))).rows[0].l;
    assert.ok(all.length >= 2);
    for (const row of all) {
      assert.ok(!("answers" in row) && !("team" in row) && !("progress" in row));
    }
    const pct = (await asUser(db, suporte, (tx) => tx.query<{ l: unknown[] }>("select public.scale_admin_list('%', 50, 0) as l"))).rows[0].l;
    assert.equal(pct.length, 0, "% literal não vira curinga");
    const one = (await asUser(db, suporte, (tx) => tx.query<{ l: Array<{ email: string }> }>("select public.scale_admin_list('bia.scale', 50, 0) as l"))).rows[0].l;
    assert.deepEqual(one.map((x) => x.email), ["bia.scale@example.com"]);
  });

  test("apagar a conta apaga os dados SCALE dela (cascade) e só dela", async () => {
    const fia = await createAuthUser(db, "fia.scale@example.com");
    await grantEntitlement(db, fia, "order-scale-f", "fia.scale@example.com");
    await asService((tx) => draft(tx, fia, 0));
    await db.query("delete from public.purchase_entitlements where user_id = $1", [fia]);
    await db.query("delete from public.profiles where user_id = $1", [fia]);
    await db.query("delete from auth.users where id = $1", [fia]);
    const left = await db.query("select * from public.scale_triage where user_id = $1", [fia]);
    assert.equal(left.rows.length, 0);
    const other = await db.query("select * from public.scale_triage where user_id = $1", [ana]);
    assert.equal(other.rows.length, 1);
  });
});

describe("SCALE: gestão (detalhe e auditoria)", () => {
  test("suporte vê a jornada, sem os dados da equipe; pedir os dados da equipe é recusado", async () => {
    const d = (await asUser(db, suporte, (tx) => tx.query<{ d: { triage: { answers: object }; team: unknown; history: unknown[] } }>("select public.scale_admin_detail($1, false) as d", [ana]))).rows[0].d;
    assert.ok(d.triage.answers);
    assert.equal(d.team, null);
    assert.ok(d.history.length >= 1);
    assert.match(await expectError(asUser(db, suporte, (tx) => tx.query("select public.scale_admin_detail($1, true)", [ana]))), /forbidden/);
  });

  test("admin vê os dados da equipe, e a leitura sensível fica registrada", async () => {
    const d = (await asUser(db, adm, (tx) => tx.query<{ d: { team: object | null } }>("select public.scale_admin_detail($1, true) as d", [ana]))).rows[0].d;
    const stored = (await db.query<{ answers: object }>("select answers from public.scale_team_answers where user_id = $1", [ana])).rows[0].answers;
    assert.notEqual(d.team, null);
    assert.deepEqual(d.team, stored);
    const log = await db.query<{ action: string; actor: string }>("select action, actor from public.admin_audit_log where target_user_id = $1 order by id", [ana]);
    assert.ok(log.rows.some((r) => r.action === "scale.detail.team" && r.actor === adm));
    assert.ok(log.rows.some((r) => r.action === "scale.detail" && r.actor === suporte));
  });

  test("listar também é auditado; aluna inexistente = not_found", async () => {
    const before = (await db.query<{ n: number }>("select count(*)::int n from public.admin_audit_log where action = 'scale.list'")).rows[0].n;
    await asUser(db, suporte, (tx) => tx.query("select public.scale_admin_list('', 5, 0)"));
    const after = (await db.query<{ n: number }>("select count(*)::int n from public.admin_audit_log where action = 'scale.list'")).rows[0].n;
    assert.equal(after, before + 1);
    assert.match(await expectError(asUser(db, suporte, (tx) => tx.query("select public.scale_admin_detail('00000000-0000-0000-0000-000000000000', false)"))), /not_found/);
  });

  test("a equipe não altera o registro de auditoria", async () => {
    assert.match(await expectError(asUser(db, adm, (tx) => tx.query("delete from public.admin_audit_log"))), /permission denied/);
  });
});

describe("ordem de aplicação na homologação (docs/SCALE_HOMOLOGACAO.md)", () => {
  // Publicado hoje (CLAUDE.md): base, suporte e complemento da Nina. As duas propostas locais
  // (histórico privado, plano só por função) podem vir depois, em qualquer ordem.
  const PUBLISHED = ["20261121120000", "20261126120000", "20261127120000"];
  test("a migration SCALE aplica sobre o que já está publicado, sem as propostas", async () => {
    const only = (f: string) => PUBLISHED.some((p) => f.startsWith(p)) || f.startsWith("20261208120000");
    const fresh = await createTestDb(only);
    const v = await fresh.query<{ v: number }>("select public.scale_schema_version() as v");
    assert.equal(v.rows[0].v, 1);
    // As propostas aplicam DEPOIS sem quebrar a SCALE (e reaplicar tudo continua idempotente).
    await fresh.exec(migrationSql((f) => !only(f)));
    await fresh.exec(migrationSql());
    const again = await fresh.query<{ v: number }>("select public.scale_schema_version() as v");
    assert.equal(again.rows[0].v, 1);
    await fresh.close();
  });
});

describe("verificação somente leitura (supabase/checks/scale_estado_somente_leitura.sql)", () => {
  test("antes e depois da migration, em transação READ ONLY, sem conteúdo de aluna", async () => {
    const { readFileSync } = await import("node:fs");
    const { join } = await import("node:path");
    const check = readFileSync(join(import.meta.dirname, "..", "checks", "scale_estado_somente_leitura.sql"), "utf8");
    const run = async (pg: PGlite) =>
      Object.fromEntries(
        (await pg.transaction(async (tx) => {
          await tx.exec("set transaction read only");
          return (await tx.query<{ item: string; valor: string }>(check)).rows;
        })).map((r) => [r.item.split(" (")[0], r.valor]),
      );
    // Sem a migration SCALE e sem a que depende dela (D178, reinício de contas de teste).
    const before = await createTestDb((f) => !f.startsWith("20261208120000") && !f.startsWith("20261210120000") && !f.startsWith("20261211120000") && !f.startsWith("20261217120000") && !f.startsWith("20261220120000"));
    const b = await run(before);
    assert.match(b["versão do esquema SCALE"], /ausente/);
    assert.equal(b["tabelas scale_*"], "nenhuma");
    await before.close();

    const r = await run(db); // banco do teste, com dados fictícios gravados acima
    assert.equal(r["versão do esquema SCALE"], "1");
    assert.match(b["reinício de contas de teste, D178"], /ausente/);
    assert.match(r["reinício de contas de teste, D178"], /^\d+ \/ \d+$/);
    assert.equal(b["colunas de proteção do reinício"], "0 de 2");
    assert.equal(r["colunas de proteção do reinício"], "2 de 2");
    assert.ok("migration 20261210120000 registrada" in r);
    assert.match(b["gestão de contas autorizadas, D182"], /ausente/);
    assert.equal(r["gestão de contas autorizadas, D182"], "presente");
    assert.equal(r["RLS ligada em todas as scale_*"], "true");
    assert.equal(r["políticas nas scale_*"], "0");
    assert.equal(r["tabelas scale_* legíveis por anon/authenticated"], "nenhuma");
    assert.equal(r["funções executáveis por anon"], "nenhuma");
    assert.equal(r["SECURITY DEFINER sem search_path fixo"], "nenhuma");
    assert.doesNotMatch(r["funções executáveis por authenticated"], /scale_(load|save|set|schema)/);
    const all = JSON.stringify(r);
    assert.ok(!/@|example|Fict/i.test(all), "não devolve e-mail nem conteúdo");
  });
});
