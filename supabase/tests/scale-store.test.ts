/**
 * MVF SCALE — adaptador de persistência (src/lib/plano-scale/db-store.ts) contra Postgres real
 * (PGlite) com as migrations. Simula o servidor: `userId` vem “da sessão”, o `rpc` roda como
 * service_role. Dados fictícios (cenários da triagem).
 */
import { before, describe, test } from "node:test";
import assert from "node:assert/strict";
import type { PGlite } from "@electric-sql/pglite";
import { createAuthUser, createTestDb, grantEntitlement } from "./pg-harness.ts";
import { SCENARIOS } from "../../src/lib/triagem/scenarios.ts";
import { EMPTY_ACCOUNT_SETUP } from "../../src/lib/triagem/account-setup.ts";
import { TEAM_ONLY_QUESTIONS } from "../../src/lib/triagem/contract.ts";
import type { TriagemAnswers } from "../../src/lib/triagem/questions.ts";
import { parseCommand, parseDraft, type TriageDraft } from "../../src/lib/plano-scale/commands.ts";
import {
  CONFLICT_NOTICE,
  generateFromStoredDraft,
  loadScaleState,
  runScaleCommand,
  saveTriageDraft,
  schemaVersion,
  SCALE_SCHEMA_VERSION,
  type ScaleRpc,
} from "../../src/lib/plano-scale/db-store.ts";
import { B28_CONFIRM, buildScalePlan } from "../../src/lib/plano-scale/engine.ts";

let db: PGlite;
const NOW = "2026-12-08T12:00:00.000Z";
const NO_PRODUCTS = new Set<string>();

/** RPC como o servidor faz (service_role), com argumentos nomeados. */
function rpcOf(database: PGlite): ScaleRpc & { calls: string[] } {
  const calls: string[] = [];
  const fn = async (name: string, args: Record<string, unknown>) => {
    calls.push(name);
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
  return Object.assign(fn, { calls });
}

async function member(email: string, order: string): Promise<string> {
  const id = await createAuthUser(db, email);
  await grantEntitlement(db, id, order, email);
  return id;
}

/** Rascunho como chega do navegador (respostas + equipe juntas), validado por `parseDraft`. */
function draftOf(answers: TriagemAnswers, privacy = true): TriageDraft {
  const d = parseDraft({ answers, setup: EMPTY_ACCOUNT_SETUP, videos: { boas_vindas: "assistido", tribo: "assistido" }, cursor: "revisao", privacyAccepted: privacy });
  assert.ok(d, "rascunho válido");
  return d;
}

const availableTask = (rec: NonNullable<Awaited<ReturnType<typeof loadScaleState>>["record"]>, skip: string[] = []) => {
  const plan = buildScalePlan(rec.input, rec.progress, { now: NOW });
  const id = Object.entries(plan.tasks).find(([id, t]) => t.state === "disponivel" && !skip.includes(id) && id !== B28_CONFIRM)?.[0];
  assert.ok(id, "há tarefa disponível");
  return { id, plan };
};

before(async () => {
  db = await createTestDb();
});

describe("SCALE store: versão do schema", () => {
  test("o servidor confere a versão antes de ligar a persistência", async () => {
    assert.equal(await schemaVersion(rpcOf(db)), SCALE_SCHEMA_VERSION);
  });
});

describe("SCALE store: rascunho", () => {
  test("separa os dados da equipe e não aceita campo desconhecido", () => {
    const d = draftOf(SCENARIOS.D_ja_vende);
    for (const q of TEAM_ONLY_QUESTIONS) {
      assert.ok(!(q in d.answers), `${q} fora das respostas do motor`);
      assert.ok(q in d.team, `${q} com a equipe`);
    }
    assert.equal(parseDraft({ answers: { campo_inventado: "x" }, videos: {}, cursor: "revisao" }), null);
    assert.equal(parseDraft({ answers: { nome: "x".repeat(5000) }, videos: {}, cursor: "revisao" }), null);
    assert.equal(parseDraft({ answers: {}, videos: {}, cursor: "../../etc" }), null);
    assert.equal(parseDraft({ answers: {}, videos: { boas_vindas: "pulado" }, cursor: "revisao" }), null);
  });

  test("salva, retoma em outro aparelho e recusa revisão velha devolvendo a versão nova", async () => {
    const rpc = rpcOf(db);
    const uid = await member("rascunho@example.com", "o-rasc");
    const first = await saveTriageDraft(rpc, uid, 0, draftOf({ nome: "Teste Um" }, false), NOW);
    assert.deepEqual(first, { ok: true, revision: 1 });
    // “Outro aparelho”: lê o estado e continua de onde parou.
    const other = await loadScaleState(rpc, uid);
    assert.equal(other.triage?.answers.nome, "Teste Um");
    assert.equal(other.triage?.cursor, "revisao");
    assert.equal(other.triage?.privacyAckAt, null);
    const second = await saveTriageDraft(rpc, uid, 1, draftOf({ nome: "Teste Dois" }), NOW);
    assert.deepEqual(second, { ok: true, revision: 2 });
    // O primeiro aparelho, ainda na revisão 1, tenta salvar: conflito + versão mais nova.
    const stale = await saveTriageDraft(rpc, uid, 1, draftOf({ nome: "Teste Velho" }), NOW);
    assert.equal(stale.ok, false);
    if (!stale.ok) {
      assert.equal(stale.error, "conflito");
      assert.equal(stale.message, CONFLICT_NOTICE);
      assert.equal(stale.state?.triage?.answers.nome, "Teste Dois");
    }
    const now = await loadScaleState(rpc, uid);
    assert.equal(now.triage?.answers.nome, "Teste Dois", "nada sobrescrito em silêncio");
    assert.ok(now.triage?.privacyAckAt, "ciência do aviso com hora do servidor");
  });
});

describe("SCALE store: geração", () => {
  test("monta no servidor a partir do rascunho gravado; repetir não duplica a jornada", async () => {
    const rpc = rpcOf(db);
    const uid = await member("gera@example.com", "o-gera");
    await saveTriageDraft(rpc, uid, 0, draftOf(SCENARIOS.D_ja_vende), NOW);
    const g1 = await generateFromStoredDraft(rpc, uid, NOW);
    assert.equal(g1.ok, true);
    if (!g1.ok) return;
    assert.equal(g1.reused, false);
    assert.equal(g1.revision, 1);
    const inputJson = JSON.stringify(g1.record.input);
    for (const q of TEAM_ONLY_QUESTIONS) assert.ok(!inputJson.includes(String(SCENARIOS.D_ja_vende[q] ?? "@@")), `${q} fora do plano`);
    const g2 = await generateFromStoredDraft(rpc, uid, NOW);
    assert.equal(g2.ok && g2.reused, true, "retry idempotente");
    const h = await db.query("select * from public.scale_plan_history where user_id = $1", [uid]);
    assert.equal(h.rows.length, 1);
    const st = await loadScaleState(rpc, uid);
    assert.equal(st.triage?.status, "completed");
    assert.equal(st.triage?.generation.status, "concluida");
  });

  test("sem o aviso de dados, não gera", async () => {
    const rpc = rpcOf(db);
    const uid = await member("semaviso@example.com", "o-aviso");
    await saveTriageDraft(rpc, uid, 0, draftOf(SCENARIOS.D_ja_vende, false), NOW);
    const g = await generateFromStoredDraft(rpc, uid, NOW);
    assert.equal(!g.ok && g.error, "sem_aviso");
  });

  test("respostas incompletas: pendências, nenhum plano gravado", async () => {
    const rpc = rpcOf(db);
    const uid = await member("incompleta@example.com", "o-inc");
    await saveTriageDraft(rpc, uid, 0, draftOf({ nome: "Só nome" }), NOW);
    const g = await generateFromStoredDraft(rpc, uid, NOW);
    assert.equal(!g.ok && g.error, "pendente");
    assert.equal((await loadScaleState(rpc, uid)).record, null);
  });

  test("falha do banco ao gravar: erro visível, plano anterior intacto, geração marcada como falhou", async () => {
    const rpc = rpcOf(db);
    const uid = await member("falha@example.com", "o-falha");
    await saveTriageDraft(rpc, uid, 0, draftOf(SCENARIOS.D_ja_vende), NOW);
    const broken: ScaleRpc = (name, args) => (name === "scale_save_record" ? Promise.reject(new Error("connection reset")) : rpc(name, args));
    const g = await generateFromStoredDraft(broken, uid, NOW);
    assert.equal(!g.ok && g.error, "falha");
    const st = await loadScaleState(rpc, uid);
    assert.equal(st.record, null);
    assert.equal(st.triage?.generation.status, "falhou");
    // Tentar de novo funciona (respostas preservadas).
    const retry = await generateFromStoredDraft(rpc, uid, NOW);
    assert.equal(retry.ok, true);
  });

  test("replanejar preserva progresso e espaço de trabalho e acumula histórico", async () => {
    const rpc = rpcOf(db);
    const uid = await member("replan@example.com", "o-replan");
    await saveTriageDraft(rpc, uid, 0, draftOf(SCENARIOS.D_ja_vende), NOW);
    const g = await generateFromStoredDraft(rpc, uid, NOW);
    assert.ok(g.ok);
    const { id } = availableTask(g.record);
    assert.equal((await runScaleCommand(rpc, uid, { type: "progress", action: { type: "concluir", taskId: id } }, NOW, NO_PRODUCTS)).ok, true);
    assert.equal((await runScaleCommand(rpc, uid, { type: "workspace", action: { type: "content-start", startWith: "falado" } }, NOW, NO_PRODUCTS)).ok, true);
    const st = await loadScaleState(rpc, uid);
    await saveTriageDraft(rpc, uid, st.triage!.revision, draftOf({ ...SCENARIOS.D_ja_vende, trava: "vergonha" }), NOW);
    const g2 = await generateFromStoredDraft(rpc, uid, NOW);
    assert.ok(g2.ok && !g2.reused, JSON.stringify(g2).slice(0, 300));
    assert.equal(g2.record.progress.tasks[id]?.status, "concluida");
    assert.equal(g2.record.workspace?.content.startWith, "falado");
    const h = await db.query("select * from public.scale_plan_history where user_id = $1", [uid]);
    assert.equal(h.rows.length, 2);
  });
});

describe("SCALE store: progresso validado no servidor", () => {
  test("tarefa fora do plano, B28 pelo “Já fiz” e tarefa bloqueada são recusados", async () => {
    const rpc = rpcOf(db);
    const uid = await member("regras@example.com", "o-regras");
    await saveTriageDraft(rpc, uid, 0, draftOf(SCENARIOS.A_zero_fora_do_brasil), NOW);
    const g = await generateFromStoredDraft(rpc, uid, NOW);
    assert.ok(g.ok);
    const plan = buildScalePlan(g.record.input, g.record.progress, { now: NOW });
    const out = await runScaleCommand(rpc, uid, { type: "progress", action: { type: "concluir", taskId: "t-s-b99-inventada" } }, NOW, NO_PRODUCTS);
    assert.equal(!out.ok && out.error, "recusado");
    const b28 = await runScaleCommand(rpc, uid, { type: "progress", action: { type: "concluir", taskId: B28_CONFIRM } }, NOW, NO_PRODUCTS);
    assert.equal(b28.ok, false, "B28 só pela conferência dos cuidados");
    const blocked = Object.entries(plan.tasks).find(([, t]) => t.state === "bloqueada")?.[0];
    assert.ok(blocked, "cenário A tem tarefa bloqueada (Shop não liberado)");
    const ob = await runScaleCommand(rpc, uid, { type: "progress", action: { type: "concluir", taskId: blocked } }, NOW, NO_PRODUCTS);
    assert.equal(!ob.ok && ob.error, "recusado");
    const st = await loadScaleState(rpc, uid);
    assert.equal(st.recordRevision, 1, "recusas não gravam nada");
  });

  test("produto do Marketplace desconhecido é recusado no servidor", async () => {
    const rpc = rpcOf(db);
    const uid = await member("produto@example.com", "o-prod");
    await saveTriageDraft(rpc, uid, 0, draftOf(SCENARIOS.D_ja_vende), NOW);
    await generateFromStoredDraft(rpc, uid, NOW);
    const cmd = parseCommand({ type: "workspace", action: { type: "choose-product", variant: "imagem", pick: { source: "marketplace", productId: "produto-fantasma", name: "X" } } });
    assert.ok(cmd);
    const r = await runScaleCommand(rpc, uid, cmd, NOW, new Set(["produto-real"]));
    assert.equal(!r.ok && r.error, "recusado");
  });

  test("hora do navegador é ignorada: vale a hora do servidor", () => {
    const cmd = parseCommand({ type: "progress", action: { type: "concluir", taskId: "t-s-b02-perfil", at: "1999-01-01T00:00:00Z" } });
    assert.deepEqual(cmd, { type: "progress", action: { type: "concluir", taskId: "t-s-b02-perfil" } });
  });

  test("comando malformado é recusado antes do motor", () => {
    for (const raw of [
      null,
      "concluir",
      { type: "progress", action: { type: "concluir", taskId: "DROP TABLE" } },
      { type: "progress", action: { type: "apagar", taskId: "t-s-b02-x" } },
      { type: "review", part: "tudo" },
      { type: "workspace", action: { type: "save-optimization", note: { product: "x".repeat(5000), video: "", result: "", keep: "", change: "" } } },
      { type: "workspace", action: { type: "save-analysis", analysis: { name: "x", extra: 1 } } },
      { type: "plano", plan: { tasks: {} } },
    ]) {
      assert.equal(parseCommand(raw), null, JSON.stringify(raw)?.slice(0, 60));
    }
  });

  test("dois aparelhos ao mesmo tempo: as duas ações ficam (reaplica sobre o estado novo)", async () => {
    const rpc = rpcOf(db);
    const uid = await member("dois@example.com", "o-dois");
    await saveTriageDraft(rpc, uid, 0, draftOf(SCENARIOS.D_ja_vende), NOW);
    const g = await generateFromStoredDraft(rpc, uid, NOW);
    assert.ok(g.ok);
    const { id: first } = availableTask(g.record);
    const { id: second } = availableTask(g.record, [first]);
    // Aparelho A lê o estado; antes de A gravar, o aparelho B grava outra tarefa.
    let injected = false;
    const racing: ScaleRpc = async (name, args) => {
      if (name === "scale_save_record" && !injected) {
        injected = true;
        const b = await runScaleCommand(rpc, uid, { type: "progress", action: { type: "concluir", taskId: second } }, NOW, NO_PRODUCTS);
        assert.ok(b.ok);
      }
      return rpc(name, args);
    };
    const a = await runScaleCommand(racing, uid, { type: "progress", action: { type: "concluir", taskId: first } }, NOW, NO_PRODUCTS);
    assert.ok(a.ok);
    const st = await loadScaleState(rpc, uid);
    assert.equal(st.record?.progress.tasks[first]?.status, "concluida");
    assert.equal(st.record?.progress.tasks[second]?.status, "concluida");
    assert.equal(st.recordRevision, 3);
  });

  test("conflito persistente: desiste após 3 tentativas com aviso (sem gravar estado velho)", async () => {
    const rpc = rpcOf(db);
    const uid = await member("teimoso@example.com", "o-teim");
    await saveTriageDraft(rpc, uid, 0, draftOf(SCENARIOS.D_ja_vende), NOW);
    const g = await generateFromStoredDraft(rpc, uid, NOW);
    assert.ok(g.ok);
    const { id } = availableTask(g.record);
    let saves = 0;
    const always: ScaleRpc = (name, args) => {
      if (name === "scale_save_record") {
        saves++;
        return Promise.reject(new Error("revision_conflict"));
      }
      return rpc(name, args);
    };
    const r = await runScaleCommand(always, uid, { type: "progress", action: { type: "concluir", taskId: id } }, NOW, NO_PRODUCTS);
    assert.equal(!r.ok && r.error, "conflito");
    assert.equal(saves, 3);
  });

  test("acesso revogado: sem_acesso (falha fechada)", async () => {
    const rpc = rpcOf(db);
    const uid = await member("revogada@example.com", "o-rev");
    await saveTriageDraft(rpc, uid, 0, draftOf(SCENARIOS.D_ja_vende), NOW);
    const g = await generateFromStoredDraft(rpc, uid, NOW);
    assert.ok(g.ok);
    const { id } = availableTask(g.record);
    await db.query("update public.purchase_entitlements set access_state = 'revoked' where order_id = 'o-rev'");
    const r = await runScaleCommand(rpc, uid, { type: "progress", action: { type: "concluir", taskId: id } }, NOW, NO_PRODUCTS);
    assert.equal(!r.ok && r.error, "sem_acesso");
  });

  test("isolamento: a ação de uma aluna nunca toca o plano de outra", async () => {
    const rpc = rpcOf(db);
    const u1 = await member("iso1@example.com", "o-iso1");
    const u2 = await member("iso2@example.com", "o-iso2");
    for (const u of [u1, u2]) {
      await saveTriageDraft(rpc, u, 0, draftOf(SCENARIOS.D_ja_vende), NOW);
      await generateFromStoredDraft(rpc, u, NOW);
    }
    const s1 = await loadScaleState(rpc, u1);
    const { id } = availableTask(s1.record!);
    await runScaleCommand(rpc, u1, { type: "progress", action: { type: "concluir", taskId: id } }, NOW, NO_PRODUCTS);
    const s2 = await loadScaleState(rpc, u2);
    assert.equal(s2.record?.progress.tasks[id], undefined);
    assert.equal(s2.recordRevision, 1);
  });
});

describe("SCALE store: aluna antiga (convite, D167) — nada do fluxo anterior muda", () => {
  test("rascunho, plano novo e progresso SCALE não tocam em nenhuma tabela fora do SCALE", async () => {
    const rpc = rpcOf(db);
    const uid = await member("antiga@example.com", "o-antiga");
    // Fluxo anterior: respostas, plano ativo e progresso (de onde vem o XP).
    await db.query("insert into public.onboarding_submissions (user_id, answers, onboarding_version, status, completed_at) values ($1, '{\"nome\":\"Antiga\"}', 1, 'completed', now())", [uid]);
    await db.query("insert into public.user_plan_snapshots (user_id, revision, engine_version, onboarding_version, answers, task_ids, plan) values ($1, 1, 'v1', 1, '{}', '{t-a,t-b}', '{\"stages\":[]}')", [uid]);
    await db.query("insert into public.user_task_progress (user_id, task_id, status, completed_at) values ($1, 't-a', 'completed', now()), ($1, 't-b', 'in_progress', null)", [uid]);

    const tables = (
      await db.query<{ t: string }>("select c.relname as t from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r' and c.relname not like 'scale\\_%' order by 1")
    ).rows.map((r) => r.t);
    const fingerprint = async () => {
      const out: Record<string, string> = {};
      for (const t of tables) out[t] = (await db.query<{ h: string }>(`select md5(coalesce(json_agg(x order by x::text)::text, '')) as h from public.${t} x`)).rows[0].h;
      return out;
    };
    const before = await fingerprint();

    await saveTriageDraft(rpc, uid, 0, draftOf(SCENARIOS.A_zero_fora_do_brasil), NOW);
    const g = await generateFromStoredDraft(rpc, uid, NOW);
    assert.ok(g.ok);
    if (!g.ok) return;
    const { id } = availableTask(g.record);
    const r = await runScaleCommand(rpc, uid, parseCommand({ type: "progress", action: { type: "concluir", taskId: id } })!, NOW, NO_PRODUCTS);
    assert.equal(r.ok, true);

    assert.deepEqual(await fingerprint(), before, "plano, progresso, respostas, matrícula, papéis e auditoria do fluxo anterior intactos");
    const legacy = await db.query<{ n: number }>("select count(*)::int as n from public.user_task_progress where user_id = $1", [uid]);
    assert.equal(legacy.rows[0].n, 2);
  });
});
