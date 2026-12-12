/**
 * Jornada da Dani (D185/D186/D188) — migrations `20261213120000_jornada_dani.sql`,
 * `20261214120000_jornada_dani_progresso.sql` e `20261215120000_jornada_dani_ferramentas.sql` + adaptador
 * (src/lib/jornada-dani/db-store.ts) contra Postgres real (PGlite). `userId` vem “da sessão”; o rpc
 * roda como service_role, como no servidor. Dados fictícios.
 */
import { before, describe, test } from "node:test";
import assert from "node:assert/strict";
import type { PGlite } from "@electric-sql/pglite";
import { asAnon, asUser, createAuthUser, createTestDb, expectError, grantEntitlement } from "./pg-harness.ts";
import { daniSchemaVersion, DANI_SCHEMA_VERSION, journeyFromRow, loadDaniState, runDaniCommand, type DaniRpc } from "../../src/lib/jornada-dani/db-store.ts";
import { TEAM_ONLY_IDS as TEAM_IDS } from "../../src/lib/jornada-dani/quiz.ts";
import type { ApplyContext } from "../../src/lib/jornada-dani/registro.ts";

let db: PGlite;
let ana: string;
let semAcesso: string;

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

const ANSWERS: Record<string, string | string[]> = {
  1: "Ana",
  2: "Sim",
  3: "(11) 99999-9999",
  4: "CLT",
  5: "Até R$ 1.500",
  6: "ter uma renda a mais",
  7: "Não",
  11: "Sim, quero aparecer",
  15: "Não",
  17: ["Beleza"],
  18: "3 horas",
  19: "Sábado",
  20: ["Falta de tempo"],
};
const at = (now: string): (() => ApplyContext) => () => ({ now, durationSec: (s) => (s === "V1" ? null : 600) });

before(async () => {
  db = await createTestDb();
  ana = await createAuthUser(db, "ana.dani@example.test");
  await grantEntitlement(db, ana, "pedido-dani-1", "ana.dani@example.test");
  semAcesso = await createAuthUser(db, "sem.acesso@example.test");
});

describe("jornada da Dani: banco", () => {
  test("versão do schema conferida pelo servidor", async () => {
    assert.equal(await daniSchemaVersion(rpcOf(db)), DANI_SCHEMA_VERSION);
  });

  for (const table of ["dani_journeys", "dani_team_answers"]) {
    test(`aluna e anônimo não leem nem escrevem ${table} pela API`, async () => {
      assert.match(await expectError(asUser(db, ana, (tx) => tx.query(`select * from public.${table}`))), /permission denied/);
      assert.match(await expectError(asAnon(db, (tx) => tx.query(`select * from public.${table}`))), /permission denied/);
    });
  }

  test("funções dani_* só para o servidor", async () => {
    assert.match(await expectError(asUser(db, ana, (tx) => tx.query("select public.dani_load($1)", [ana]))), /permission denied/);
    assert.match(await expectError(asAnon(db, (tx) => tx.query("select public.dani_schema_version()"))), /permission denied/);
  });

  test("sem acesso ativo: recusa gravar", async () => {
    const msg = await expectError(runDaniCommand(rpcOf(db), semAcesso, { type: "salvar-respostas", answers: { 1: "Bia" }, cursor: 2 }, at("2026-12-13T10:00:00.000Z")));
    assert.match(msg, /forbidden/);
  });

  test("retomada: respostas e cursor gravados; Q3–Q6 em tabela separada (fora das respostas do plano)", async () => {
    const rpc = rpcOf(db);
    const r = await runDaniCommand(rpc, ana, { type: "salvar-respostas", answers: { 1: "Ana", 3: "(11) 99999-9999" }, cursor: 4 }, at("2026-12-13T10:00:00.000Z"));
    assert.ok(r.ok);
    assert.equal(r.state.revision, 1);
    const row = await db.query<{ answers: Record<string, unknown> }>("select answers from public.dani_journeys where user_id = $1", [ana]);
    assert.deepEqual(row.rows[0].answers, { 1: "Ana" });
    const team = await db.query<{ answers: Record<string, unknown> }>("select answers from public.dani_team_answers where user_id = $1", [ana]);
    assert.deepEqual(team.rows[0].answers, { 3: "(11) 99999-9999" });
    const back = await loadDaniState(rpc, ana);
    assert.deepEqual(back.answers, { 1: "Ana", 3: "(11) 99999-9999" }, "a própria aluna retoma o que digitou");
    assert.equal(back.cursor, 4);
    assert.equal(back.answeredAt[1], "2026-12-13T10:00:00.000Z");
  });

  test("geração grava a entrada do plano; depois o plano e os vídeos assistidos ficam travados", async () => {
    const rpc = rpcOf(db);
    const g = await runDaniCommand(rpc, ana, { type: "gerar", answers: ANSWERS }, at("2026-12-13T11:00:00.000Z"));
    assert.ok(g.ok);
    assert.equal(g.state.generation.status, "concluida");
    assert.equal(g.state.planInput?.caminho, 1);
    assert.ok(!("3" in (g.state.planInput?.answers ?? {})), "comercial fora do plano");
    const again = await runDaniCommand(rpc, ana, { type: "gerar", answers: ANSWERS }, at("2026-12-13T11:05:00.000Z"));
    assert.ok(again.ok && again.state.revision === g.state.revision, "idempotente: não grava de novo");
    const other = await runDaniCommand(rpc, ana, { type: "gerar", answers: { ...ANSWERS, 19: "Domingo" } }, at("2026-12-13T11:06:00.000Z"));
    assert.deepEqual(other, { ok: false, code: "plano-gerado" });
    // Defesa no banco: trocar o plano gerado direto pela função é recusado.
    const cur = await loadDaniState(rpc, ana);
    const msg = await expectError(
      rpc("dani_save", {
        p_user: ana,
        p_expected_revision: cur.revision,
        p_quiz_version: cur.quizVersion,
        p_answers: {},
        p_answered_at: {},
        p_team: {},
        p_cursor: 1,
        p_generation: { status: "ociosa" },
        p_plan_input: null,
        p_videos: {},
        p_presentation: {},
        p_progress: {},
        p_tools: {},
      }),
    );
    assert.match(msg, /plan_locked/);
  });

  test("vídeo: V1 sem mídia nunca vira assistido; V2 fora de ordem é recusado", async () => {
    const rpc = rpcOf(db);
    assert.deepEqual(await runDaniCommand(rpc, ana, { type: "video-terminou", slot: "V1" }, at("2026-12-13T12:00:00.000Z")), { ok: false, code: "video-nao-confirmado" });
    const st = await runDaniCommand(rpc, ana, { type: "video-entregue", slot: "V2" }, at("2026-12-13T12:00:00.000Z"));
    assert.ok(st.ok && st.state.videos.V2?.startedAt === "2026-12-13T12:00:00.000Z");
    assert.deepEqual(await runDaniCommand(rpc, ana, { type: "video-terminou", slot: "V2" }, at("2026-12-13T12:30:00.000Z")), { ok: false, code: "video-fora-de-ordem" });
  });

  test("revisão otimista: gravação com revisão velha é recusada pelo banco", async () => {
    const rpc = rpcOf(db);
    const cur = await loadDaniState(rpc, ana);
    const msg = await expectError(
      rpc("dani_save", {
        p_user: ana,
        p_expected_revision: cur.revision - 1,
        p_quiz_version: cur.quizVersion,
        p_answers: {},
        p_answered_at: {},
        p_team: {},
        p_cursor: 1,
        p_generation: cur.generation,
        p_plan_input: cur.planInput,
        p_videos: cur.videos,
        p_presentation: {},
        p_progress: {},
        p_tools: {},
      }),
    );
    assert.match(msg, /revision_conflict/);
  });

  test("rascunho da apresentação gravado (nada é publicado)", async () => {
    const rpc = rpcOf(db);
    const r = await runDaniCommand(rpc, ana, { type: "rascunho-apresentacao", text: "Oi, senhoras! Sou a Ana" }, at("2026-12-13T13:00:00.000Z"));
    assert.ok(r.ok);
    const back = await loadDaniState(rpc, ana);
    assert.equal(back.presentation.draft, "Oi, senhoras! Sou a Ana");
    assert.equal(back.presentation.publishedAt, null);
  });

  test("progresso do mapa: recusado antes das boas-vindas; depois conclui, adia e “Cheguei a 1.000” sem apagar nada", async () => {
    const rpc = rpcOf(db);
    // Antes dos 3 vídeos + apresentação, nenhum atalho pelo progresso.
    assert.deepEqual(await runDaniCommand(rpc, ana, { type: "concluir", card: "B04" }, at("2026-12-13T14:00:00.000Z")), { ok: false, code: "boas-vindas-pendentes" });
    assert.deepEqual(await runDaniCommand(rpc, ana, { type: "cheguei-1000" }, at("2026-12-13T14:00:00.000Z")), { ok: false, code: "boas-vindas-pendentes" });
    // Cenário de teste: boas-vindas concluídas gravadas direto no banco (o app ainda não publica, §13).
    await db.query(
      `update public.dani_journeys set videos = $2::jsonb, presentation = $3::jsonb where user_id = $1`,
      [
        ana,
        JSON.stringify({ V1: { watchedAt: "2026-12-13T12:10:00.000Z" }, V2: { startedAt: "2026-12-13T12:00:00.000Z", watchedAt: "2026-12-13T12:20:00.000Z" }, V3: { watchedAt: "2026-12-13T12:40:00.000Z" } }),
        JSON.stringify({ draft: null, publishedText: "Oi", publishedAt: "2026-12-13T12:50:00.000Z" }),
      ],
    );
    const fora = await runDaniCommand(rpc, ana, { type: "concluir", card: "B35" }, at("2026-12-13T14:01:00.000Z"));
    assert.deepEqual(fora, { ok: false, code: "card-fora-do-plano" }, "B35 não é do caminho 1");
    assert.deepEqual(await runDaniCommand(rpc, ana, { type: "concluir", card: "V1" }, at("2026-12-13T14:01:00.000Z")), { ok: false, code: "card-fora-do-plano" });
    const later = await runDaniCommand(rpc, ana, { type: "fazer-depois", card: "B04" }, at("2026-12-13T14:02:00.000Z"));
    assert.ok(later.ok && later.state.progress.later.B04 === "2026-12-13T14:02:00.000Z");
    const done = await runDaniCommand(rpc, ana, { type: "concluir", card: "B04" }, at("2026-12-13T14:03:00.000Z"));
    assert.ok(done.ok && done.state.progress.done.B04 === "2026-12-13T14:03:00.000Z" && !done.state.progress.later.B04);
    const k1 = await runDaniCommand(rpc, ana, { type: "cheguei-1000" }, at("2026-12-13T14:04:00.000Z"));
    assert.ok(k1.ok && k1.state.progress.k1At === "2026-12-13T14:04:00.000Z" && k1.state.progress.done.B07 === "2026-12-13T14:04:00.000Z");
    const back = await loadDaniState(rpc, ana);
    assert.deepEqual(Object.keys(back.progress.done).sort(), ["B04", "B07"]);
    assert.deepEqual(
      back.progress.history.map((h) => h.type),
      ["plano-gerado", "fazer-depois", "concluiu", "cheguei-1000"],
    );
    // Defesa no banco: feito não volta a “não feito” (o “Cheguei a 1.000” pode ser desfeito pelo B07, A.9).
    const base = {
      p_user: ana,
      p_expected_revision: back.revision,
      p_quiz_version: back.quizVersion,
      p_answers: {},
      p_answered_at: back.answeredAt,
      p_team: {},
      p_cursor: back.cursor,
      p_generation: back.generation,
      p_plan_input: back.planInput,
      p_videos: back.videos,
      p_presentation: back.presentation,
      p_tools: back.tools,
    };
    assert.match(await expectError(rpc("dani_save", { ...base, p_progress: { ...back.progress, done: { B07: back.progress.done.B07 } } })), /progress_locked/);
  });

  /* ---------------- etapa 05 (D188): ferramentas, conferência do B03, Mudei de fase ---------------- */

  const ctx5 = (now: string): (() => ApplyContext) => () => ({
    now,
    durationSec: () => 600,
    // Limites do catálogo (no app vêm de `cardLimits`); aqui, os do protótipo para estes cards.
    cardLimits: (card) => (card === "B99" ? null : { steps: 11, check: 2 }),
  });

  test("ferramentas gravadas e retomadas (outro aparelho = nova leitura do banco)", async () => {
    const rpc = rpcOf(db);
    const steps: { action: Record<string, unknown>; now: string }[] = [
      { action: { a: "at", i: 3 }, now: "2026-12-13T15:00:00.000Z" },
      { action: { a: "texto", k: "sob", prev: "", value: "Souza" }, now: "2026-12-13T15:00:01.000Z" },
      { action: { a: "bio", i: 4 }, now: "2026-12-13T15:00:02.000Z" },
      { action: { a: "texto", k: "biotxt", prev: "Amiga que vai te ajudar a encontrar produtos no precinho aqui 👇🩷", value: "Minha bio editada 🩷" }, now: "2026-12-13T15:00:03.000Z" },
      { action: { a: "texto", k: "ctr", prev: "", value: "4,5" }, now: "2026-12-13T15:00:04.000Z" },
      { action: { a: "mult", i: 4 }, now: "2026-12-13T15:00:05.000Z" },
      { action: { a: "gac", d: 2, i: 1, on: true }, now: "2026-12-13T15:00:06.000Z" },
      { action: { a: "texto", k: "seg", prev: "", value: "640" }, now: "2026-12-13T15:00:07.000Z" },
      { action: { a: "chk", card: "B13", i: 0, on: true }, now: "2026-12-13T15:00:08.000Z" },
      { action: { a: "task", card: "B13", i: 2, on: true }, now: "2026-12-13T15:00:09.000Z" },
      { action: { a: "week", i: 1, on: true }, now: "2026-12-13T15:00:10.000Z" },
    ];
    for (const s of steps) {
      const r = await runDaniCommand(rpc, ana, { type: "ferramenta", action: s.action as never }, ctx5(s.now));
      assert.ok(r.ok, JSON.stringify(s.action));
    }
    const back = await loadDaniState(rpc, ana);
    assert.deepEqual(back.tools, {
      chk: { at: 3, sob: "Souza", bio: 4, biotxt: "Minha bio editada 🩷", ctr: "4,5", mult: 4, "g2-1": true, seg: "640", cB13: [true], w1: true },
      task: { B132: true },
    });
    // Texto antigo (outro aparelho) não sobrescreve o novo.
    const stale = await runDaniCommand(rpc, ana, { type: "ferramenta", action: { a: "texto", k: "ctr", prev: "", value: "1" } }, ctx5("2026-12-13T15:01:00.000Z"));
    assert.deepEqual(stale, { ok: false, code: "valor-desatualizado" });
    // Índice fora do card = recusa; nada gravado.
    const bad = await runDaniCommand(rpc, ana, { type: "ferramenta", action: { a: "chk", card: "B13", i: 5, on: true } }, ctx5("2026-12-13T15:01:00.000Z"));
    assert.deepEqual(bad, { ok: false, code: "invalido" });
    assert.equal((await loadDaniState(rpc, ana)).revision, back.revision);
  });

  test("mudar a meta zera só as 4 semanas; o resto continua", async () => {
    const rpc = rpcOf(db);
    const before = await loadDaniState(rpc, ana);
    const r = await runDaniCommand(rpc, ana, { type: "ferramenta", action: { a: "goal", i: 0 } }, ctx5("2026-12-13T15:02:00.000Z"));
    assert.ok(r.ok);
    const { w1: _w1, ...rest } = before.tools.chk;
    void _w1;
    assert.deepEqual(r.state.tools.chk, { ...rest, goal: r.state.tools.chk.goal });
    assert.deepEqual(r.state.tools.task, before.tools.task);
    assert.deepEqual(r.state.progress.done, before.progress.done);
    assert.equal(r.state.progress.history.at(-1)?.type, "mudou-meta");
  });

  test("conferência do B03: “Está certo” conclui B04/B05/B06 à parte; desmarcar volta, sem apagar “Já fiz”", async () => {
    const rpc = rpcOf(db);
    const go = (action: Record<string, unknown>, now: string) => runDaniCommand(rpc, ana, { type: "ferramenta", action: action as never }, ctx5(now));
    assert.ok((await go({ a: "yn", k: "foto", v: "ok" }, "2026-12-13T15:03:00.000Z")).ok);
    assert.ok((await go({ a: "yn", k: "nome", v: "ok" }, "2026-12-13T15:03:01.000Z")).ok);
    let r = await go({ a: "yn", k: "arroba", v: "ok" }, "2026-12-13T15:03:02.000Z");
    assert.ok(r.ok);
    // B04 já era “Já fiz” (teste anterior): continua com a data original; B05 entra como automático.
    assert.equal(r.state.progress.done.B04, "2026-12-13T14:03:00.000Z");
    assert.equal(r.state.progress.auto.B05, "2026-12-13T15:03:02.000Z");
    r = await go({ a: "yn", k: "nome", v: "fix" }, "2026-12-13T15:03:03.000Z");
    assert.ok(r.ok);
    assert.ok(!r.state.progress.auto.B05, "volta a pendente");
    assert.equal(r.state.progress.done.B04, "2026-12-13T14:03:00.000Z", "o “Já fiz” nunca some");
  });

  test("B07 (A.9): item do checklist liga/desliga o “Cheguei a 1.000”; feitos ficam", async () => {
    const rpc = rpcOf(db);
    const off = await runDaniCommand(rpc, ana, { type: "ferramenta", action: { a: "chk", card: "B07", i: 0, on: false } }, ctx5("2026-12-13T15:04:00.000Z"));
    assert.ok(off.ok && off.state.progress.k1At === null && off.state.progress.done.B07, "desmarcar desfaz o 1.000; B07 continua feito");
    const on = await runDaniCommand(rpc, ana, { type: "ferramenta", action: { a: "chk", card: "B07", i: 0, on: true } }, ctx5("2026-12-13T15:04:01.000Z"));
    assert.ok(on.ok && on.state.progress.k1At === "2026-12-13T15:04:01.000Z");
    assert.deepEqual(
      on.state.progress.history.slice(-2).map((h) => h.type),
      ["desfez-1000", "cheguei-1000"],
    );
  });

  test("Mudei de fase: plano refeito, respostas guardadas com data, nada apagado; banco aceita só com fases + 1", async () => {
    const rpc = rpcOf(db);
    const before = await loadDaniState(rpc, ana);
    const r = await runDaniCommand(rpc, ana, { type: "mudei-de-fase", answers: { 7: "Sim", 8: "1.000 ou mais", 9: "Sim", 11: "Não quero aparecer" } }, ctx5("2026-12-13T16:00:00.000Z"));
    assert.ok(r.ok);
    assert.equal(r.state.generation.status === "concluida" && r.state.generation.fases, 1);
    assert.equal(r.state.planInput?.answers[11], "Não quero aparecer");
    assert.equal(r.state.answeredAt[7], "2026-12-13T16:00:00.000Z");
    assert.equal(r.state.answeredAt[1], before.answeredAt[1], "resposta que não mudou mantém a data");
    assert.deepEqual(r.state.progress.done, before.progress.done);
    assert.deepEqual(r.state.progress.later, before.progress.later);
    assert.deepEqual(r.state.tools, before.tools);
    assert.equal(r.state.progress.k1At, before.progress.k1At, "Cheguei a 1.000 mantido");
    const h = r.state.progress.history.at(-1);
    assert.equal(h?.type, "mudou-fase");
    assert.ok(h?.entraram?.includes("B22") && h?.sairam?.includes("B19"), "entraram/saíram registrados");
    // Pergunta que não está na tela (ou não aparece para estas respostas) = recusa.
    assert.deepEqual(await runDaniCommand(rpc, ana, { type: "mudei-de-fase", answers: { 19: "Domingo" } as never }, ctx5("2026-12-13T16:01:00.000Z")), { ok: false, code: "invalido" });
    // Defesa no banco: trocar o plano sem o recálculo (fases + 1) é recusado.
    const cur = await loadDaniState(rpc, ana);
    const base = {
      p_user: ana,
      p_expected_revision: cur.revision,
      p_quiz_version: cur.quizVersion,
      p_answers: {},
      p_answered_at: cur.answeredAt,
      p_team: {},
      p_cursor: cur.cursor,
      p_videos: cur.videos,
      p_presentation: cur.presentation,
      p_progress: cur.progress,
      p_tools: cur.tools,
    };
    const otherPlan = { ...cur.planInput, answers: { ...cur.planInput!.answers, 11: "Sim, quero aparecer" } };
    assert.match(await expectError(rpc("dani_save", { ...base, p_generation: cur.generation, p_plan_input: otherPlan })), /plan_locked/);
    assert.match(await expectError(rpc("dani_save", { ...base, p_generation: { ...cur.generation, fases: 0 }, p_plan_input: cur.planInput })), /plan_locked/);
  });

  test("gravações simultâneas no mesmo campo: só uma vence; a outra é recusada, nunca sobrescreve", async () => {
    const rpc = rpcOf(db);
    const before = await loadDaniState(rpc, ana);
    const prev = typeof before.tools.chk.cr === "string" ? before.tools.chk.cr : "";
    const send = (value: string, now: string) => runDaniCommand(rpc, ana, { type: "ferramenta", action: { a: "texto", k: "cr", prev, value } }, ctx5(now));
    const [a, b] = await Promise.all([send("11", "2026-12-13T16:30:00.000Z"), send("22", "2026-12-13T16:30:00.500Z")]);
    const oks = [a, b].filter((r) => r.ok);
    assert.equal(oks.length, 1, "exatamente uma gravação vence");
    const lost = [a, b].find((r) => !r.ok)!;
    assert.ok(!lost.ok && (lost.code === "valor-desatualizado" || lost.code === "conflito"), JSON.stringify(lost));
    const after = await loadDaniState(rpc, ana);
    assert.equal(after.tools.chk.cr, a.ok ? "11" : "22");
    assert.equal(after.revision, before.revision + 1, "uma única revisão nova");
  });

  test("Gestão: equipe lê a jornada nova com a própria sessão; comerciais só admin; tudo auditado; aluna recusada", async () => {
    const suporte = await createAuthUser(db, "suporte.dani@example.test");
    const adm = await createAuthUser(db, "admin.dani@example.test");
    await db.query("insert into public.user_roles (user_id, role, granted_by) values ($1, 'support', 'teste'), ($2, 'admin', 'teste')", [suporte, adm]);
    type D = { journey: Record<string, unknown> | null; team: Record<string, unknown> | null };
    const read = (actor: string, team: boolean) => asUser(db, actor, async (tx) => (await tx.query<{ d: D }>("select public.dani_admin_detail($1, $2) as d", [ana, team])).rows[0].d);
    const d = await read(suporte, false);
    assert.ok(d.journey && d.team === null, "suporte vê a jornada, sem as respostas comerciais");
    const st = journeyFromRow(d);
    assert.equal(st.generation.status, "concluida");
    for (const k of TEAM_IDS) assert.equal(st.answers[k], undefined, `Q${k} fora sem pedido explícito`);
    assert.match(await expectError(read(suporte, true)), /forbidden/);
    const full = await read(adm, true);
    assert.equal((full.team as Record<string, string>)[3], ANSWERS[3]);
    assert.match(await expectError(read(ana, false)), /forbidden/);
    assert.match(await expectError(asAnon(db, (tx) => tx.query("select public.dani_admin_detail($1, false)", [ana]))), /permission denied|not_authenticated/);
    const outsider = "00000000-0000-4000-8000-000000000999";
    assert.match(await expectError(asUser(db, adm, (tx) => tx.query("select public.dani_admin_detail($1, false)", [outsider]))), /not_found/);
    const log = await db.query<{ action: string; n: number }>("select action, count(*)::int as n from public.admin_audit_log where target_user_id = $1 and action like 'dani.%' group by action order by action", [ana]);
    assert.deepEqual(log.rows.map((r) => [r.action, r.n]), [["dani.detail", 1], ["dani.detail.team", 1]]);
  });

  test("isolamento: uma aluna não lê nem altera a jornada de outra; sem acesso ativo nada grava", async () => {
    const rpc = rpcOf(db);
    const bia = await createAuthUser(db, "bia.dani@example.test");
    await grantEntitlement(db, bia, "pedido-dani-2", "bia.dani@example.test");
    const empty = await loadDaniState(rpc, bia);
    assert.equal(empty.revision, 0);
    assert.deepEqual(empty.tools, { chk: {}, task: {} }, "nada da Ana aparece para a Bia");
    // Ferramenta sem plano: recusa (nada gravado para a Bia, nada mexido na Ana).
    const anaBefore = await loadDaniState(rpc, ana);
    assert.deepEqual(await runDaniCommand(rpc, bia, { type: "ferramenta", action: { a: "at", i: 1 } }, ctx5("2026-12-13T17:00:00.000Z")), { ok: false, code: "sem-plano" });
    assert.equal((await loadDaniState(rpc, ana)).revision, anaBefore.revision);
    // Acesso revogado: o banco recusa gravar (falha fechada).
    await db.query("update public.purchase_entitlements set access_state = 'revoked' where user_id = $1", [ana]);
    const revoked = await db.query<{ ok: boolean }>("select private.has_active_access($1) as ok", [ana]);
    if (!revoked.rows[0].ok) {
      const msg = await expectError(runDaniCommand(rpc, ana, { type: "ferramenta", action: { a: "at", i: 2 } }, ctx5("2026-12-13T17:01:00.000Z")));
      assert.match(msg, /forbidden/);
    } else assert.fail("não foi possível revogar o acesso no cenário de teste");
  });
});

describe("jornada da Dani: verificação somente leitura (supabase/checks/jornada_dani_estado_somente_leitura.sql)", () => {
  test("roda antes e depois das migrations, só lê e não devolve dado de aluna", async () => {
    const { readFileSync } = await import("node:fs");
    const sql = readFileSync(new URL("../checks/jornada_dani_estado_somente_leitura.sql", import.meta.url), "utf8");
    assert.doesNotMatch(sql.replace(/--.*$/gm, ""), /\b(insert|update|delete|drop|alter|create|grant|revoke|truncate)\b/i);
    const rows = async (d: PGlite) => Object.fromEntries((await d.query<{ item: string; valor: string }>(sql)).rows.map((r) => [r.item, r.valor]));
    const after = await rows(await createTestDb());
    assert.equal(after["D182 gestão de contas autorizadas (20261211120000)"], "presente");
    assert.match(after["tabela dani_journeys"], /presente · RLS ligada/);
    assert.match(after["tabela dani_team_answers (Q3–Q6/Q22)"], /presente · RLS ligada/);
    assert.equal(after["políticas nas tabelas da jornada (esperado: 0)"], "0");
    assert.equal(after["colunas progress (20261214120000) · tools (20261215120000)"], "progress presente · tools presente");
    assert.equal(after["dani_schema_version() (esperado pelo app: 3)"], String(DANI_SCHEMA_VERSION));
    assert.equal(after["dani_save com p_tools (13 parâmetros)"], "presente");
    assert.equal(after["dani_load/dani_save executáveis por anon ou authenticated? (esperado: não)"], "não");
    assert.equal(after["dani_admin_detail (20261216120000): presente · anon executa? (esperado: não)"], "presente · anon não");
    assert.equal(after["contagem agregada (jornadas · com plano gerado · respostas comerciais)"], "0 · 0 · 0");
    const before = await rows(await createTestDb((f) => f < "20261211120000"));
    assert.match(before["D182 gestão de contas autorizadas (20261211120000)"], /ausente/);
    assert.match(before["tabela dani_journeys"], /ausente/);
    assert.equal(before["dani_schema_version() (esperado pelo app: 3)"], "ausente");
    assert.match(before["dani_admin_detail (20261216120000): presente · anon executa? (esperado: não)"], /ausente/);
    const partial = await rows(await createTestDb((f) => f < "20261215120000"));
    assert.equal(partial["dani_schema_version() (esperado pelo app: 3)"], "2");
    assert.equal(partial["colunas progress (20261214120000) · tools (20261215120000)"], "progress presente · tools ausente");
  });
});
