/**
 * Etapa 04 — produtos, conteúdo e rotina (B13–B24). Dados FICTÍCIOS.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { SCENARIOS } from "../triagem/scenarios.ts";
import { buildSubmission, type TriagemPlanInput } from "../triagem/contract.ts";
import { EMPTY_ACCOUNT_SETUP } from "../triagem/account-setup.ts";
import type { TriagemAnswers } from "../triagem/questions.ts";
import { FULL_BLOCK, LESSON_REFS, MULTIPLICATION_PLANS, MULTIPLICATION_TABLE, SHOP_LOCK_MESSAGE, getBlock, taskIdOf } from "./catalog.ts";
import { B28_CONFIRM, EMPTY_PROGRESS, buildScalePlan } from "./engine.ts";
import { applyProgress } from "./progress.ts";
import { FULL_BLOCK_COMBINATION, PER_DAY_OPTIONS, describeCombination, isPerDay, multiply } from "./multiplication.ts";
import {
  CONJUNTO_TEXT,
  EMPTY_ANALYSIS_FORM,
  computeConversion,
  evaluateAnalysis,
  formOf,
  parseCount,
  parsePercent,
  storeCriterion,
  validateAnalysis,
  type AnalysisForm,
  type ProductAnalysis,
} from "./product-analysis.ts";
import { EMPTY_WORKSPACE, activeProduct, reduceWorkspace, type ScaleWorkspace, type WorkspaceAction } from "./workspace.ts";
import {
  CATEGORY_LABEL,
  categoriesWithoutRow,
  formatChips,
  highlightedSampleOptions,
  numiProducts,
  postIqLink,
  productsForCategories,
  safePlanHref,
  type PlanProductRef,
} from "./content-kit.ts";
import { POSTIQ } from "../../config/postiq.ts";
import { printInventory } from "./prints.ts";
import { createMemoryStore, workspaceOf } from "./storage.ts";
import { generatePlan, type GenerationResult } from "./generation.ts";
import type { ScalePlan, ScaleProgress } from "./types.ts";

const NOW = "2026-12-01T12:00:00.000Z";

const submit = (a: TriagemAnswers) => {
  const r = buildSubmission(a, EMPTY_ACCOUNT_SETUP);
  if (!r.ok) throw new Error(`cenário incompleto: ${JSON.stringify(r.pending)}`);
  return r.submission;
};
const inputOf = (a: TriagemAnswers) => submit(a).planInput;
const plan = (i: TriagemPlanInput, p: ScaleProgress = EMPTY_PROGRESS) => buildScalePlan(i, p, { now: NOW });
const placed = (pl: ScalePlan, id: string) => pl.stages.flatMap((s) => s.blocks.filter((b) => b.blockId === id));
const block = (pl: ScalePlan, id: string) => placed(pl, id)[0];
const taskKeys = (pl: ScalePlan, id: string) => block(pl, id).items.filter((i) => i.taskId).map((i) => i.key);
const ok = (r: ReturnType<typeof applyProgress>) => {
  assert.ok(r.ok, r.ok ? "" : r.reason);
  return (r as { ok: true; progress: ScaleProgress }).progress;
};

/** A: iniciante, própria imagem, sem produto em casa, nunca postou, sem Shop, Beleza + Casa. */
const A = inputOf(SCENARIOS.A_zero_fora_do_brasil);
/** B: 100% IA. */
const B = inputOf(SCENARIOS.B_conta_poucos_seguidores_ia);
/** C: própria imagem, produtos em casa, Shop liberado (aprovada), Casa + Beleza + Skincare. */
const C = inputOf(SCENARIOS.C_aprovada_sem_vendas);
/** D: já vende, usa os critérios (“Sim, e uso”), três formatos, Moda. */
const D = inputOf(SCENARIOS.D_ja_vende);
/** K: iniciante com a própria imagem, tem produtos em casa, ainda não vendeu. */
const K = inputOf({ ...SCENARIOS.A_zero_fora_do_brasil, produtos_em_casa: "sim", produtos_em_casa_quais: "Sérum facial e hidratante (exemplo)" });

const form = (patch: Partial<AnalysisForm>): AnalysisForm => ({ ...EMPTY_ANALYSIS_FORM, name: "Produto exemplo", ...patch });
const analyzed = (patch: Partial<AnalysisForm>) => {
  const r = validateAnalysis(form(patch));
  assert.ok(r.ok, r.ok ? "" : JSON.stringify(r.errors));
  return (r as { ok: true; analysis: Omit<ProductAnalysis, "id"> }).analysis;
};
const statusOf = (patch: Partial<AnalysisForm>, id: string) => evaluateAnalysis(analyzed(patch)).find((c) => c.id === id)!.status;

/* --------------------------------------- B13 --------------------------------------- */

test("B13: sempre aplicável (imagem, IA, com e sem Shop) com os 6 critérios oficiais", () => {
  for (const i of [A, B, C, D, K]) assert.deepEqual(taskKeys(plan(i), "B13"), ["1", "2", "3", "4", "5", "6"]);
  const b = block(plan(A), "B13");
  assert.equal(b.items.find((i) => i.key === "conjunto")?.text, CONJUNTO_TEXT);
  assert.match(b.items.find((i) => i.key === "5")!.text, /Pelo método, menos de 50 vendas e nenhum review, não afilie\./);
  assert.match(b.items.find((i) => i.key === "4")!.text, /^Critérios do método MVF \(não são exigências do TikTok\)\./, "critério do método, não regra do TikTok (D171)");
  assert.match(b.items.find((i) => i.key === "6")!.text, /o mais barato, depois o anunciado, depois o da loja mais forte/);
});

test("B13: “Sim, e uso” deixa recolhido SEM concluir nada", () => {
  const b = block(plan(D), "B13");
  assert.equal(b.collapsed, true);
  assert.equal(b.complete, false);
  for (const t of b.items.filter((i) => i.taskId)) assert.equal(t.state, "disponivel");
  assert.equal(block(plan(C), "B13").collapsed, false);
});

test("análise: CTR nos limites de 4%", () => {
  assert.equal(statusOf({ ctr: "4" }, "ctr"), "atende");
  assert.equal(statusOf({ ctr: "4,0" }, "ctr"), "atende");
  assert.equal(statusOf({ ctr: "3,99" }, "ctr"), "nao_atende");
  assert.equal(statusOf({ ctr: "4.01%" }, "ctr"), "atende");
});

test("análise: conversão nos limites de 10% (compras ÷ carrinho, conta exata)", () => {
  assert.equal(statusOf({ purchases: "1", carts: "10" }, "conversao"), "atende");
  assert.equal(statusOf({ purchases: "3", carts: "30" }, "conversao"), "atende");
  assert.equal(statusOf({ purchases: "9", carts: "100" }, "conversao"), "nao_atende");
  assert.equal(statusOf({ purchases: "99", carts: "1000" }, "conversao"), "nao_atende");
  assert.equal(statusOf({ conversion: "10" }, "conversao"), "atende");
  assert.equal(statusOf({ conversion: "9,99" }, "conversao"), "nao_atende");
  const a = analyzed({ purchases: "1", carts: "8" });
  assert.equal(a.conversionPercent, 12.5);
  assert.deepEqual(a.conversionFrom, { purchases: 1, carts: 8 });
  assert.match(evaluateAnalysis(a).find((c) => c.id === "conversao")!.label, /quem comprou ÷ quem pôs no carrinho/);
});

test("análise: no máximo 2.000 criadores", () => {
  assert.equal(statusOf({ creators: "2000" }, "criadores"), "atende");
  assert.equal(statusOf({ creators: "2.000" }, "criadores"), "atende");
  assert.equal(statusOf({ creators: "2001" }, "criadores"), "nao_atende");
  assert.equal(statusOf({ creators: "0" }, "criadores"), "atende");
});

test("análise: denominador inválido e números impossíveis na conversão", () => {
  assert.equal(computeConversion(1, 0).ok, false);
  assert.equal(computeConversion(11, 10).ok, false);
  assert.equal(computeConversion(-1, 10).ok, false);
  assert.equal(computeConversion(0, 10).ok, true);
  const zero = validateAnalysis(form({ purchases: "0", carts: "0" }));
  assert.ok(!zero.ok && zero.errors.carts);
  const more = validateAnalysis(form({ purchases: "20", carts: "10" }));
  assert.ok(!more.ok && more.errors.carts);
  const half = validateAnalysis(form({ purchases: "5" }));
  assert.ok(!half.ok && half.errors.carts);
  const mismatch = validateAnalysis(form({ conversion: "50", purchases: "1", carts: "10" }));
  assert.ok(!mismatch.ok && mismatch.errors.conversion);
});

test("análise: valor ausente fica desconhecido (nunca zero)", () => {
  const a = analyzed({});
  for (const k of ["ctrPercent", "conversionPercent", "creators", "storeSales", "hasReviews", "affinity", "addedValue"] as const) assert.equal(a[k], null, k);
  for (const c of evaluateAnalysis(a)) assert.equal(c.status, "nao_informado", c.id);
  assert.deepEqual(parsePercent("   "), { ok: true, value: null });
  assert.deepEqual(parseCount(""), { ok: true, value: null });
});

test("análise: negativos, texto e valores impossíveis são recusados", () => {
  for (const raw of ["-1", "abc", "101", "4,5,6", "1e3"]) assert.equal(parsePercent(raw).ok, false, raw);
  for (const raw of ["-5", "1,5", "dois mil", "2.5", "12.34.5"]) assert.equal(parseCount(raw).ok, false, raw);
  const r = validateAnalysis(form({ ctr: "-3", creators: "abc", storeSales: "-1" }));
  assert.ok(!r.ok && r.errors.ctr && r.errors.creators && r.errors.storeSales);
  const noName = validateAnalysis({ ...EMPTY_ANALYSIS_FORM });
  assert.ok(!noName.ok && noName.errors.name);
});

test("análise: loja reprova só com as DUAS condições (menos de 50 vendas E nenhum review)", () => {
  assert.equal(storeCriterion(49, false).status, "nao_atende");
  assert.equal(storeCriterion(0, false).status, "nao_atende");
  assert.equal(storeCriterion(49, true).status, "atende");
  assert.equal(storeCriterion(50, false).status, "atende");
  assert.equal(storeCriterion(null, true).status, "atende");
  assert.equal(storeCriterion(null, false).status, "nao_informado");
  assert.equal(storeCriterion(49, null).status, "nao_informado");
  assert.equal(storeCriterion(null, null).status, "nao_informado");
});

test("análise: sem nota, sem aprovação automática e sem “campeão”", () => {
  const perfect = analyzed({ ctr: "9", conversion: "30", creators: "10", storeSales: "500", hasReviews: "sim", affinity: "sim", addedValue: "sim" });
  const results = evaluateAnalysis(perfect);
  assert.ok(results.every((r) => r.status === "atende"));
  assert.deepEqual(Object.keys(results[0]).sort(), ["detail", "id", "label", "pdfItem", "status"]);
  assert.ok(!/aprovad|campe[ãa]o|score|nota|pontua/i.test(JSON.stringify(results)));
  const src = readFileSync(fileURLToPath(new URL("./product-analysis.ts", import.meta.url)), "utf8");
  assert.ok(!/score|pontuacao|approved/i.test(src.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "")));
  // Ida e volta do formulário preserva o que foi digitado.
  const again = validateAnalysis(formOf({ ...perfect, id: "analise-1" }));
  assert.ok(again.ok);
  assert.deepEqual((again as { ok: true; analysis: unknown }).analysis, perfect);
});

/* ------------------------------------ B14 / B15 / B16 ------------------------------------ */

test("B14: produtos da triagem aparecem (sem perguntar de novo) e os 3 passos oficiais", () => {
  const b = block(plan(K), "B14");
  assert.equal(b.items.find((i) => i.key === "seus-produtos")?.text, "Os produtos que você tem em casa: Sérum facial e hidratante (exemplo)");
  assert.equal(b.items.find((i) => i.key === "sem-produto"), undefined);
  assert.deepEqual(taskKeys(plan(K), "B14"), ["1", "2", "3"]);
  assert.match(b.items.find((i) => i.key === "1")!.text, /Não vale parecido/);
  assert.deepEqual(b.items.find((i) => i.key === "2")!.related?.map((r) => r.kind === "bloco" && r.blockId), ["B13"]);
});

test("B14 sem produtos: orienta pelo B13 e mostra o B16", () => {
  const b = block(plan(A), "B14");
  assert.equal(b.items.find((i) => i.key === "seus-produtos"), undefined);
  const none = b.items.find((i) => i.key === "sem-produto")!;
  assert.equal(none.text, "Se você não tem nenhum, escolha pelo B13 e veja o B16.");
  assert.deepEqual(none.related?.map((r) => r.kind === "bloco" && r.blockId), ["B13", "B16"]);
});

test("B15 só no 100% IA (substitui o B14); B16 nunca no 100% IA", () => {
  assert.deepEqual(taskKeys(plan(B), "B15"), ["1", "2"]);
  assert.equal(placed(plan(B), "B14").length, 0);
  assert.equal(placed(plan(B), "B16").length, 0);
  for (const i of [A, C, D, K]) assert.equal(placed(plan(i), "B15").length, 0);
  assert.ok(block(plan(B), "B15").items[0].related?.some((r) => r.kind === "bloco" && r.blockId === "B13"));
});

test("B16: 4 itens oficiais; preferência da pergunta 16 só destaca (não muda regra)", () => {
  assert.deepEqual(taskKeys(plan(A), "B16"), ["1", "2", "3", "4"]);
  assert.deepEqual(taskKeys(plan(C), "B16"), ["1", "2", "3", "4"]);
  const b16 = block(plan(A), "B16").items;
  // D171: R$ 10 mil de GMV não é apresentado como requisito universal; condições são da marca/campanha.
  assert.doesNotMatch(JSON.stringify(b16), /10 mil/);
  assert.match(b16.find((i) => i.key === "2")!.text, /condições da marca e da campanha: o que você precisa publicar, em quanto tempo e como funciona o reembolso/);
  assert.match(b16.find((i) => i.key === "3")!.text, /depende de cada marca e campanha/);
  assert.ok(getBlock("B16").externalReview);
  assert.deepEqual(highlightedSampleOptions("comprar"), ["compra"]);
  assert.deepEqual(highlightedSampleOptions("pedir_amostra"), ["reembolsavel", "gratuita"]);
  assert.deepEqual(highlightedSampleOptions("os_dois"), ["compra", "reembolsavel", "gratuita"]);
  assert.deepEqual(highlightedSampleOptions("ainda_nao_sei"), []);
});

/* ------------------------------------ B17 / B18 ------------------------------------ */

const groupsOf = (i: TriagemPlanInput) => block(plan(i), "B17").items.filter((x) => x.group).map((x) => x.key);

test("B17: só os grupos das categorias escolhidas, sem repetir o mesmo grupo", () => {
  assert.deepEqual(groupsOf(A), ["beleza", "casa"]);
  assert.deepEqual(groupsOf(C), ["beleza", "casa"]); // Beleza + Skincare = um grupo só
  assert.deepEqual(groupsOf(D), ["moda"]);
  assert.deepEqual(groupsOf({ ...A, categorias: ["maquiagem", "skincare", "beleza"] }), ["beleza"]);
  assert.deepEqual(groupsOf({ ...A, categorias: ["bebe", "pet", "saude"] }), ["saude", "bebe", "pet"]);
  assert.equal(placed(plan(B), "B17").length, 0);
  assert.match(block(plan(A), "B17").items.find((x) => x.key === "dica")!.text, /até 3 categorias/);
});

test("B17: Cosmético e Outras não ganham linha inventada (pendência registrada)", () => {
  const i = { ...A, categorias: ["cosmetico", "outras"] };
  assert.deepEqual(groupsOf(i), []);
  assert.deepEqual(categoriesWithoutRow(i), ["Cosmético", "Outras"]);
  assert.deepEqual(categoriesWithoutRow(A), []);
  assert.ok(getBlock("B17").devNotes.some((n) => /Cosmético e Outras/.test(n)));
  assert.equal(CATEGORY_LABEL.saude, "Saúde");
  // Saúde: “sem prometer cura” nunca vira um cartão solto.
  assert.ok(formatChips(block(plan({ ...A, categorias: ["saude"] }), "B17").items.find((x) => x.key === "saude")!.text).includes("Uso na rotina e conversa honesta, sem prometer cura"));
});

test("B18 NUMI: Beleza, Saúde, Cosmético ou Skincare (nunca 100% IA); referência pendente", () => {
  assert.ok(block(plan(A), "B18"));
  assert.ok(block(plan({ ...A, categorias: ["cosmetico"] }), "B18"));
  assert.ok(block(plan({ ...A, categorias: ["saude"] }), "B18"));
  assert.equal(placed(plan({ ...A, categorias: ["casa", "moda"] }), "B18").length, 0);
  assert.equal(placed(plan({ ...A, categorias: ["maquiagem"] }), "B18").length, 0);
  assert.equal(placed(plan(D), "B18").length, 0);
  assert.equal(placed(plan(B), "B18").length, 0);
  assert.equal(LESSON_REFS["modulo-4-numi"].catalogLessonId, null);
  assert.ok(block(plan(A), "B18").items.every((i) => !i.taskId));
});

/* ------------------------------------ B19 / B21 / B22 ------------------------------------ */

test("B19: “Nunca postei” começa pela tarefa extra (treino, sem publicar)", () => {
  assert.deepEqual(taskKeys(plan(A), "B19"), ["extra", "1", "2", "3"]);
  assert.deepEqual(taskKeys(plan(C), "B19"), ["1", "2", "3"]);
  const extra = block(plan(A), "B19").items[0];
  assert.equal(extra.text, "Grave um vídeo de 15 segundos com o produto, sem compromisso de postar.");
  assert.notEqual(extra.saleVideo, true);
  assert.notEqual(extra.requiresShop, true);
  assert.ok(getBlock("B19").devNotes.some((n) => /100% IA/.test(n)));
});

test("B21: soma TODOS os formatos escolhidos (nunca só o primeiro); ausente no 100% IA", () => {
  assert.deepEqual(taskKeys(plan(D), "B21"), ["rosto", "terceira-pessoa", "broll-pov"]);
  assert.deepEqual(taskKeys(plan(C), "B21"), ["terceira-pessoa", "broll-pov"]);
  assert.deepEqual(taskKeys(plan(A), "B21"), ["rosto"]);
  assert.equal(placed(plan(B), "B21").length, 0);
  assert.ok(!taskKeys(plan(C), "B21").includes("rosto"));
});

test("B22: só 100% IA, 5 passos oficiais; PostIQ sem link cadastrado não vira botão", () => {
  assert.deepEqual(taskKeys(plan(B), "B22"), ["1", "2", "3", "4", "5"]);
  for (const i of [A, C, D]) assert.equal(placed(plan(i), "B22").length, 0);
  assert.equal(POSTIQ.url, null);
  assert.equal(postIqLink(POSTIQ), null);
  assert.equal(postIqLink({ url: "http://exemplo.invalid", approvedBy: "x", approvedAt: "2026-12-01" }), null);
  assert.equal(postIqLink({ url: "https://exemplo.invalid/app", approvedBy: null, approvedAt: null }), null);
  assert.equal(postIqLink({ url: "https://exemplo.invalid/app", approvedBy: "equipe", approvedAt: "2026-12-01" }), "https://exemplo.invalid/app");
  const b = block(plan(B), "B22");
  assert.equal(b.items.find((i) => i.key === "postiq-tutorial")?.lesson?.catalogLessonId, null);
  assert.match(b.items.find((i) => i.key === "5")!.text, /aviso de conteúdo gerado por IA/);
});

/* --------------------------------------- B23 --------------------------------------- */

test("B23: dia de produção da pergunta 19 e horas da pergunta 18", () => {
  const b = block(plan(A), "B23");
  assert.equal(b.items.find((i) => i.key === "semana")!.text, "Uma vez por semana: gravação, toda sábado.");
  assert.equal(b.items.find((i) => i.key === "horas")!.text, "Você disse que pode produzir 3h por semana.");
  const d = block(plan({ ...A, diaProducao: "terca", horasSemana: "de_4_a_6h" }), "B23");
  assert.equal(d.items.find((i) => i.key === "semana")!.text, "Uma vez por semana: gravação, toda terça-feira.");
  assert.equal(d.items.find((i) => i.key === "horas")!.text, "Você disse que pode produzir 4–6h por semana.");
});

/** Valores da p. 14, copiados do PDF (referência do teste, independente da fonte do app). */
const PDF_P14 = [
  [1, 7, "3 ganchos x 2 desenvolvimentos + 1 livre", 7],
  [2, 14, "4 x 3 + 1 livre + 1 B-roll", 14],
  [3, 21, "5 x 4 + 1 B-roll", 21],
  [5, 35, "8 x 4 + 2 livres + 1 B-roll", 35],
  [10, 70, "4 blocos completos", 88],
  [20, 140, "7 blocos completos", 154],
  [30, 210, "10 blocos completos", 220],
  [40, 280, "13 blocos completos", 286],
] as const;

test("multiplicação: as 8 linhas da p. 14 (meta semanal, fórmula e vídeos prontos)", () => {
  assert.deepEqual([...PER_DAY_OPTIONS], [1, 2, 3, 5, 10, 20, 30, 40]);
  for (const [perDay, weekly, formula, ready] of PDF_P14) {
    const r = multiply(perDay);
    assert.equal(r.weeklyGoal, weekly, `${perDay}/dia`);
    assert.equal(r.formula, formula);
    assert.equal(r.totalProduced, ready, `${perDay}/dia`);
  }
  assert.deepEqual(
    MULTIPLICATION_TABLE.rows,
    PDF_P14.map(([a, b, c, d]) => [String(a), String(b), c, String(d)]),
  );
  // A fórmula escrita bate com os números estruturados (fonte única).
  for (const row of MULTIPLICATION_PLANS) {
    const nums = row.formula.match(/\d+/g)!.map(Number);
    if (row.blocks) assert.deepEqual(nums, [row.blocks]);
    else assert.deepEqual(nums, [row.hooks, row.developments, ...(row.free ? [row.free] : []), ...(row.broll ? [row.broll] : [])]);
  }
});

test("multiplicação: combinações, trechos e reserva = produção total − meta semanal", () => {
  const two = multiply(2);
  assert.equal(two.unit.combos, 12);
  assert.equal(two.unit.segments, 7);
  assert.equal(describeCombination(two.unit), "4 ganchos combinados com 3 desenvolvimentos produzem 12 vídeos, gravando 7 trechos; mais 1 vídeo livre e 1 B-roll: 14 vídeos no total.");
  assert.match(describeCombination(two.unit, "gerando"), /gerando 7 trechos/);
  const reserves = Object.fromEntries(PER_DAY_OPTIONS.map((n) => [n, multiply(n).reserve]));
  assert.deepEqual(reserves, { 1: 0, 2: 0, 3: 0, 5: 0, 10: 18, 20: 14, 30: 10, 40: 6 });
  for (const n of PER_DAY_OPTIONS) {
    const r = multiply(n);
    assert.equal(r.reserve, r.totalProduced - r.weeklyGoal);
    assert.ok(r.reserve >= 0);
    assert.ok(r.unit.hooks * r.unit.developments <= 32, "desenho leve no celular");
  }
  const ten = multiply(10);
  assert.equal(ten.blocks, 4);
  assert.deepEqual(ten.totals, { hooks: 24, developments: 12, combos: 72, segments: 36, free: 8, broll: 8 });
  assert.equal(isPerDay(4), false);
  assert.throws(() => multiply(4 as never));
});

test("multiplicação: bloco completo = 6 x 3 + 2 livres + 2 B-roll = 22", () => {
  assert.equal(FULL_BLOCK.total, 22);
  assert.equal(FULL_BLOCK_COMBINATION.total, 22);
  assert.equal(FULL_BLOCK_COMBINATION.combos, 18);
  assert.equal(FULL_BLOCK_COMBINATION.segments, 9);
  for (const n of [10, 20, 30, 40] as const) assert.equal(multiply(n).unit, FULL_BLOCK_COMBINATION);
});

const act = (ws: ScaleWorkspace, a: WorkspaceAction, ids: ReadonlySet<string> = new Set()) => {
  const r = reduceWorkspace(ws, a, ids);
  assert.ok(r.ok, r.ok ? "" : r.reason);
  return (r as { ok: true; workspace: ScaleWorkspace }).workspace;
};

test("meta diária: trocar não duplica estado; mesma meta não muda nada", () => {
  let ws = act(EMPTY_WORKSPACE, { type: "set-per-day", perDay: 3, at: NOW });
  ws = act(ws, { type: "set-per-day", perDay: 20, at: NOW });
  assert.deepEqual(ws.multiplication, { perDay: 20 });
  assert.equal(act(ws, { type: "set-per-day", perDay: 20, at: NOW }), ws);
  assert.equal(reduceWorkspace(ws, { type: "set-per-day", perDay: 4 as never, at: NOW }, new Set()).ok, false);
  assert.equal(Object.keys(ws).filter((k) => /meta|perDay|multiplic/i.test(k)).length, 1);
});

test("meta diária não é execução: o plano e o progresso não mudam", () => {
  const before = plan(A);
  const ws = act(EMPTY_WORKSPACE, { type: "set-per-day", perDay: 40, at: NOW });
  assert.ok(ws.multiplication.perDay === 40);
  const after = plan(A); // o motor não recebe o espaço de trabalho
  assert.deepEqual(after.tasks, before.tasks);
  assert.deepEqual(after.progress, before.progress);
  assert.ok(!JSON.stringify(ws).includes("t-s-"));
  assert.ok(block(after, "B23").items.find((i) => i.key === "seletor")?.kind === "escolha");
  assert.equal(block(after, "B23").items.find((i) => i.key === "seletor")?.taskId, undefined);
});

test("B23 100% IA: geração no lugar da gravação; sem tarefa de gravar", () => {
  const ia = taskKeys(plan(B), "B23");
  assert.ok(ia.includes("semana-ia"));
  assert.ok(!ia.includes("semana-3"));
  assert.equal(block(plan(B), "B23").items.find((i) => i.key === "semana-ia")!.text, "No lugar de gravar, gere e organize os vídeos no dia de produção.");
  const img = taskKeys(plan(A), "B23");
  assert.ok(img.includes("semana-3"));
  assert.ok(!img.includes("semana-ia"));
  for (const t of block(plan(B), "B23").items.filter((i) => i.taskId)) assert.ok(!/^Grave /.test(t.text), t.text);
});

test("B23: exemplo de tempo da Dani fica fora do plano até a aprovação da equipe", () => {
  assert.ok(getBlock("B23").items.find((i) => i.key === "tempo")?.awaitingApproval);
  for (const i of [A, B, C, D]) assert.equal(block(plan(i), "B23").items.find((x) => x.key === "tempo"), undefined);
  assert.ok(block(plan(A), "B23").items.find((i) => i.key === "noite")!.related?.some((r) => r.kind === "bloco" && r.blockId === "B24"));
  assert.equal(LESSON_REFS["aula-multiplicacao"].catalogLessonId, null);
});

/* --------------------------------------- B24 --------------------------------------- */

test("B24: 5 passos com print previsto no manifesto; 3 ganchos oficiais para copiar", () => {
  assert.deepEqual(taskKeys(plan(C), "B24"), ["1", "2", "3", "4", "5"]);
  const b = block(plan(C), "B24");
  for (const t of b.items.filter((i) => i.taskId)) assert.equal(t.printPending, true);
  const inv = printInventory().filter((n) => n.blockId === "B24").map((n) => n.itemId);
  assert.deepEqual(inv, ["1", "2", "3", "4", "5"].map((k) => taskIdOf("B24", k)));
  const hooks = b.items.find((i) => i.key === "ganchos")!.options!.map((h) => h.replace(/^"|"$/g, ""));
  assert.deepEqual(hooks, ["Essa pergunta aparece muito aqui...", "Eu também achei que não ia funcionar no começo...", "Muita gente que me segue me pergunta isso..."]);
  assert.equal(b.items.find((i) => i.key === "ganchos")!.taskId, undefined); // copiar não conclui
  assert.equal(b.items.find((i) => i.key === "aula")?.lesson?.pdfModule, "Módulo 8");
});

test("B24 sem Shop: dá para ler e fazer os passos 1–4, mas publicar com produto fica bloqueado", () => {
  const p = plan(A);
  const b = block(p, "B24");
  for (const k of ["1", "2", "3", "4"]) assert.equal(b.items.find((i) => i.key === k)!.state, "disponivel");
  const pub = b.items.find((i) => i.key === "5")!;
  assert.equal(pub.state, "bloqueada");
  assert.equal(pub.reason, SHOP_LOCK_MESSAGE);
  assert.equal(applyProgress(p, EMPTY_PROGRESS, { type: "concluir", taskId: taskIdOf("B24", "5"), at: NOW }).ok, false);
  assert.equal(applyProgress(p, EMPTY_PROGRESS, { type: "adiar", taskId: taskIdOf("B24", "5"), at: NOW }).ok, false);
  ok(applyProgress(p, EMPTY_PROGRESS, { type: "concluir", taskId: taskIdOf("B24", "1"), at: NOW }));
});

test("B28 preservado: com Shop, publicar no B24 espera a confirmação do B28", () => {
  const p = plan(C);
  const pub = block(p, "B24").items.find((i) => i.key === "5")!;
  assert.equal(pub.state, "bloqueada");
  assert.match(pub.reason!, /B28/);
  assert.ok(p.stages.some((s) => s.blocks.some((b) => b.blockId === "B28" && b.placement === "antecipado")));
  const after = plan(C, ok(applyProgress(p, EMPTY_PROGRESS, { type: "concluir", taskId: B28_CONFIRM, at: NOW })));
  assert.equal(block(after, "B24").items.find((i) => i.key === "5")!.state, "disponivel");
});

test("B29: um único ID de progresso mesmo aparecendo na Etapa 5 e na 8", () => {
  const p = plan(D);
  const where = p.stages.filter((s) => s.blocks.some((b) => b.blockId === "B29")).map((s) => s.number);
  assert.deepEqual(where, [5, 8]);
  assert.equal(Object.keys(p.tasks).filter((id) => id.startsWith("t-s-b29-")).length, 1);
  const done = plan(D, ok(applyProgress(p, EMPTY_PROGRESS, { type: "concluir", taskId: taskIdOf("B29", "comparar"), at: NOW })));
  for (const b of placed(done, "B29")) assert.equal(b.items.find((i) => i.taskId)!.state, "concluida");
});

/* ------------------------------ Integração e dados ------------------------------ */

const REFS: PlanProductRef[] = [
  { id: "demo-serum", name: "Sérum (demonstrativo)", brand: "Marca Exemplo", category: "skincare", origin: "demonstrativo", approvedOfficial: false },
  { id: "oficial-sem-categoria", name: "Produto oficial", brand: "Outra", category: null, origin: "oficial", approvedOfficial: true },
  { id: "numi-rascunho", name: "NUMI rascunho", brand: "NUMI", category: null, origin: "oficial", approvedOfficial: false },
  { id: "numi-aprovado", name: "NUMI aprovado", brand: "NUMI", category: "skincare", origin: "oficial", approvedOfficial: true },
];

test("integração: atalhos só para rotas que existem e estão liberadas (sem parâmetros arbitrários)", () => {
  const ids = new Set(REFS.map((r) => r.id));
  const all = { marketplace: true, studio: true, virais: true };
  for (const href of ["/videos-virais", "/estudio-ia/roteiros", "/estudio-ia/animar", "/marketplace", "/marketplace/demo-serum"]) assert.ok(safePlanHref(href, all, ids), href);
  for (const href of ["/marketplace/nao-existe", "/estudio-ia", "/estudio-ia/roteiros?x=1", "/marketplace/demo-serum?ref=1", "https://exemplo.invalid", "/gestao", "//exemplo.invalid", "/aulas/xyz"]) {
    assert.equal(safePlanHref(href, all, ids), false, href);
  }
  assert.equal(safePlanHref("/estudio-ia/roteiros", { ...all, studio: false }, ids), false);
  assert.equal(safePlanHref("/videos-virais", { ...all, virais: false }, ids), false);
  assert.equal(safePlanHref("/marketplace/demo-serum", { ...all, marketplace: false }, ids), false);
});

test("integração: produto inexistente é recusado; aulas sem ID real ficam pendentes", () => {
  const known = new Set(["demo-serum"]);
  assert.equal(reduceWorkspace(EMPTY_WORKSPACE, { type: "choose-product", variant: "imagem", pick: { source: "marketplace", productId: "nao-existe", name: "X" }, at: NOW }, known).ok, false);
  assert.equal(reduceWorkspace(EMPTY_WORKSPACE, { type: "save-analysis", analysis: analyzed({ productId: "nao-existe" }), at: NOW }, known).ok, false);
  assert.equal(reduceWorkspace(EMPTY_WORKSPACE, { type: "choose-product", variant: "imagem", pick: { source: "manual", name: "   " }, at: NOW }, known).ok, false);
  for (const id of ["modulo-4-numi", "aula-multiplicacao", "aula-comentarios-que-vendem", "tutorial-postiq"] as const) assert.equal(LESSON_REFS[id].catalogLessonId, null, id);
});

test("sem dado comercial inventado: categorias só literais, NUMI só aprovado, nada de preço/comissão", () => {
  assert.deepEqual(productsForCategories(C, REFS).map((p) => p.id), ["demo-serum", "numi-aprovado"]); // skincare literal
  assert.deepEqual(productsForCategories(A, REFS), []); // Beleza e Casa: nenhuma associação por suposição
  assert.deepEqual(productsForCategories({ ...A, categorias: null }, REFS), []);
  assert.deepEqual(numiProducts(REFS).map((p) => p.id), ["numi-aprovado"]);
  const keys = new Set([...Object.keys(REFS[0]), ...Object.keys(EMPTY_WORKSPACE), ...Object.keys(analyzed({}))]);
  for (const k of keys) assert.ok(!/price|preco|commission|comissao|gmv|affiliate|rating|vendas_produto/i.test(k), k);
  const ws = act(EMPTY_WORKSPACE, { type: "choose-product", variant: "imagem", pick: { source: "marketplace", productId: "demo-serum", name: "Sérum (demonstrativo)" }, at: NOW }, new Set(["demo-serum"]));
  assert.deepEqual(Object.keys(ws.chosen.imagem!).sort(), ["analysisId", "name", "productId", "source"]);
});

test("escolher produto ou guardar análise não conclui nenhuma tarefa", () => {
  let ws = act(EMPTY_WORKSPACE, { type: "save-analysis", analysis: analyzed({ ctr: "5" }), at: NOW });
  const id = ws.analyses[0].id;
  ws = act(ws, { type: "choose-product", variant: "imagem", pick: { source: "manual", name: "Produto exemplo" }, analysisId: id, at: NOW });
  assert.equal(ws.chosen.imagem?.analysisId, id);
  const p = plan(K);
  for (const b of ["B13", "B14"]) for (const t of block(p, b).items.filter((i) => i.taskId)) assert.equal(t.state, "disponivel");
  ws = act(ws, { type: "remove-analysis", id, at: NOW });
  assert.equal(ws.chosen.imagem?.analysisId, null);
  assert.equal(ws.analyses.length, 0);
});

test("análises: limite de 10, edição no lugar e IDs determinísticos", () => {
  let ws = EMPTY_WORKSPACE;
  for (let k = 0; k < 10; k++) ws = act(ws, { type: "save-analysis", analysis: analyzed({ name: `Produto ${k}` }), at: NOW });
  assert.equal(ws.analyses.length, 10);
  assert.equal(ws.analyses[0].id, "analise-10");
  assert.equal(reduceWorkspace(ws, { type: "save-analysis", analysis: analyzed({}), at: NOW }, new Set()).ok, false);
  ws = act(ws, { type: "save-analysis", analysis: analyzed({ name: "Editado", ctr: "7" }), replaceId: "analise-3", at: NOW });
  assert.equal(ws.analyses.find((a) => a.id === "analise-3")?.name, "Editado");
  assert.equal(ws.analyses.length, 10);
});

/* ------------------------------ Replanejamento ------------------------------ */

test("replanejar: espaço de trabalho preservado; trocar imagem → IA não mistura produto nem apaga histórico", async () => {
  const store = createMemoryStore();
  const gen = async (sub: ReturnType<typeof submit>) => {
    const r = await generatePlan(store, sub, NOW);
    assert.ok(r.ok);
    return r as Extract<GenerationResult, { ok: true }>;
  };
  const imagem = submit({ ...SCENARIOS.A_zero_fora_do_brasil, produtos_em_casa: "sim", produtos_em_casa_quais: "Sérum (exemplo)" });
  const r1 = await gen(imagem);
  // Ela conclui um formato pessoal (B21) e escolhe produto + meta.
  const progress = ok(applyProgress(r1.plan, r1.record.progress, { type: "concluir", taskId: taskIdOf("B21", "rosto"), at: NOW }));
  let ws = act(EMPTY_WORKSPACE, { type: "choose-product", variant: "imagem", pick: { source: "manual", name: "Sérum (exemplo)" }, at: NOW });
  ws = act(ws, { type: "set-per-day", perDay: 3, at: NOW });
  await store.saveRecord({ ...r1.record, progress, workspace: ws });

  const ia = submit({ ...SCENARIOS.A_zero_fora_do_brasil, perfil_modo: "ia_100", aparicao: undefined, produtos_em_casa: undefined, comprar_amostra: undefined, categorias: undefined });
  const r2 = await gen(ia);
  assert.deepEqual(workspaceOf(r2.record).multiplication, { perDay: 3 });
  assert.equal(activeProduct(workspaceOf(r2.record), true), null, "a peça da IA não herda o produto pessoal");
  assert.equal(activeProduct(workspaceOf(r2.record), false)?.name, "Sérum (exemplo)", "a escolha pessoal fica guardada");
  assert.equal(placed(r2.plan, "B21").length, 0);
  assert.ok(r2.plan.inactiveRecords.includes(taskIdOf("B21", "rosto")));
  assert.equal(r2.record.progress.tasks[taskIdOf("B21", "rosto")]?.status, "concluida");

  const back = await gen(imagem);
  assert.equal(block(back.plan, "B21").items.find((i) => i.key === "rosto")!.state, "concluida");
  assert.equal(activeProduct(workspaceOf(back.record), false)?.name, "Sérum (exemplo)");
});

test("adiar uma tarefa de rotina não conclui e não dá XP", () => {
  const p = plan(A);
  const id = taskIdOf("B23", "manha-1");
  const next = ok(applyProgress(p, EMPTY_PROGRESS, { type: "adiar", taskId: id, at: NOW }));
  assert.equal(next.tasks[id].status, "adiada");
  const after = plan(A, next);
  assert.equal(after.tasks[id].state, "adiada");
  assert.equal(after.progress.done, 0);
  assert.ok(!("xp" in after) && !JSON.stringify(after.progress).includes("xp"));
});

test("sem IA, rede, aleatoriedade ou relógio nos módulos da Etapa 04", () => {
  for (const f of ["multiplication.ts", "product-analysis.ts", "workspace.ts", "content-kit.ts", "../../config/postiq.ts"]) {
    const src = readFileSync(fileURLToPath(new URL(`./${f}`, import.meta.url)), "utf8").replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
    assert.ok(!/fetch\(|deepseek|openai|anthropic|Math\.random|new Date|Date\.now|localStorage|computeXp|NEXT_PUBLIC_/i.test(src), f);
  }
});
