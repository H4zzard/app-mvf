/** Comunidade real e turmas (D201): regras puras, mesma fonte de produtos no código e no banco, fronteiras de segurança. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { TURMAS, productForTurma, turmaFromProducts } from "../../config/turmas.ts";
import { announcementChannelFor, canPost, CHANNELS, checkMessage, checkName, mergeLatest, mergeOlder, parseFeed, parseMe, pickTab, visibleChannels, type CommunityMessage } from "./rules.ts";
import { manualEntitlement, parseManualAccount } from "../admin/manual-account.ts";
import { can } from "../auth/permissions.ts";

const read = (p: string) => readFileSync(fileURLToPath(new URL(`../../../${p}`, import.meta.url)), "utf8");
const MVF = "73e13b60-f6cb-11f0-ad0a-a7eee4c88b39";
const SCALE = "3b23cf60-e512-11f0-85d7-73a1fe40d39f";

test("turma pelo produto da Kiwify informado pelo operador; SCALE vence; desconhecido/manual antigo = nenhuma", () => {
  assert.equal(turmaFromProducts([MVF]), "mvf");
  assert.equal(turmaFromProducts([SCALE]), "scale");
  assert.equal(turmaFromProducts([MVF, SCALE]), "scale");
  assert.equal(turmaFromProducts(["manual"]), null);
  assert.equal(turmaFromProducts(["outro"]), null);
  assert.equal(productForTurma("mvf"), MVF);
  assert.equal(productForTurma("scale"), SCALE);
});

test("migration grava os MESMOS produtos de turmas.ts", () => {
  const sql = read("supabase/migrations/20261222120000_comunidade_e_turmas.sql");
  for (const t of TURMAS) for (const id of t.productIds) assert.match(sql, new RegExp(`'${id}', '${t.id}'`), `${t.id} ${id}`);
});

test("canais: cada turma vê só os seus avisos; equipe vê todos; só quem anuncia publica aviso", () => {
  const ids = (me: Parameters<typeof visibleChannels>[0]) => visibleChannels(me).map((c) => c.id);
  // D202: sem chat geral; a Tribo abre em Lives.
  assert.deepEqual(ids({ turma: "mvf", staff: false }), ["avisos-mvf"]);
  // D203: a turma SCALE vê tudo do SCALE e do MVF.
  assert.deepEqual(ids({ turma: "scale", staff: false }), ["avisos-mvf", "avisos-scale"]);
  assert.deepEqual(ids({ turma: null, staff: false }), []);
  assert.deepEqual(ids({ turma: null, staff: true }), ["avisos-mvf", "avisos-scale"]);
  assert.equal(pickTab("avisos-scale", { turma: "mvf", staff: false }), "lives");
  assert.equal(pickTab("avisos-scale", { turma: "scale", staff: false }), "avisos-scale");
  assert.equal(pickTab("avisos-mvf", { turma: "scale", staff: false }), "avisos-mvf");
  assert.equal(pickTab("geral", { turma: "scale", staff: true }), "lives");
  assert.equal(pickTab(null, { turma: "mvf", staff: false }), "lives");
  const avisos = CHANNELS.find((c) => c.id === "avisos-mvf")!;
  assert.equal(canPost(avisos, { canAnnounce: false }), false);
  assert.equal(canPost(avisos, { canAnnounce: true }), true);
  assert.ok(CHANNELS.every((c) => c.announcements));
  assert.equal(announcementChannelFor("scale"), "avisos-scale");
  assert.equal(announcementChannelFor(null), null);
});

test("mensagem: limpa, limita e bloqueia dado sensível; nome sem e-mail nem link", () => {
  assert.deepEqual(checkMessage("  oi\n\n\n\ntudo bem?  "), { ok: true, body: "oi\n\ntudo bem?" });
  assert.equal(checkMessage("   ").ok, false);
  assert.equal(checkMessage("x".repeat(1001)).ok, false);
  const s = checkMessage("meu cpf 123.456.789-09");
  assert.ok(!s.ok && s.error === "sensivel");
  assert.deepEqual(checkName("  Ana   Paula "), { ok: true, name: "Ana Paula" });
  for (const bad of ["A", "ana@x.com", "https://x", "x".repeat(41)]) assert.equal(checkName(bad).ok, false, bad);
});

test("feed: fail-closed, ordem cronológica, tags só equipe/scale; junção sem perder antigas nem manter ocultadas", () => {
  assert.equal(parseMe(null), null);
  assert.deepEqual(parseMe({ turma: "x", staff: "sim" }), { turma: null, staff: false, canAnnounce: false, canModerate: false, name: null });
  const raw = [
    { id: 3, channel: "avisos-mvf", body: "c", created_at: "2026-12-22T10:00:00Z", author_name: "Ana", tag: "scale", mine: false, can_hide: false },
    { id: 2, channel: "avisos-mvf", body: "b", created_at: "2026-12-22T09:00:00Z", author_name: "", tag: "admin", mine: true, can_hide: true },
    { id: "x", channel: "avisos-mvf", body: "?" },
    { id: 9, channel: "outro", body: "z", created_at: "2026-12-22T09:00:00Z" },
  ];
  const f = parseFeed(raw);
  assert.deepEqual(f.map((m) => m.id), [2, 3]);
  assert.equal(f[0].authorName, "Aluna MVF");
  assert.equal(f[0].tag, null);
  assert.equal(f[1].tag, "scale");
  const m = (id: number) => ({ ...f[0], id }) as CommunityMessage;
  assert.deepEqual(mergeLatest([m(1), m(2), m(3), m(4)], [m(2), m(4), m(5)]).map((x) => x.id), [1, 2, 4, 5]);
  assert.deepEqual(mergeLatest([m(1)], []), []);
  assert.deepEqual(mergeOlder([m(3), m(4)], [m(1), m(2), m(3)]).map((x) => x.id), [1, 2, 3, 4]);
});

test("conta manual: só admin; validação; mesmo pedido do CLI; produto da turma", () => {
  assert.equal(can(["admin"], "students:manage"), true);
  for (const r of ["expert", "support", "moderator", "student"] as const) assert.equal(can([r], "students:manage"), false, r);
  const ok = parseManualAccount({ name: "  Maria  Exemplo ", email: " Maria@Example.COM ", turma: "scale", invite: "sim" });
  assert.ok(ok.ok);
  assert.deepEqual(ok.input, { name: "Maria Exemplo", email: "maria@example.com", turma: "scale", invite: true });
  const bad = parseManualAccount({ name: "M", email: "x", turma: "elite" });
  assert.ok(!bad.ok && bad.errors.name && bad.errors.email && bad.errors.turma);
  const e = manualEntitlement({ email: "maria@example.com", turma: "mvf" }, "u", "manual-abc", "2026-12-22T00:00:00Z");
  assert.equal(e.product_id, MVF);
  assert.equal(e.source, "manual");
  assert.equal(e.access_state, "active");
  const server = read("src/lib/contas-manuais/server.ts");
  assert.match(server, /^import "server-only";/);
  assert.match(server, /gestaoViewer\("students:manage"\)/);
  assert.match(server, /createHash\("sha256"\)\.update\(email\)\.digest\("hex"\)\.slice\(0, 16\)/);
  assert.match(read("scripts/access.ts"), /createHash\("sha256"\)\.update\(email\)\.digest\("hex"\)\.slice\(0, 16\)/);
  assert.match(server, /shouldCreateUser: false/);
});

test("fronteiras: comunidade só com a sessão da pessoa (sem service role); cliente não importa servidor; sem armazenamento local", () => {
  const server = read("src/lib/comunidade/server.ts");
  assert.match(server, /^import "server-only";/);
  assert.doesNotMatch(server, /supabase\/admin|service_role|SERVICE_ROLE/);
  const chat = read("src/components/comunidade-real/community-chat.tsx");
  assert.doesNotMatch(chat, /comunidade\/server|supabase|localStorage|sessionStorage/);
  const actions = read("src/app/(app)/comunidade/actions.ts");
  assert.match(actions, /^"use server";/);
  assert.match(actions, /checkMessage/);
  // Demo continua com a tela de exemplo; conta real nunca recebe fixture.
  const page = read("src/app/(app)/comunidade/page.tsx");
  assert.match(page, /viewer\.kind === "demo"\) return <CommunityView/);
  assert.match(page, /"inativa"\) return <FeaturePlaceholder/);
});
