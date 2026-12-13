/**
 * Gestão real de conteúdo (D192) — regras puras: uma lista por tipo (base + publicado), validação com os
 * validadores do app, presets publicados na IA, lives oficiais e menu filtrado pelo papel real.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { officialCatalogFile } from "../catalog/index.ts";
import { officialProductsFile } from "../products/index.ts";
import { viralsFile } from "../virais/index.ts";
import { BASE_PRESETS, PRESET_STRUCTURE, isBuiltInPreset } from "../studio-ai/presets.ts";
import { ANGLES, defaultRecordingBrief } from "../studio/recording-scripts.ts";
import { buildScriptMessages, parseScriptInput, requestedAngles, MAX_SCRIPTS } from "../studio-ai/prompt.ts";
import { permissionsOf } from "../auth/permissions.ts";
import { GESTAO_NAV, navFor, permissionForPath } from "../admin/gestao-nav.ts";
import { changedFields, editorialState, mergeOverlay, overlayFromRows, toContentRow, type ContentRow } from "./kinds.ts";
import { effectiveCatalogFile, effectiveLives, effectivePresets, effectiveProducts, effectiveVirals } from "./effective.ts";
import { checkId, normalizeForPublish, validateContent, type ValidateContext } from "./validate.ts";
import { livePhase, liveLinks, parseLive, splitLives } from "./lives.ts";
import { seedItems, SEEDABLE_KINDS } from "./seed.ts";

const ctx: ValidateContext = { catalogFile: officialCatalogFile, hasAsset: (id) => id.startsWith("r2-"), isOfficialProduct: (id) => officialProductsFile.products.some((p) => p.id === id) };
const row = (over: Partial<ContentRow>): ContentRow => ({ kind: "aula", id: "x", state: "rascunho", published: null, publishedVersion: 0, publishedAt: null, draft: null, draftAt: null, lastError: null, origin: "gestao", revision: 1, updatedAt: null, ...over });

test("estado editorial: rascunho, pendente, publicado, despublicado, erro", () => {
  assert.equal(editorialState(row({})), "rascunho");
  assert.equal(editorialState(row({ state: "publicado", published: {} })), "publicado");
  assert.equal(editorialState(row({ state: "publicado", published: {}, draft: {} })), "pendente");
  assert.equal(editorialState(row({ state: "despublicado", published: {} })), "despublicado");
  assert.equal(editorialState(row({ state: "publicado", published: {}, lastError: "x" })), "erro");
  assert.equal(toContentRow({ kind: "outro", id: "x" }), null);
  assert.deepEqual(changedFields({ a: 1, b: 2 }, { a: 1, b: 3, c: 4 }), ["b", "c"]);
});

test("mescla base + publicado: UMA lista; rascunho nunca aparece; base tirada do ar some; sem overlay = base", () => {
  const base = [{ id: "a", v: 1 }, { id: "b", v: 1 }, { id: "c", v: 1 }];
  const adapt = (d: Record<string, unknown>) => ({ id: String(d.id), v: Number(d.v) });
  assert.deepEqual(mergeOverlay(base, null, adapt), base);
  const merged = mergeOverlay(base, { items: [{ id: "a", data: { id: "a", v: 2 }, version: 2 }, { id: "novo", data: { id: "novo", v: 9 }, version: 1 }], hidden: ["b"] }, adapt);
  assert.deepEqual(merged, [{ id: "a", v: 2 }, { id: "c", v: 1 }, { id: "novo", v: 9 }]);
  // Rascunho de item NOVO (só na Gestão) não entra; rascunho de item da base mantém o publicado/base.
  const rows = [row({ id: "a", origin: "seed", state: "publicado", published: { id: "a", v: 5 }, draft: { id: "a", v: 6 } }), row({ id: "z", draft: { id: "z", v: 1 } })];
  assert.deepEqual(mergeOverlay(base, overlayFromRows(rows), adapt), [{ id: "a", v: 5 }, { id: "b", v: 1 }, { id: "c", v: 1 }]);
});

test("catálogo de aulas efetivo: base intacta sem banco; aula editada aparece; módulo fora do ar leva as aulas junto", () => {
  const same = effectiveCatalogFile(officialCatalogFile, null, null);
  assert.equal(same.file.lessons.length, 71);
  assert.equal(same.file.modules.filter((m) => same.file.lessons.some((l) => l.moduleId === m.id)).length, 12);
  const first = officialCatalogFile.lessons[0];
  const edited = effectiveCatalogFile(officialCatalogFile, null, { items: [{ id: first.id, data: { ...first, title: "Título revisado" }, version: 2 }], hidden: [] });
  assert.equal(edited.fallback, false);
  assert.equal(edited.file.lessons.find((l) => l.id === first.id)?.title, "Título revisado");
  assert.equal(edited.file.lessons.length, 71, "IDs e demais aulas preservados");
  const mod = first.moduleId;
  const hidden = effectiveCatalogFile(officialCatalogFile, { items: [], hidden: [mod] }, null);
  assert.ok(!hidden.file.lessons.some((l) => l.moduleId === mod));
  assert.ok(!hidden.file.modules.some((m) => m.id === mod));
});

test("validação: rascunho com pendências; publicar exige zero erros; ID não muda; normaliza aprovação", () => {
  const l = officialCatalogFile.lessons[0];
  assert.equal(validateContent("aula", l.id, { ...l, title: "Novo título" }, ctx, true).ok, true);
  const bad = validateContent("aula", l.id, { ...l, moduleId: "m-inexistente" }, ctx, true);
  assert.equal(bad.ok, false);
  assert.ok(!bad.ok && bad.errors.some((e) => /moduleId inexistente/.test(e)));
  assert.ok(!validateContent("aula", l.id, { ...l, id: "l-outro" }, ctx, false).ok, "ID não muda");
  assert.equal(checkId("aula", "Inválido"), "ID: minúsculas, números e hífen (até 80).");
  assert.match(String(checkId("modulo", "l-errado")), /m-nome-do-modulo/);
  const noVideo = validateContent("aula", l.id, { ...l, media: { kind: "proprio", assetId: "x-nao-existe" } }, ctx, true);
  assert.ok(!noVideo.ok && noVideo.errors.some((e) => /arquivo não encontrado/.test(e)));
  const p = officialProductsFile.products[0];
  assert.equal(normalizeForPublish("produto", { ...p }).approval, "aprovado");
  assert.equal(normalizeForPublish("viral", { status: "rascunho" }).status, "publicado");
  const dani = validateContent("dani", "proposta-b07", { title: "Mudar título", target: "B07", current: "", proposed: "x", reason: "teste" }, ctx, true);
  assert.ok(!dani.ok && dani.errors.some((e) => /não são aplicadas pela Gestão/.test(e)), "proposta da jornada nunca é publicada pela Gestão");
  assert.equal(validateContent("dani", "proposta-b07", { title: "Mudar título", target: "B07", current: "", proposed: "x", reason: "teste" }, ctx, false).ok, true);
});

test("produtos e virais efetivos: publicado = aprovado/publicado; inválido é ignorado (nunca quebra a tela)", () => {
  const p = officialProductsFile.products[0];
  const out = effectiveProducts(officialProductsFile.products, { items: [{ id: p.id, data: { ...p }, version: 2 }], hidden: [] });
  assert.equal(out.find((x) => x.id === p.id)?.approval, "aprovado");
  const broken = effectiveProducts(officialProductsFile.products, { items: [{ id: p.id, data: { id: p.id, name: 1 }, version: 3 }], hidden: [] });
  assert.equal(broken.some((x) => x.id === p.id), false, "dado inválido do banco não aparece");
  assert.equal(effectiveVirals(viralsFile.videos, null).length, 9);
  assert.equal(viralsFile.videos.filter((v) => v.status === "publicado").length, 9, "os 9 virais publicados continuam");
});

test("presets: os 13 originais são a base, intactos; publicados (editados/novos) chegam à IA; despublicado sai", () => {
  assert.equal(BASE_PRESETS.length, 13);
  assert.deepEqual(BASE_PRESETS.map((p) => p.id), ANGLES.map((a) => a.id));
  for (const p of BASE_PRESETS) assert.equal(p.structure, PRESET_STRUCTURE[p.id]);
  assert.deepEqual(effectivePresets(null).map((p) => p.id), ANGLES.map((a) => a.id));
  const novo = { id: "antes-e-depois-honesto", title: "Rotina da semana", category: "historia", structure: "Mostra a rotina de uma semana usando só o modo de uso informado.", instructions: "", example: "", firstPerson: true, warning: null, order: 50 };
  const presets = effectivePresets({ items: [{ id: novo.id, data: novo, version: 1 }, { id: "rotina", data: { ...BASE_PRESETS[0], title: "Na minha rotina (v2)" }, version: 2 }], hidden: ["unboxing"] });
  assert.ok(presets.some((p) => p.id === novo.id));
  assert.equal(presets.find((p) => p.id === "rotina")?.title, "Na minha rotina (v2)");
  assert.ok(!presets.some((p) => p.id === "unboxing"));
  assert.equal(isBuiltInPreset(novo.id), false);

  const brief = { ...defaultRecordingBrief(), productName: "Creme X", description: "Creme de textura leve para as mãos.", howToUse: "Aplique uma pequena quantidade nas mãos." };
  const req = { mode: "dez" as const, brief: brief as never, viral: null, presets };
  const angles = requestedAngles(req);
  assert.ok(angles.length <= MAX_SCRIPTS);
  assert.equal(angles[0], novo.id, "preset novo publicado entra no pedido");
  assert.ok(!angles.includes("unboxing"), "despublicado nunca vai à IA");
  const msg = JSON.parse(buildScriptMessages(req)[1].content) as { PRESETS: { preset: string; nome: string; referencia_de_estrutura: unknown }[] };
  const sent = msg.PRESETS.find((p) => p.preset === novo.id);
  assert.equal(sent?.referencia_de_estrutura, null, "preset novo não tem modelo local");
  assert.equal(msg.PRESETS.find((p) => p.preset === "rotina")?.nome, "Na minha rotina (v2)");
  // Variação só com preset publicado.
  const raw = { mode: "variacao", brief, viralId: null, angle: "unboxing", avoid: [] };
  assert.equal(parseScriptInput(raw, presets.map((p) => p.id)), null);
  assert.ok(parseScriptInput({ ...raw, angle: novo.id }, presets.map((p) => p.id)));
});

test("lives oficiais: validação, fases (cancelada), links só quando cabem, ordem", () => {
  const ok = { id: "live-1", title: "Live de dúvidas", kind: "live", host: "Equipe MVF", description: "", date: "2027-01-10", time: "20:00", durationMin: 60, streamUrl: "https://exemplo.com/live", replayUrl: null, replayAuthorized: false, cancelled: false, ended: false };
  const live = parseLive(ok).live!;
  assert.ok(live);
  assert.ok(parseLive({ ...ok, streamUrl: "http://inseguro.com" }).errors.length);
  assert.ok(parseLive({ ...ok, replayAuthorized: true }).errors.some((e) => /link da gravação/.test(e)));
  const start = Date.parse("2027-01-10T20:00:00-03:00");
  assert.equal(livePhase(live, start - 1), "agendado");
  assert.equal(livePhase(live, start + 1), "ao_vivo");
  assert.equal(livePhase(live, start + 61 * 60_000), "encerrado");
  assert.equal(livePhase({ ...live, cancelled: true }, start - 1), "cancelada");
  assert.equal(liveLinks(live, start - 1).stream, "https://exemplo.com/live");
  assert.equal(liveLinks({ ...live, cancelled: true }, start - 1).stream, null);
  assert.equal(liveLinks({ ...live, replayUrl: "https://exemplo.com/rep", replayAuthorized: true }, start + 2 * 3600_000).replay, "https://exemplo.com/rep");
  assert.equal(liveLinks({ ...live, replayUrl: "https://exemplo.com/rep", replayAuthorized: false }, start + 2 * 3600_000).replay, null);
  const later = { ...live, id: "live-2", date: "2027-02-01" };
  assert.deepEqual(splitLives([later, live], start - 1).upcoming.map((l) => l.id), ["live-1", "live-2"]);
  assert.deepEqual(effectiveLives(null), [], "sem lives publicadas, nada (nunca exemplo)");
});

test("base inicial: mesmos IDs do repositório; publicado = o que as alunas já veem hoje", () => {
  assert.deepEqual([...SEEDABLE_KINDS], ["modulo", "aula", "produto", "viral", "preset"]);
  assert.equal(seedItems("aula").length, 71);
  assert.ok(seedItems("aula").every((s) => s.published));
  assert.deepEqual(seedItems("aula").map((s) => s.id), officialCatalogFile.lessons.map((l) => l.id));
  assert.equal(seedItems("viral").filter((s) => s.published).length, 9);
  assert.equal(seedItems("preset").length, 13);
  for (const s of seedItems("produto")) assert.equal(s.published, (s.data as { approval: string }).approval === "aprovado");
});

test("menu da Gestão: 12 áreas; cada papel vê só o que pode; caminho desconhecido = null (404)", () => {
  assert.equal(GESTAO_NAV.length, 12);
  assert.deepEqual(navFor(permissionsOf(["admin"])).map((i) => i.label), GESTAO_NAV.map((i) => i.label));
  assert.deepEqual(navFor(permissionsOf(["support"])).map((i) => i.href), ["/gestao", "/gestao/alunas", "/gestao/atendimentos"]);
  assert.deepEqual(navFor(permissionsOf(["moderator"])).map((i) => i.href), ["/gestao", "/gestao/comunidade"]);
  assert.ok(navFor(permissionsOf(["expert"])).some((i) => i.href === "/gestao/cursos"));
  assert.ok(!navFor(permissionsOf(["expert"])).some((i) => i.href === "/gestao/auditoria"));
  assert.deepEqual(navFor(permissionsOf(["student"])), []);
  assert.equal(permissionForPath("/gestao/cursos"), "content:edit");
  assert.equal(permissionForPath("/gestao/alunas/123"), "students:read");
  assert.equal(permissionForPath("/gestao/metodologia"), "content:edit");
  assert.equal(permissionForPath("/gestao/qualquer"), null);
});

test("sem perfil simulado nem dado de exemplo na Gestão real; leitura das alunas com sessão (nunca service role)", () => {
  const shell = readFileSync("src/components/gestao/gestao-shell.tsx", "utf8");
  assert.ok(!/Perfil simulado|ADMIN_PROFILES|useAdmin/.test(shell));
  const published = readFileSync("src/lib/gestao-conteudo/published.ts", "utf8");
  assert.ok(!/supabase\/admin|createSupabaseAdminClient|SERVICE_ROLE/.test(published));
  assert.match(published, /rpc\("content_published"/);
  const probe = readFileSync("src/lib/gestao-conteudo/media-probe.ts", "utf8");
  assert.ok(!/R2_UPLOAD|PutObject|DeleteObject|CopyObject/.test(probe), "conferência de arquivo só lê");
});
