/** Ajuda oficial e grupo de avisos (D200): conteúdo real, sem “Em breve”, sem invenção; reembolso dentro dos termos. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { accessGuide, accountFaq, guideFaq, officialFaq, PLATFORM_RULES } from "./content.ts";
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
    { id: "app-desafios", availability: "todas", status: "aprovado", faq: [{ q: "a", a: "b" }] },
    { id: "app-estudio", availability: "demonstracao", status: "aprovado", faq: [{ q: "a", a: "b" }] },
  ];
  assert.deepEqual(guideFaq(guides), []);
  assert.ok(!faq.some((f) => /Sumiu o menu Mais/.test(f.question)));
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

test("avisos da turma (D201): dentro da Comunidade, no Início e na Central; sem convite de WhatsApp", () => {
  for (const p of ["src/app/(app)/inicio/page.tsx", "src/app/(app)/suporte/page.tsx"]) assert.match(read(p), /<TurmaAvisosCard/, p);
  const card = read("src/components/comunidade-real/turma-avisos-card.tsx");
  assert.match(card, /\/comunidade\?canal=/);
  assert.doesNotMatch(card, /whatsapp|wa\.me/i);
});
