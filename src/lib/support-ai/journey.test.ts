/**
 * Nina e o plano de ação MVF SCALE (D173): fase mínima, guias por jornada, conteúdo retido e o que
 * chega ao provedor de IA.
 */
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { APP_GUIDES, guideAudienceOf, guideToDocument } from "./base.ts";
import { filterChunks, guideVisible, journeyContext, journeyOf, journeyRetriever, type JourneyFacts, type StudentJourney } from "./journey.ts";
import { createMemoryRetriever, type Retriever } from "./retrieval.ts";
import { usableDocuments } from "./knowledge.ts";
import { repoGuides } from "./base.ts";
import type { KnowledgeDocument } from "./types.ts";

const f = (p: Partial<JourneyFacts>): JourneyFacts => ({ scale: "persistido", invite: false, hasOldProfile: false, hasOldPlan: false, scaleTriage: "nenhuma", scaleRecord: false, ...p });

describe("fase da jornada (só o mínimo)", () => {
  test("SCALE desligado = plano anterior; convite; triagem; plano SCALE", () => {
    assert.deepEqual(journeyOf(f({ scale: "desligado", hasOldProfile: true })), { phase: "antigo", hasOldPlan: true });
    assert.deepEqual(journeyOf(f({ scale: "desligado" })), { phase: "antigo", hasOldPlan: false });
    assert.deepEqual(journeyOf(f({ invite: true, hasOldPlan: true })), { phase: "convite", hasOldPlan: true });
    assert.deepEqual(journeyOf(f({ scaleTriage: "rascunho" })), { phase: "triagem", hasOldPlan: false });
    assert.deepEqual(journeyOf(f({})), { phase: "triagem", hasOldPlan: false }, "aluna nova sem nada: começando a triagem");
    assert.deepEqual(journeyOf(f({ scaleRecord: true, hasOldPlan: true })), { phase: "scale", hasOldPlan: true });
  });

  test("o contexto enviado ao modelo não tem dado pessoal nem resposta da triagem", () => {
    const phases: StudentJourney[] = (["antigo", "convite", "triagem", "scale", "desconhecido"] as const).flatMap((phase) => [
      { phase, hasOldPlan: true },
      { phase, hasOldPlan: false },
    ]);
    for (const j of phases) {
      const t = journeyContext(j);
      assert.doesNotMatch(t, /R\$|comiss[aã]o de|WhatsApp|renda|@|\d{4,}|seguidores:/i, j.phase);
      assert.match(t, /VPN/, "sempre lembra que o conteúdo de VPN está retido");
    }
    assert.match(journeyContext({ phase: "antigo", hasOldPlan: true }), /NÃO está disponível/);
    assert.match(journeyContext({ phase: "convite", hasOldPlan: true }), /OPCIONAL/);
    assert.match(journeyContext({ phase: "scale", hasOldPlan: false }), /não fale do questionário antigo/);
    assert.match(journeyContext({ phase: "desconhecido", hasOldPlan: false }), /pergunte qual tela/);
  });

  test("o servidor monta o contexto só com a fase (nada da triagem vai à DeepSeek)", () => {
    const src = readFileSync("src/lib/support-ai/server.ts", "utf8");
    const fn = src.slice(src.indexOf("async function studentJourney"), src.indexOf("/** Limitador de frequência"));
    assert.match(fn, /journeyOf\(/);
    assert.doesNotMatch(fn, /answers|input|workspace|team|comissao/);
    assert.match(src, /studentContext: journeyContext\(journey\)/);
    assert.match(src, /journeyRetriever\(supabaseRetriever\(service\), journey, guideAudienceOf\)/);
  });
});

describe("guias por jornada e conteúdo retido", () => {
  const doc = (id: string, text: string): KnowledgeDocument => ({ id, title: id, origin: "x", type: "tutorial_app", version: 1, updatedAt: "2026-12-09", status: "aprovado", access: "alunas", text });
  const hit = (d: KnowledgeDocument) => ({ chunk: { id: `${d.id}#0`, documentId: d.id, ord: 0, text: d.text, hash: "h" }, doc: d, score: 1 }) as never;

  test("aluna do plano anterior não recebe guias SCALE; aluna nova SCALE não recebe os do plano anterior", () => {
    assert.equal(guideVisible("scale", { phase: "antigo", hasOldPlan: true }), false);
    assert.equal(guideVisible("plano_antigo", { phase: "triagem", hasOldPlan: false }), false);
    assert.equal(guideVisible("plano_antigo", { phase: "scale", hasOldPlan: true }), true, "quem tem plano anterior ainda consulta");
    assert.equal(guideVisible("scale", { phase: "convite", hasOldPlan: true }), true);
    assert.equal(guideVisible(undefined, { phase: "antigo", hasOldPlan: false }), true);
    assert.equal(guideVisible("scale", null), true, "demonstração vê tudo");
  });

  test("trechos sobre VPN nunca chegam à Nina (B01 retido)", () => {
    const hits = [hit(doc("aula-x", "Use uma VPN gratuita para entrar.")), hit(doc("aula-y", "Grave o gancho nos 3 primeiros segundos."))];
    assert.deepEqual(filterChunks(hits, null, () => undefined).map((h: { doc: KnowledgeDocument }) => h.doc.id), ["aula-y"]);
  });

  test("busca filtrada com a base real do repositório", async () => {
    const base = createMemoryRetriever(usableDocuments(repoGuides().docs, { includeDrafts: true, audience: "alunas" }));
    const antiga = journeyRetriever(base, { phase: "antigo", hasOldPlan: true }, guideAudienceOf);
    const nova = journeyRetriever(base, { phase: "triagem", hasOldPlan: false }, guideAudienceOf);
    const q = "como funciona o primeiro acesso e as perguntas";
    const ids = async (r: Retriever) => (await r.search(q, { limit: 6 })).map((h) => h.doc.id);
    assert.ok((await ids(antiga)).every((id) => guideAudienceOf(id) !== "scale"));
    const n = await ids(nova);
    assert.ok(n.length > 0 && n.every((id) => guideAudienceOf(id) !== "plano_antigo"), n.join(","));
    assert.ok(n.some((id) => id.startsWith("app-scale-")), n.join(","));
  });
});

describe("guias SCALE da Nina", () => {
  const scale = APP_GUIDES.filter((g) => g.para === "scale");
  const all = scale.map((g) => guideToDocument(g).text).join("\n");

  test("cobrem a jornada inteira", () => {
    const topics: [string, RegExp][] = [
      ["primeiro acesso", /primeiro acesso/i],
      ["dois vídeos", /Boas-vindas.*Tribo/],
      ["21 perguntas", /21 perguntas/],
      ["triagem e replanejamento", /Editar respostas/],
      ["etapas 0 a 8", /0 Antes de tudo; 1 Conta e perfil; 2 Crescimento; 3 TikTok Shop; 4 Produto; 5 Conteúdo; 6 Rotina; 7 Meta; 8 Proteção e ajuste/],
      ["Já fiz e Fazer depois", /Já fiz.*Fazer depois/],
      ["crescimento", /Cheguei a 1\.000 seguidores/],
      ["TikTok Shop", /cadastro de afiliada/i],
      ["produtos", /critérios do método/i],
      ["perfil pessoal e 100% IA", /com a sua imagem[\s\S]*100% IA|100% IA[\s\S]*com a sua imagem/],
      ["30-30-30", /30-30-30/],
      ["calculadora", /calculadora de multiplicação/i],
      ["roteiro de 30 dias", /roteiro de 30 dias/i],
      ["níveis", /Iniciante, Começando, Em crescimento, Avançada ou Escala/],
      ["proteção", /Conferi as 6 regras/],
      ["diagnóstico", /Onde está o erro/],
      ["Início", /Continuar minha jornada/],
      ["plano anterior mantido (A7)", /Não há troca nem convite/],
      ["plano anterior", /Ver o meu plano anterior/],
    ];
    for (const [name, re] of topics) assert.match(all, re, name);
  });

  test("sem conteúdo retido, sem promessas e sem link de aula inventado", () => {
    assert.doesNotMatch(all, /VPN|Dani|quarta-feira|10 mil|garante (a|o) (venda|aprovação)/i);
    assert.doesNotMatch(all, /\/aulas\/|https?:/);
  });

  test("aguardam aprovação (rascunho) e acompanham arquivos reais do SCALE", () => {
    assert.ok(scale.length >= 13);
    for (const g of scale) {
      assert.equal(g.status, "rascunho", `${g.id}: só o operador aprova`);
      assert.ok(g.watch.some((w) => /plano-scale|primeiro-acesso|triagem|scale-home|dashboard-view/.test(w)), g.id);
    }
  });

  test("guias do plano anterior ficam só para quem usa o plano anterior", () => {
    for (const id of ["app-primeiro-acesso", "app-ajustar-respostas", "app-inicio", "app-meu-plano", "app-configurar-tiktok", "app-microetapas"]) {
      assert.equal(guideAudienceOf(id), "plano_antigo", id);
    }
  });
});

describe("A7 = manter (D175): a Nina não oferece convite nem migração", () => {
  test("aluna antiga (portão desligado por manter) fica na fase do plano anterior, sem guias SCALE", () => {
    const j = journeyOf(f({ scale: "desligado", hasOldProfile: true, hasOldPlan: true }));
    assert.deepEqual(j, { phase: "antigo", hasOldPlan: true });
    const ctx = journeyContext(j);
    assert.match(ctx, /Não ofereça nem sugira convite, troca ou migração para o plano de ação/);
    assert.match(ctx, /NÃO está disponível para a conta dela/);
    for (const g of APP_GUIDES.filter((x) => x.para === "scale")) assert.equal(guideVisible(guideAudienceOf(g.id), j), false, g.id);
  });

  test("nenhum guia descreve o convite ou a migração como disponível", () => {
    const text = APP_GUIDES.map((g) => guideToDocument(g).text).join("\n");
    assert.doesNotMatch(text, /Conheça o novo plano de ação|convite opcional|migr(ar|ação) para o plano de ação/i);
  });
});

test("D176: questionário antigo sem plano gravado não tem “plano anterior” na jornada SCALE", () => {
  assert.deepEqual(journeyOf(f({ hasOldProfile: true })), { phase: "triagem", hasOldPlan: false });
  assert.deepEqual(journeyOf(f({ hasOldProfile: true, scaleRecord: true })), { phase: "scale", hasOldPlan: false });
  assert.match(journeyContext({ phase: "scale", hasOldPlan: false }), /não fale do questionário antigo/);
  assert.deepEqual(journeyOf(f({ scale: "desligado", hasOldProfile: true })), { phase: "antigo", hasOldPlan: true }, "fluxo antigo intacto");
});

test("guias SCALE para revisão final (D176/D177): aceite como ciência, canal oficial, classificação atual", () => {
  const scale = APP_GUIDES.filter((g) => g.para === "scale");
  assert.equal(scale.length, 13);
  const all = scale.map((g) => guideToDocument(g).text).join("\n");
  assert.doesNotMatch(all, /Li e concordo/, "o aceite é ciência do aviso");
  assert.match(all, /Li e entendi como as minhas respostas são usadas/);
  assert.match(all, /questionário antigo, mas nunca recebeu um plano, começa pela triagem/);
  const phones = new Set([...all.matchAll(/\+55 \(\d{2}\) [\d-]+/g)].map((m) => m[0]));
  assert.deepEqual([...phones], ["+55 (48) 99813-8056"], "só o canal oficial");
  assert.doesNotMatch(all, /convite opcional|Conheça o novo plano|migra/i);
});
