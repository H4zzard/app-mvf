/** Ajuda oficial e grupo de avisos (D200): conteúdo real, sem “Em breve”, sem invenção; reembolso dentro dos termos. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { accessGuide, accountFaq, guideFaq, officialFaq, PLATFORM_RULES } from "./content.ts";
import { ANNOUNCEMENT_GROUPS, decideAnnouncementGroup, groupsConfigured, isGroupUrl, type AnnouncementGroup } from "../../config/grupos-avisos.ts";
import { COMPANY, POLICIES } from "../../config/legal.ts";

const read = (p: string) => readFileSync(fileURLToPath(new URL(`../../../${p}`, import.meta.url)), "utf8");

test("FAQ = guias APROVADOS da Nina (para todas) + dados confirmados em legal.ts; IDs únicos", () => {
  const faq = officialFaq();
  assert.ok(faq.length >= 20, `poucas perguntas: ${faq.length}`);
  assert.equal(new Set(faq.map((f) => f.id)).size, faq.length);
  assert.ok(faq.every((f) => f.question.endsWith("?") && f.answer.length > 10));
  // Guia em rascunho, de público específico (SCALE/plano antigo) ou “Em breve” não entra.
  const guides = [
    { id: "app-estudio", availability: "todas", status: "rascunho", faq: [{ q: "a", a: "b" }] },
    { id: "app-estudio", availability: "todas", status: "aprovado", para: "scale", faq: [{ q: "a", a: "b" }] },
    { id: "app-tribo", availability: "todas", status: "aprovado", faq: [{ q: "a", a: "b" }] },
    { id: "app-estudio", availability: "demonstracao", status: "aprovado", faq: [{ q: "a", a: "b" }] },
  ];
  assert.deepEqual(guideFaq(guides), []);
  assert.ok(!faq.some((f) => /Sumiu o menu Mais|Onde fica a Tribo/.test(f.question)));
});

test("conta e reembolso vêm de legal.ts (valores do operador), com atalho para a seção dos termos", () => {
  const acc = accountFaq();
  const refund = acc.find((f) => f.id === "conta-reembolso");
  assert.ok(refund && POLICIES.refundWindow && POLICIES.refundChannel);
  assert.ok(refund.answer.includes(POLICIES.refundWindow) && refund.answer.includes(POLICIES.refundChannel));
  assert.equal(refund.link?.href, "/termos#reembolso");
  const team = acc.find((f) => f.id === "ajuda-equipe");
  assert.equal(team?.link?.href, COMPANY.supportChannel);
  assert.equal(team?.link?.external, true);
  assert.ok(acc.find((f) => f.id === "conta-duracao")?.answer.includes(POLICIES.accessDuration ?? "∅"));
  // Nada de dado fixo no código: prazo, e-mail e número vêm de legal.ts.
  const src = read("src/lib/ajuda/content.ts");
  assert.doesNotMatch(src, /\b\d+ dias\b|@gmail|wa\.me|12 meses/);
});

test("regras e orientações: sem regra do TikTok Shop inventada, sem promessa de ganho, passo a passo do guia aprovado", () => {
  assert.equal(PLATFORM_RULES.length, 6);
  const all = PLATFORM_RULES.map((r) => `${r.title} ${r.body}`).join(" ");
  assert.doesNotMatch(all, /comiss[aã]o de \d|R\$|\d+%|garantimos|renda garantida/i);
  const g = accessGuide();
  assert.ok(g.steps.length >= 3 && g.steps.some((s) => /e-mail usado na compra/.test(s)));
  assert.ok(g.facts.length >= 1);
});

test("telas reais sem “Em breve”: Central e FAQ não usam DemoModule; navegação marca as duas como disponíveis", () => {
  for (const p of ["src/app/(app)/suporte/page.tsx", "src/app/(app)/regras-faq/page.tsx"]) {
    const src = read(p);
    assert.doesNotMatch(src, /DemoModule|FeaturePlaceholder/, p);
  }
  const nav = read("src/config/navigation.ts");
  for (const id of ["suporte", "regras-faq"]) assert.match(nav, new RegExp(`id: "${id}",[\\s\\S]{0,200}?status: "available"`), id);
  // Componentes de cliente não carregam o conteúdo inteiro (guias) nem dados do servidor.
  const client = read("src/components/ajuda/help-pages.tsx");
  assert.match(client, /from "@\/lib\/ajuda\/labels"/);
  assert.doesNotMatch(client, /from "[^"]*(ajuda\/content|grupos-server|supabase)[^"]*"|localStorage/);
});

test("reembolso dentro dos termos; endereço antigo leva à seção; menus sem página de reembolso própria", () => {
  assert.match(read("src/app/(public)/termos/page.tsx"), /id="reembolso"/);
  assert.match(read("src/app/(public)/reembolso/page.tsx"), /permanentRedirect\("\/termos#reembolso"\)/);
  assert.doesNotMatch(read("src/config/legal.ts"), /href: "\/reembolso"/);
  assert.doesNotMatch(read("src/app/(public)/termos/page.tsx"), /Outras áreas aparecem como “Em breve” até serem/);
});

const groups = (scaleUrl: string | null, mvfUrl: string | null): AnnouncementGroup[] => [
  { id: "scale", label: "Grupo de avisos MVF SCALE", url: scaleUrl, productIds: ["p-scale"] },
  { id: "mvf", label: "Grupo de avisos MVF", url: mvfUrl, productIds: ["p-mvf"] },
];

test("grupo de avisos: pelo produto comprado; SCALE vence; manual só com decisão; sem convite = nada", () => {
  const g = groups("https://chat.whatsapp.com/AAA", "https://chat.whatsapp.com/BBB");
  assert.equal(decideAnnouncementGroup(["p-mvf"], g, null)?.id, "mvf");
  assert.equal(decideAnnouncementGroup(["p-scale"], g, null)?.id, "scale");
  assert.equal(decideAnnouncementGroup(["p-mvf", "p-scale"], g, null)?.id, "scale");
  assert.equal(decideAnnouncementGroup(["outro"], g, null), null, "produto desconhecido nunca chuta o grupo");
  assert.equal(decideAnnouncementGroup(["manual"], g, null), null);
  assert.equal(decideAnnouncementGroup(["manual"], g, "mvf")?.id, "mvf");
  assert.equal(decideAnnouncementGroup(["p-scale"], groups(null, "https://chat.whatsapp.com/BBB"), null), null, "grupo sem convite não aparece");
  for (const bad of ["http://chat.whatsapp.com/x", "https://evil.com/x", "javascript:x", "https://chat.whatsapp.com/", null]) assert.equal(isGroupUrl(bad), false, String(bad));
  assert.equal(isGroupUrl("https://wa.me/5511999999999"), true);
});

test("grupo de avisos: hoje sem convite configurado (aguarda os links do operador) e servidor só lê a própria conta", () => {
  assert.equal(groupsConfigured(ANNOUNCEMENT_GROUPS), false);
  const server = read("src/lib/ajuda/grupos-server.ts");
  assert.match(server, /^import "server-only";/);
  assert.match(server, /\.eq\("user_id", viewer\.userId\)/);
  assert.match(server, /viewer\.kind !== "member"/);
  assert.match(read("src/app/(app)/inicio/page.tsx"), /<AnnouncementGroupCard/);
  assert.match(read("src/app/(app)/suporte/page.tsx"), /<AnnouncementGroupCard/);
});
