/**
 * Porta de entrada + portão SCALE + persistência, juntos, contra Postgres real (PGlite com TODAS as
 * migrations). Sem modo demo e sem Supabase fictício: a sessão é conferida por `my_access()` como a
 * aluna (role authenticated), o fluxo antigo é lido com RLS como a aluna (como `loadStudentState`),
 * e o SCALE é lido pelo mesmo `resolveScaleContext` do servidor, com `rpc` como service_role.
 * O que NÃO cobre: Supabase Auth/HTTP (cookies, PostgREST). Isso fica para a homologação real.
 */
import { before, describe, test } from "node:test";
import assert from "node:assert/strict";
import type { PGlite } from "@electric-sql/pglite";
import { asUser, createAuthUser, createTestDb, grantEntitlement } from "./pg-harness.ts";
import { SCENARIOS } from "../../src/lib/triagem/scenarios.ts";
import { EMPTY_ACCOUNT_SETUP } from "../../src/lib/triagem/account-setup.ts";
import { parseDraft } from "../../src/lib/plano-scale/commands.ts";
import { generateFromStoredDraft, saveTriageDraft, type ScaleRpc } from "../../src/lib/plano-scale/db-store.ts";
import { entryFactsOf, resolveScaleContext, type ContextViewer } from "../../src/lib/plano-scale/context.ts";
import { decideEntry, type EntryDecision, type EntryRoute } from "../../src/lib/plano-scale/entry.ts";
import { SCALE_LEGACY_DECISION, type LegacyDecision } from "../../src/config/scale-lancamento.ts";
import { toPersistedState } from "../../src/lib/data/student-state.ts";
import { EXAMPLE_PROFILES } from "../../src/demo/example-profiles.ts";

let db: PGlite;
const NOW = "2026-12-09T12:00:00.000Z";
/** Configuração final da Vercel (produção), com a decisão A7 = manter (D175). */
const PROD_ENV = { NODE_ENV: "production", MVF_SCALE_MODE: "lancamento", MVF_SCALE_ROLLOUT: "todas", MVF_SCALE_LEGACY: "manter", MVF_GESTAO_MODE: "real" };
/** Convite (D167): implementado, mas só liga com a decisão versionada E a variável em "convite". */
const INVITE = { env: { ...PROD_ENV, MVF_SCALE_LEGACY: "convite" }, legacyDecision: "convite" as LegacyDecision };
const APPROVED = { methodology: "aprovado", firstAccessVideos: "aprovado", legacyTransition: "aprovado", privacyNotice: "aprovado" } as const;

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

/** `getViewer`: sessão + `my_access()` como a própria aluna. */
async function viewerOf(uid: string | null): Promise<ContextViewer> {
  if (!uid) return { kind: "outro" };
  const a = await asUser(db, uid, async (tx) => (await tx.query<{ a: { has_access: boolean } }>("select public.my_access() as a")).rows[0].a);
  return a.has_access === true ? { kind: "member", userId: uid } : { kind: "outro" };
}

/** `loadStudentState`: leitura com a sessão da aluna (RLS). */
async function oldStateOf(uid: string) {
  return asUser(db, uid, async (tx) => {
    const sub = (await tx.query<{ answers: unknown; status: string }>("select answers, status from public.onboarding_submissions where user_id = $1", [uid])).rows[0] ?? null;
    const snap = (await tx.query<{ revision: number }>("select revision from public.user_plan_snapshots where user_id = $1 and is_active", [uid])).rows[0] ?? null;
    const s = toPersistedState({ submission: sub as never, activeRevision: snap?.revision ?? null, progress: [] });
    return { hasOldProfile: s.profile !== null, hasOldPlan: s.revision > 0 };
  });
}

/** Mesma régua do servidor (`hasLegacyPlan`, D176): plano anterior VÁLIDO (snapshot ativo). */
const legacyPlanOf = async (uid: string) =>
  (await db.query<{ n: number }>("select count(*)::int as n from public.user_plan_snapshots where user_id = $1 and is_active", [uid])).rows[0].n > 0;

const ctxOf = (uid: string, o: { env?: Record<string, string>; legacyDecision?: LegacyDecision } = {}) =>
  resolveScaleContext({ env: o.env ?? PROD_ENV, viewer: { kind: "member", userId: uid }, approvals: APPROVED, legacyDecision: o.legacyDecision ?? SCALE_LEGACY_DECISION, rpc: rpcOf(db), hasLegacyPlan: legacyPlanOf });

/** O que o servidor faz em `guardPlanEntry(route)`. */
async function enter(uid: string | null, route: EntryRoute, opts: { env?: Record<string, string>; approvals?: typeof APPROVED | Record<string, string>; rpc?: ScaleRpc | null; legacyDecision?: LegacyDecision } = {}): Promise<EntryDecision> {
  const viewer = await viewerOf(uid);
  if (viewer.kind !== "member") return decideEntry(route, { viewer: "outro", scale: "desligado", hasOldProfile: false, hasOldPlan: false, scaleTriage: "nenhuma", scaleRecord: false });
  const ctx = await resolveScaleContext({
    env: opts.env ?? PROD_ENV,
    viewer,
    approvals: (opts.approvals ?? APPROVED) as typeof APPROVED,
    legacyDecision: opts.legacyDecision ?? SCALE_LEGACY_DECISION,
    rpc: opts.rpc === undefined ? rpcOf(db) : opts.rpc,
    hasLegacyPlan: legacyPlanOf,
  });
  return decideEntry(route, entryFactsOf(ctx, await oldStateOf(viewer.userId)));
}

let n = 0;
async function student(withAccess = true): Promise<string> {
  n++;
  const email = `entrada${n}@example.com`;
  const id = await createAuthUser(db, email);
  if (withAccess) await grantEntitlement(db, id, `o-entrada-${n}`, email);
  return id;
}

async function makeLegacy(uid: string) {
  await db.query("insert into public.onboarding_submissions (user_id, answers, onboarding_version, status, completed_at) values ($1, $2::jsonb, 1, 'completed', now())", [uid, JSON.stringify(EXAMPLE_PROFILES[0].profile)]);
  await db.query("insert into public.user_plan_snapshots (user_id, revision, engine_version, onboarding_version, answers, task_ids, plan) values ($1, 1, 'v1', 1, '{}', '{t-a}', '{\"stages\":[]}')", [uid]);
  await db.query("insert into public.user_task_progress (user_id, task_id, status, completed_at) values ($1, 't-a', 'completed', now())", [uid]);
}

async function draft(uid: string, cursor = "pergunta:nome") {
  const d = parseDraft({ answers: SCENARIOS.C_aprovada_sem_vendas, setup: EMPTY_ACCOUNT_SETUP, videos: { boas_vindas: "pendente", tribo: "pendente" }, cursor, privacyAccepted: true });
  assert.ok(d);
  const r = await saveTriageDraft(rpcOf(db), uid, 0, d, NOW);
  assert.ok(r.ok, "rascunho gravado");
}

const go = (to: string) => ({ kind: "ir", to });
const OPEN = { kind: "abrir" };

before(async () => {
  db = await createTestDb();
});

describe("entrada autenticada com SCALE liberado (produção, banco real)", () => {
  test("aluna nova: Início, Meu Plano, etapa e questionário antigo levam ao primeiro acesso", async () => {
    const uid = await student();
    for (const r of ["inicio", "meu-plano", "meu-plano-etapa", "onboarding"] as const) assert.deepEqual(await enter(uid, r), go("/primeiro-acesso"), r);
    const writes = await db.query<{ n: number }>("select (select count(*) from public.onboarding_submissions where user_id = $1) + (select count(*) from public.scale_triage where user_id = $1) as n", [uid]);
    assert.equal(Number(writes.rows[0].n), 0, "entrar não grava nada");
  });

  test("triagem incompleta: continua no primeiro acesso, e o rascunho gravado volta com o cursor", async () => {
    const uid = await student();
    await draft(uid, "pergunta:seguidores");
    assert.deepEqual(await enter(uid, "inicio"), go("/primeiro-acesso"));
    const t = (await db.query<{ cursor: string; status: string }>("select cursor, status from public.scale_triage where user_id = $1", [uid])).rows[0];
    assert.equal(t.status, "draft");
    assert.equal(t.cursor, "pergunta:seguidores");
  });

  test("plano SCALE montado: Início personalizado; Meu Plano antigo leva ao plano novo; sem questionário antigo", async () => {
    const uid = await student();
    await draft(uid, "revisao");
    const g = await generateFromStoredDraft(rpcOf(db), uid, NOW);
    assert.ok(g.ok, "plano gerado e gravado");
    assert.deepEqual(await enter(uid, "inicio"), OPEN);
    assert.deepEqual(await enter(uid, "meu-plano"), go("/meu-plano/scale"));
    assert.deepEqual(await enter(uid, "onboarding"), go("/inicio"));
  });

  test("convite (D167, desativado na configuração atual): nada é forçado, também com rascunho e plano SCALE", async () => {
    const uid = await student();
    await makeLegacy(uid);
    const all = async (label: string) => {
      for (const r of ["inicio", "meu-plano", "meu-plano-etapa", "onboarding"] as const) assert.deepEqual(await enter(uid, r, INVITE), OPEN, `${label}/${r}`);
    };
    await all("convite");
    const ctx = await ctxOf(uid, INVITE);
    assert.equal(ctx.gate.mode === "persistido" && ctx.gate.invite, true, "convite oferecido");
    await draft(uid);
    await all("rascunho");
    const ctx2 = await ctxOf(uid, INVITE);
    assert.equal(ctx2.gate.mode === "persistido" && ctx2.gate.invite, false, "convite aceito: o Início mostra “continuar”");
    await generateFromStoredDraft(rpcOf(db), uid, NOW);
    await all("plano novo");
    const p = await db.query<{ n: number }>("select count(*)::int as n from public.user_task_progress where user_id = $1 and status = 'completed'", [uid]);
    assert.equal(p.rows[0].n, 1, "progresso anterior preservado");
  });

});

describe("decisão A7 = manter (D175), configuração final de produção", () => {
  const ROUTES = ["inicio", "meu-plano", "meu-plano-etapa", "onboarding"] as const;

  test("aluna nova com SCALE liberado vai direto ao primeiro acesso (sem depender de convite)", async () => {
    const uid = await student();
    const ctx = await ctxOf(uid);
    assert.equal(ctx.gate.mode, "persistido");
    assert.equal(ctx.gate.mode === "persistido" && ctx.gate.invite, false, "nunca convite");
    for (const r of ROUTES) assert.deepEqual(await enter(uid, r), go("/primeiro-acesso"), r);
  });

  test("retomada: triagem incompleta volta ao primeiro acesso com o cursor gravado", async () => {
    const uid = await student();
    await draft(uid, "pergunta:seguidores");
    assert.deepEqual(await enter(uid, "inicio"), go("/primeiro-acesso"));
    assert.equal((await db.query<{ cursor: string }>("select cursor from public.scale_triage where user_id = $1", [uid])).rows[0].cursor, "pergunta:seguidores");
  });

  test("aluna antiga continua no plano anterior: sem SCALE, sem convite, nada redirecionado, progresso intacto", async () => {
    const uid = await student();
    await makeLegacy(uid);
    const ctx = await ctxOf(uid);
    assert.deepEqual(ctx.gate, { mode: "desligado", reason: "aluna do fluxo antigo (transição: manter)" }, "sem cartão de convite (o Início não recebe o SCALE)");
    assert.equal(ctx.member, null);
    for (const r of ROUTES) assert.deepEqual(await enter(uid, r), OPEN, r);
    const p = await db.query<{ n: number }>("select count(*)::int as n from public.user_task_progress where user_id = $1 and status = 'completed'", [uid]);
    assert.equal(p.rows[0].n, 1);
    const w = await db.query<{ n: number }>("select count(*)::int as n from public.scale_triage where user_id = $1", [uid]);
    assert.equal(w.rows[0].n, 0, "entrar não cria nada do SCALE");
  });

  test("questionário antigo respondido SEM plano: inicia o SCALE; o questionário fica guardado (D176)", async () => {
    const uid = await student();
    await db.query("insert into public.onboarding_submissions (user_id, answers, onboarding_version, status, completed_at) values ($1, $2::jsonb, 1, 'completed', now())", [uid, JSON.stringify(EXAMPLE_PROFILES[0].profile)]);
    const ctx = await ctxOf(uid);
    assert.equal(ctx.gate.mode, "persistido");
    assert.equal(ctx.gate.mode === "persistido" && ctx.gate.invite, false, "sem convite");
    for (const r of ROUTES) assert.deepEqual(await enter(uid, r), go("/primeiro-acesso"), r);
    await draft(uid, "pergunta:seguidores");
    assert.deepEqual(await enter(uid, "inicio"), go("/primeiro-acesso"), "retoma a triagem");
    const g = await generateFromStoredDraft(rpcOf(db), uid, NOW);
    assert.ok(g.ok, "plano SCALE montado");
    assert.deepEqual(await enter(uid, "inicio"), OPEN);
    assert.deepEqual(await enter(uid, "meu-plano"), go("/meu-plano/scale"));
    assert.deepEqual(await enter(uid, "onboarding"), go("/inicio"), "nunca volta ao questionário antigo");
    const kept = await db.query<{ n: number }>("select count(*)::int as n from public.onboarding_submissions where user_id = $1 and status = 'completed'", [uid]);
    assert.equal(kept.rows[0].n, 1, "questionário antigo preservado");
  });

  test("aluna antiga com triagem SCALE incompleta (dado preservado): plano anterior intacto, nada forçado", async () => {
    const uid = await student();
    await makeLegacy(uid);
    await draft(uid, "pergunta:seguidores");
    const ctx = await ctxOf(uid);
    assert.equal(ctx.gate.mode === "persistido" && ctx.gate.invite, false, "sem convite; o rascunho é lido");
    assert.equal(ctx.member?.state.triage?.cursor, "pergunta:seguidores");
    for (const r of ROUTES) assert.deepEqual(await enter(uid, r), OPEN, r);
  });

  test("MVF_SCALE_LEGACY=convite sozinho não liga o convite (a decisão versionada é manter)", async () => {
    const uid = await student();
    await makeLegacy(uid);
    const ctx = await ctxOf(uid, { env: INVITE.env });
    assert.equal(ctx.gate.mode, "desligado");
  });

  test("registros SCALE já existentes de aluna antiga são preservados e continuam acessíveis", async () => {
    const uid = await student();
    await makeLegacy(uid);
    await draft(uid, "revisao");
    const g = await generateFromStoredDraft(rpcOf(db), uid, NOW);
    assert.ok(g.ok);
    const before_ = (await db.query<{ n: number }>("select (select count(*) from public.scale_triage where user_id = $1) + (select count(*) from public.scale_records where user_id = $1) as n", [uid])).rows[0].n;
    const ctx = await ctxOf(uid);
    assert.equal(ctx.gate.mode === "persistido" && ctx.gate.invite, false, "segue no plano novo que já tem, sem convite");
    assert.ok(ctx.member?.state.record, "plano SCALE lido");
    for (const r of ROUTES) assert.deepEqual(await enter(uid, r), OPEN, r);
    const after = (await db.query<{ n: number }>("select (select count(*) from public.scale_triage where user_id = $1) + (select count(*) from public.scale_records where user_id = $1) as n", [uid])).rows[0].n;
    assert.equal(Number(after), Number(before_), "nada apagado");
    const p = await db.query<{ n: number }>("select count(*)::int as n from public.user_task_progress where user_id = $1 and status = 'completed'", [uid]);
    assert.equal(p.rows[0].n, 1, "progresso anterior preservado");
  });
});

describe("entrada sem SCALE ou sem acesso", () => {
  test("sem matrícula e matrícula revogada: a porta não age (o layout mostra acesso indisponível) e nada é gravado", async () => {
    const none = await student(false);
    assert.deepEqual(await enter(none, "inicio"), OPEN);
    const revoked = await student();
    await db.query("update public.purchase_entitlements set access_state = 'revoked' where user_id = $1", [revoked]);
    assert.deepEqual(await enter(revoked, "inicio"), OPEN);
    assert.deepEqual(await enter(null, "inicio"), OPEN, "anônima");
  });

  test("SCALE desligado, aprovações pendentes ou fora do grupo: aluna nova segue o fluxo antigo (como antes)", async () => {
    const uid = await student();
    assert.deepEqual(await enter(uid, "inicio", { env: { NODE_ENV: "production" } }), go("/onboarding"));
    assert.deepEqual(await enter(uid, "inicio", { approvals: { ...APPROVED, privacyNotice: "aguardando_aprovacao" } }), go("/onboarding"));
    assert.deepEqual(await enter(uid, "inicio", { env: { ...PROD_ENV, MVF_SCALE_ROLLOUT: "" } }), go("/onboarding"));
    assert.deepEqual(await enter(uid, "inicio", { rpc: null }), go("/onboarding"), "sem chave de serviço");
  });

  test("falha de consulta ao banco é ERRO, nunca “sem plano” (não manda ao questionário antigo)", async () => {
    const uid = await student();
    const down: ScaleRpc = async () => {
      throw Object.assign(new Error("fetch failed"), { code: "" });
    };
    await assert.rejects(enter(uid, "inicio", { rpc: down }));
    const real = rpcOf(db);
    const flaky: ScaleRpc = async (name, args) => {
      if (name === "scale_load") throw new Error("canceling statement due to statement timeout");
      return real(name, args);
    };
    await assert.rejects(enter(uid, "inicio", { rpc: flaky }));
    await assert.rejects(
      resolveScaleContext({ env: PROD_ENV, viewer: { kind: "member", userId: uid }, approvals: APPROVED, legacyDecision: SCALE_LEGACY_DECISION, rpc: real, hasLegacyPlan: async () => { throw new Error("Falha ao verificar o plano anterior."); } }),
    );
  });

  test("só a função SCALE ausente (migration não aplicada) desliga", async () => {
    const uid = await student();
    const missing: ScaleRpc = async () => {
      throw Object.assign(new Error("Could not find the function public.scale_schema_version without parameters in the schema cache"), { code: "PGRST202" });
    };
    assert.deepEqual(await enter(uid, "inicio", { rpc: missing }), go("/onboarding"));
  });
});
