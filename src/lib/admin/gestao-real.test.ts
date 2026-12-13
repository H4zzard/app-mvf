/**
 * Gestão REAL (Etapa 06, Marco 06.4): portão, parâmetros e projeções. Dados fictícios.
 * O papel e a auditoria no banco são testados em supabase/tests/scale.test.ts.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { readConfig } from "../config/env.ts";
import { denyAdminDemoRequest, denyAnonymousGestao, gestaoRealAllowed } from "./access.ts";
import { accessOrigins, parseListParams, toStaffMessages, toStudentDetail, toStudentRows } from "./gestao-real.ts";
import { SCENARIOS } from "../triagem/scenarios.ts";
import { buildSubmission } from "../triagem/contract.ts";
import { EMPTY_ACCOUNT_SETUP } from "../triagem/account-setup.ts";
import { composeRecord } from "../plano-scale/generation.ts";
import { METHODOLOGY_VERSION } from "../plano-scale/catalog.ts";

const SUPA = { NEXT_PUBLIC_SUPABASE_URL: "https://exemplo.supabase.co", NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "chave-publica-ficticia" };

test("modo real: só com MVF_GESTAO_MODE=real E Supabase; nunca em demo", () => {
  assert.equal(readConfig({ NODE_ENV: "production", ...SUPA }).gestaoReal, false);
  assert.equal(readConfig({ NODE_ENV: "production", ...SUPA, MVF_GESTAO_MODE: "real" }).gestaoReal, true);
  assert.equal(readConfig({ NODE_ENV: "production", MVF_GESTAO_MODE: "real" }).gestaoReal, false, "sem Supabase");
  assert.equal(readConfig({ NODE_ENV: "development", MVF_DEMO_MODE: "true", ...SUPA, MVF_GESTAO_MODE: "real" }).gestaoReal, false, "demo nunca é real");
  assert.equal(gestaoRealAllowed({ gestaoReal: true, authMode: "demo" }), false);
});

test("Proxy (D192): no modo real existem as 12 áreas da Gestão real; caminho desconhecido = 404", () => {
  const real = readConfig({ NODE_ENV: "production", ...SUPA, MVF_GESTAO_MODE: "real" });
  for (const p of ["/gestao", "/gestao/alunas", "/gestao/alunas/abc", "/gestao/atendimentos", "/gestao/atendimentos/x", "/gestao/cursos", "/gestao/produtos", "/gestao/virais", "/gestao/roteiros", "/gestao/jornada", "/gestao/alteracoes", "/gestao/lives", "/gestao/comunidade", "/gestao/auditoria", "/gestao/metodologia"])
    assert.equal(denyAdminDemoRequest(p, real), false, p);
  for (const p of ["/gestao/alunasx", "/gestao/configuracoes", "/gestao/x"]) assert.equal(denyAdminDemoRequest(p, real), true, p);
  const prod = readConfig({ NODE_ENV: "production", ...SUPA });
  assert.equal(denyAdminDemoRequest("/gestao/alunas", prod), true, "sem o modo real: 404");
});

test("parâmetros: busca limpa e limitada; página válida", () => {
  assert.deepEqual(parseListParams({ q: "  maria\u0000 ", pagina: "2" }), { search: "maria", filter: "todas", page: 2, offset: 20 });
  assert.equal(parseListParams({ filtro: "teste" }).filter, "teste");
  for (const filtro of ["", "todo-mundo", "compradoras'--"]) assert.equal(parseListParams({ filtro }).filter, "todas", filtro);
  assert.equal(parseListParams({ q: "x".repeat(500) }).search.length, 80);
  for (const pagina of ["0", "-1", "abc", "99999"]) assert.equal(parseListParams({ pagina }).page, 1, pagina);
});

test("lista: só campos de resumo", () => {
  const rows = toStudentRows([{ user_id: "u1", display_name: "Aluna Fictícia", email: "a@example.com", has_access: true, triage_status: "completed", record_revision: 3, rollout: true, answers: { segredo: 1 } }]);
  assert.deepEqual(Object.keys(rows[0]).sort(), ["access", "cohort", "email", "hasAccess", "hasPlan", "methodologyVersion", "name", "nameSource", "triage", "updatedAt", "userId"]);
  assert.equal(rows[0].triage, "entregue");
  // Sem o resumo (banco antigo): situação vem de has_access; nada inventado.
  assert.deepEqual(rows[0].access, { kiwify: false, manual: false, state: "ativo", roles: [], testLabel: null, rollout: true });
});

test("contas autorizadas (D182): origem, papéis e situação; manual não é compra", () => {
  const [r] = toStudentRows([{ user_id: "u2", email: "b@example.com", has_access: false, access: { kiwify: false, manual: true, state: "revogado", roles: ["support", "admin", "hacker", "student"], test_label: "expert", rollout: false } }]);
  assert.deepEqual(r.access, { kiwify: false, manual: true, state: "revogado", roles: ["support", "admin"], testLabel: "expert", rollout: false });
  assert.deepEqual(accessOrigins(r.access), ["Acesso manual"]);
  assert.equal(r.triage, "sem triagem");
  assert.deepEqual(accessOrigins({ kiwify: true, manual: true, state: "ativo", roles: [], testLabel: null, rollout: false }), ["Compra Kiwify", "Acesso manual"]);
  assert.deepEqual(accessOrigins({ kiwify: false, manual: false, state: "ativo", roles: ["expert"], testLabel: null, rollout: false }), ["Equipe"]);
  const d = toStudentDetail({ profile: { email: "c@example.com", has_access: true }, access: { roles: ["expert"], state: "ativo" }, triage: null, record: null, history: [] }, "2026-12-11T12:00:00.000Z", METHODOLOGY_VERSION);
  assert.ok(d);
  assert.deepEqual([d.triage, d.plan, d.access.roles], [null, null, ["expert"]]);
});

test("detalhe: plano recalculado pelo motor; versão antiga sinalizada; dados da equipe só se vierem", () => {
  const sub = buildSubmission(SCENARIOS.D_ja_vende, EMPTY_ACCOUNT_SETUP);
  assert.ok(sub.ok);
  const rec = composeRecord(null, sub.submission.planInput, "2026-12-08T10:00:00.000Z");
  const raw = {
    profile: { display_name: "Aluna", email: "a@example.com", has_access: true },
    triage: { status: "completed", answers: { nome: "Aluna" }, privacy_version: "v1", privacy_ack_at: "2026-12-08T10:00:00Z" },
    team: null,
    record: { revision: 2, journey_id: rec.journeyId, methodology_version: "metodologia-antiga", engine_version: rec.engineVersion, plan_input: rec.input, progress: rec.progress },
    history: [{ revision: 1, journey_id: rec.journeyId, methodology_version: "metodologia-antiga", created_at: "2026-12-08T10:00:00Z" }],
  };
  const d = toStudentDetail(raw, "2026-12-08T12:00:00.000Z", METHODOLOGY_VERSION);
  assert.ok(d?.plan);
  assert.equal(d.plan.stale, true);
  assert.ok(d.plan.total > 0 && d.plan.next);
  assert.equal(d.team, null);
  assert.equal(toStudentDetail({}, "2026-12-08T12:00:00.000Z", METHODOLOGY_VERSION), null);
});

test("Nina para a equipe: só autor, texto e hora (sem provedor, modelo, tokens, fontes)", () => {
  const msgs = toStaffMessages([
    { sender: "student", content: "Oi", created_at: "t1", meta: { provider: "deepseek", tokens: 99 }, sources: ["x"] },
    { sender: "assistant", content: "Olá!", created_at: "t2", meta: { model: "m" }, actions: [{ type: "lesson" }] },
    { sender: "system", content: "Encerrado", created_at: "t3" },
  ]);
  assert.deepEqual(msgs.map((m) => m.author), ["Aluna", "Nina", "Sistema"]);
  assert.ok(!/deepseek|tokens|model|sources|provider/.test(JSON.stringify(msgs)));
});

test("telas reais: leem com a sessão da equipe (nunca service role) e conferem a permissão", () => {
  const root = fileURLToPath(new URL("../../", import.meta.url));
  const server = readFileSync(join(root, "lib/admin/gestao-server.ts"), "utf8");
  assert.ok(!/supabase\/admin|createSupabaseAdminClient|SERVICE_ROLE/.test(server));
  assert.match(server, /gestaoViewer\("students:read"\)/);
  assert.match(server, /gestaoViewer\("support:history"\)/);
  const pages = join(root, "app/(gestao)/gestao");
  // D192: as ferramentas existem nos dois modos; a área confere a permissão REAL (areaAccess) e nunca usa service role.
  for (const dir of ["cursos", "produtos", "virais", "roteiros", "jornada", "alteracoes", "metodologia", "lives", "comunidade", "auditoria"]) {
    const src = readFileSync(join(pages, dir, "page.tsx"), "utf8");
    assert.match(src, /await areaAccess\("(content:edit|community:moderate|audit:read)"\)/, `${dir}: confere a permissão`);
    assert.ok(!/supabase\/admin|createSupabaseAdminClient|SERVICE_ROLE/.test(src), `${dir}: sem service role`);
  }
  for (const dir of ["virais", "jornada", "lives", "comunidade", "auditoria"]) {
    const src = readFileSync(join(pages, dir, "page.tsx"), "utf8");
    assert.ok(!/@\/demo\/|fixture/i.test(src), `${dir}: nada de dado de exemplo`);
    assert.match(src, /access\.kind === "demo"\) notFound\(\)/, `${dir}: não existe na demo`);
  }
  const gestao = readFileSync(join(root, "lib/gestao-conteudo/gestao.ts"), "utf8");
  assert.ok(!/supabase\/admin|createSupabaseAdminClient|SERVICE_ROLE/.test(gestao), "conteúdo: sessão da equipe, nunca service role");
  assert.match(gestao, /gestaoViewer\(NEED\[op\]\)/);
  for (const dir of ["alunas", "atendimentos"]) {
    const src = [readFileSync(join(pages, dir, "page.tsx"), "utf8"), ...readdirSync(join(pages, dir)).filter((d) => d.startsWith("[")).map((d) => readFileSync(join(pages, dir, d, "page.tsx"), "utf8"))].join("\n");
    assert.ok(!/@\/demo\/|fixture|exemplo/i.test(src), `${dir}: nada de dado de exemplo`);
    assert.match(src, /gestao-server/);
  }
});

test("todas as páginas do /gestao leem a sessão: precisa de limite de Suspense (loading.tsx) acima delas", () => {
  const root = fileURLToPath(new URL("../../", import.meta.url));
  const src = readFileSync(join(root, "app/(gestao)/gestao/loading.tsx"), "utf8");
  assert.match(src, /export default function Loading/);
});

test("Proxy: /gestao sem sessão = 404 real (antes de renderizar); com sessão, segue para o servidor decidir", () => {
  const real = readConfig({ NODE_ENV: "production", ...SUPA, MVF_GESTAO_MODE: "real" });
  for (const p of ["/gestao", "/gestao/alunas", "/gestao/alunas/x", "/gestao/atendimentos"]) {
    assert.equal(denyAnonymousGestao(p, real, false), true, p);
    assert.equal(denyAnonymousGestao(p, real, true), false, p);
  }
  assert.equal(denyAnonymousGestao("/inicio", real, false), false, "outras rotas: login, como sempre");
  const demo = readConfig({ NODE_ENV: "development", MVF_DEMO_MODE: "true", MVF_ADMIN_DEMO: "true" });
  assert.equal(denyAnonymousGestao("/gestao", demo, false), false, "painel demonstrativo local não usa sessão Supabase");
  const proxy = readFileSync(fileURLToPath(new URL("../../proxy.ts", import.meta.url)), "utf8");
  assert.match(proxy, /denyAnonymousGestao\(pathname, config, signedIn\)/);
});
