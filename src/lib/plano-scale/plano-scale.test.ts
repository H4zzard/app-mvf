/**
 * Motor do plano MVF SCALE (Etapa 02). Dados FICTÍCIOS (cenários da triagem).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { SCENARIOS } from "../triagem/scenarios.ts";
import { buildSubmission, type TriagemPlanInput, type TriagemSubmission } from "../triagem/contract.ts";
import { EMPTY_ACCOUNT_SETUP } from "../triagem/account-setup.ts";
import type { TriagemAnswers } from "../triagem/questions.ts";
import { BIO_MODELS, BLOCKS, BLOCK_IDS, BLOCKER_TEXTS, HANDLE_MODELS, LESSON_REFS, LEVEL_TABLE, SHOP_LOCK_MESSAGE, THIRTY_DAY_TABLE, getBlock, taskIdOf } from "./catalog.ts";
import { B28_CONFIRM, EMPTY_PROGRESS, MILESTONE_TASK, buildScalePlan, stableHash } from "./engine.ts";
import { applyProgress, reachThousandFollowers, seedFromTriagem } from "./progress.ts";
import { createMemoryStore } from "./storage.ts";
import { GENERATION_HOLD_PERCENT, generatePlan, generationView } from "./generation.ts";
import { LEGACY_EQUIVALENCES } from "./legacy-map.ts";
import type { ScalePlan, ScaleProgress } from "./types.ts";

/** Código sem comentários (os comentários explicam as proibições). */
const code = (src: string) => src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

const NOW = "2026-12-01T12:00:00.000Z";
const LATER = (days: number) => new Date(Date.parse(NOW) + days * 86_400_000).toISOString();

function submissionOf(answers: TriagemAnswers): TriagemSubmission {
  const r = buildSubmission(answers, EMPTY_ACCOUNT_SETUP);
  if (!r.ok) throw new Error("cenário incompleto: " + JSON.stringify(r.pending));
  return r.submission;
}
const inputOf = (a: TriagemAnswers) => submissionOf(a).planInput;
const plan = (i: TriagemPlanInput, p: ScaleProgress = EMPTY_PROGRESS, now = NOW) => buildScalePlan(i, p, { now });

const blocksOf = (pl: ScalePlan): string[] => pl.stages.flatMap((s) => s.blocks.map((b) => b.blockId));
const stageNums = (pl: ScalePlan) => pl.stages.map((s) => s.number);
const stage = (pl: ScalePlan, n: number) => pl.stages.find((s) => s.number === n);
const placed = (pl: ScalePlan, id: string) => pl.stages.flatMap((s) => s.blocks.filter((b) => b.blockId === id));

const A = inputOf(SCENARIOS.A_zero_fora_do_brasil);
const B = inputOf(SCENARIOS.B_conta_poucos_seguidores_ia);
const C = inputOf(SCENARIOS.C_aprovada_sem_vendas);
const D = inputOf(SCENARIOS.D_ja_vende);

/* --------------------------- Catálogo e invariantes --------------------------- */

test("catálogo: 30 blocos B00–B30 sem B20, cada um com páginas do PDF", () => {
  assert.equal(BLOCKS.length, 30);
  assert.ok(!BLOCK_IDS.includes("B20" as never));
  const expected = Array.from({ length: 31 }, (_, n) => `B${String(n).padStart(2, "0")}`).filter((b) => b !== "B20");
  assert.deepEqual([...BLOCK_IDS].sort(), expected);
  for (const b of BLOCKS) assert.ok(b.pdfPages.length > 0, b.id);
});

test("catálogo: ordem oficial das etapas 0–8", () => {
  const byStage: Record<number, string[]> = {};
  for (const b of BLOCKS) (byStage[b.stage] ??= []).push(b.id);
  assert.deepEqual(byStage, {
    0: ["B00", "B01", "B25"],
    1: ["B02", "B03", "B04", "B05", "B06"],
    2: ["B07", "B08"],
    3: ["B09", "B10", "B11", "B12"],
    4: ["B13", "B14", "B15", "B16", "B17", "B18"],
    5: ["B19", "B21", "B22"],
    6: ["B23", "B24"],
    7: ["B26", "B27"],
    8: ["B28", "B29", "B30"],
  });
});

test("catálogo: IDs de tarefa únicos e no formato do progresso", () => {
  const seen = new Set<string>();
  for (const b of BLOCKS)
    for (const it of b.items) {
      if (it.kind !== "tarefa" && it.kind !== "confirmacao") continue;
      const id = taskIdOf(b.id, it.key);
      assert.match(id, /^t-[a-z0-9-]{1,60}$/);
      assert.ok(!seen.has(id), `duplicado: ${id}`);
      seen.add(id);
    }
  assert.ok(seen.size > 60);
});

test("catálogo: sem links fictícios; sem correspondência confirmada a aula fica pendente", () => {
  const raw = readFileSync(new URL("./catalog.ts", import.meta.url), "utf8");
  assert.ok(!/https?:\/\//.test(raw), "nenhuma URL no catálogo");
  // Propostas por nome PARECIDO aguardam a equipe (D183): nunca ligadas automaticamente.
  for (const id of ["aula-comentarios-que-vendem", "aula-metricas-importam", "aula-violacao", "modulo-4-numi", "aula-multiplicacao", "tutorial-postiq"] as const) {
    assert.equal(LESSON_REFS[id].catalogLessonId, null, id);
  }
  for (const l of Object.values(LESSON_REFS)) if (l.catalogLessonId) assert.match(l.catalogLessonId, /^l-[a-z0-9-]+$/, l.id);
});

test("catálogo: recomendações (recommendedAfter) sem ciclo", () => {
  for (const b of BLOCKS) {
    const visit = (id: string, path: string[]) => {
      assert.ok(!path.includes(id), `ciclo em ${[...path, id].join(" → ")}`);
      for (const next of getBlock(id as never).recommendedAfter ?? []) visit(next, [...path, id]);
    };
    visit(b.id, []);
  }
});

test("catálogo: tabelas oficiais (5 níveis, 6 travas, 4 metas, bios)", () => {
  assert.equal(Object.keys(LEVEL_TABLE.rows).length, 5);
  assert.equal(Object.keys(BLOCKER_TEXTS).length, 6);
  assert.equal(Object.keys(THIRTY_DAY_TABLE.rows).length, 4);
  assert.equal(BIO_MODELS.length, 10);
  assert.equal(HANDLE_MODELS.length, 8);
  assert.equal(LEVEL_TABLE.rows.acima_10_mil[1], "Escala");
});

/* ------------------------------ Cenários do PDF ------------------------------ */

test("cenário A: B01 (só prévia), B02, Etapa 2 e Etapa 3 bloqueada; sem B03", () => {
  const p = buildScalePlan(A, EMPTY_PROGRESS, { now: NOW, previewHeld: true });
  const ids = blocksOf(p);
  for (const b of ["B01", "B02", "B07", "B08", "B09"]) assert.ok(ids.includes(b), b);
  assert.ok(!blocksOf(plan(A)).includes("B01"), "alunas: B01 retido não aparece");
  assert.ok(!ids.includes("B03"));
  const s3 = stage(p, 3)!;
  assert.equal(s3.locked, true);
  assert.equal(s3.lockReason, SHOP_LOCK_MESSAGE);
  assert.ok(s3.blocks.flatMap((b) => b.items).filter((i) => i.taskId).every((i) => i.state === "bloqueada"));
  assert.equal(p.shop.unlocked, false);
  assert.equal(p.nextAction.kind, "tarefa");
  // Etapa 03: o B01 (VPN) aguarda aprovação operacional — na prévia fica visível, mas não é a próxima ação.
  assert.equal(p.tasks[taskIdOf("B01", "1")].state, "bloqueada");
  assert.equal(p.nextAction.kind === "tarefa" && p.nextAction.taskId, taskIdOf("B02", "1"));
  // Etapas seguintes não ficam bloqueadas pela Etapa 3.
  assert.equal(stage(p, 4)?.locked ?? false, false);
});

test("cenário B: B03, Etapa 2, B15, B22; sem B14, B16, B17, B21; B29 também na Etapa 5", () => {
  const p = plan(B);
  const ids = blocksOf(p);
  for (const b of ["B03", "B07", "B15", "B22"]) assert.ok(ids.includes(b), b);
  for (const b of ["B02", "B14", "B16", "B17", "B21"]) assert.ok(!ids.includes(b), b);
  const b29 = placed(p, "B29");
  assert.deepEqual(b29.map((b) => b.placement).sort(), ["principal", "tambem_aqui"]);
  assert.equal(stageNums(p).includes(5), true);
});

test("cenário C: sem Etapa 2; Etapa 3 sem B09; B28 antes da venda; B29 em destaque na Etapa 5", () => {
  const p = plan(C);
  assert.ok(!stageNums(p).includes(2));
  const s3 = stage(p, 3)!;
  assert.equal(s3.locked, false);
  assert.ok(!s3.blocks.some((b) => b.blockId === "B09"));
  assert.ok(s3.blocks.some((b) => b.blockId === "B28" && b.placement === "antecipado"));
  const b29in5 = stage(p, 5)!.blocks.find((b) => b.blockId === "B29")!;
  assert.equal(b29in5.placement, "tambem_aqui");
  assert.equal(b29in5.highlighted, true);
  assert.equal(p.shop.unlocked, true);
  assert.equal(p.shop.affiliateApprovalVerified, false);
});

test("cenário D: sem Etapa 2, B13 recolhido (não concluído), nível Avançada", () => {
  const p = plan(D);
  assert.ok(!stageNums(p).includes(2));
  const b13 = placed(p, "B13")[0];
  assert.equal(b13.collapsed, true);
  assert.equal(b13.complete, false);
  assert.equal(p.level.label, "Avançada");
});

/* ------------------------------- Shop liberado ------------------------------- */

test("Shop: seguidores × afiliada (declarado, nunca verificado)", () => {
  const base = { ...C };
  const cases: [TriagemPlanInput["seguidores"], TriagemPlanInput["contaAfiliada"], boolean][] = [
    ["de_0_a_999", "nao_criei", false],
    ["de_0_a_999", "nao_aprovada", false],
    ["de_0_a_999", "aprovada_sem_vendas", true],
    ["de_0_a_999", "ja_vendi", true],
    ["mais_de_1_mil", "nao_criei", true],
    ["mais_de_2_mil", "nao_aprovada", true],
  ];
  for (const [seg, af, unlocked] of cases) {
    const p = plan({ ...base, seguidores: seg, contaAfiliada: af });
    assert.equal(p.shop.unlocked, unlocked, `${seg}/${af}`);
    assert.equal(p.shop.affiliateApprovalVerified, false);
  }
});

test("marco 1.000 seguidores: libera a Etapa 3 sem concluir B09/B11/B12 nem mudar a afiliada", () => {
  const before = plan(A);
  const r = applyProgress(before, EMPTY_PROGRESS, { type: "concluir", taskId: MILESTONE_TASK, at: NOW });
  assert.ok(r.ok);
  if (!r.ok) return;
  assert.ok(r.progress.milestones.milSeguidores);
  const after = plan(A, r.progress);
  assert.equal(after.shop.unlocked, true);
  assert.equal(after.shop.via, "marco");
  assert.equal(after.shop.affiliateDeclared, "nao_criei");
  assert.equal(stage(after, 3)!.locked, false);
  for (const [id, t] of Object.entries(after.tasks)) if (/^t-s-b(09|11|12)-/.test(id)) assert.notEqual(t.state, "concluida", id);
  // Idempotente.
  assert.equal(reachThousandFollowers(r.progress, LATER(3)), r.progress);
});

test("tarefa bloqueada pelo Shop não pode ser concluída", () => {
  const p = plan(A);
  const r = applyProgress(p, EMPTY_PROGRESS, { type: "concluir", taskId: taskIdOf("B09", "1"), at: NOW });
  assert.equal(r.ok, false);
});

/* ------------------------------ Regras de blocos ------------------------------ */

test("B02 e B03 são exclusivos em todos os cenários", () => {
  for (const a of Object.values(SCENARIOS)) {
    const ids = blocksOf(plan(inputOf(a)));
    assert.ok(!(ids.includes("B02") && ids.includes("B03")));
  }
});

test("nível pela comissão (5 níveis) e meta de 30 dias pela pergunta 21", () => {
  const levels = Object.keys(LEVEL_TABLE.rows) as TriagemPlanInput["comissao"][];
  const labels = levels.map((c) => plan({ ...D, comissao: c }).level.label);
  assert.equal(new Set(labels).size, 5);
  for (const meta of Object.keys(THIRTY_DAY_TABLE.rows) as TriagemPlanInput["meta30Dias"][]) {
    const b26 = placed(plan({ ...D, meta30Dias: meta }), "B26")[0];
    assert.ok(b26, meta);
    const table = b26.items.find((i) => i.table)?.table;
    assert.ok(table && table.rows.length > 0, meta);
  }
});

test("trava (6 opções) monta o plano sem erro", () => {
  for (const trava of Object.keys(BLOCKER_TEXTS) as TriagemPlanInput["trava"][]) {
    const p = plan({ ...C, trava });
    assert.ok(p.stages.length > 0, trava);
  }
});

test("B21 soma os formatos escolhidos; B22 só no IA", () => {
  const one = placed(plan({ ...C, perfil: { modo: "minha_imagem", aparicao: ["rosto"] } }), "B21")[0];
  const all = placed(plan({ ...C, perfil: { modo: "minha_imagem", aparicao: ["rosto", "terceira_pessoa", "broll_pov"] } }), "B21")[0];
  assert.ok(all.items.filter((i) => i.taskId).length > one.items.filter((i) => i.taskId).length);
  assert.equal(placed(plan(C), "B22").length, 0);
  assert.equal(placed(plan(B), "B22").length, 1);
});

test("B18 só para categorias NUMI no perfil de imagem; B17 sem linha para cosmético/outras", () => {
  assert.equal(placed(plan({ ...C, categorias: ["moda"] }), "B18").length, 0);
  assert.equal(placed(plan({ ...C, categorias: ["skincare"] }), "B18").length, 1);
  const b17 = placed(plan({ ...C, categorias: ["outras"] }), "B17")[0];
  assert.ok(b17);
});

test("B19: tarefa extra só para quem nunca postou", () => {
  const extra = taskIdOf("B19", "extra");
  assert.ok(plan(A).tasks[extra]);
  assert.ok(!plan(C).tasks[extra]);
});

test("B11 sem resposta de vitrine mostra informação pendente", () => {
  const b11 = placed(plan({ ...A, vitrine: null }, { ...EMPTY_PROGRESS, milestones: { milSeguidores: NOW } }), "B11")[0];
  assert.ok(b11?.pendingInfo);
});

test("B28: antecipado só enquanto não confirmado; bloqueia só tarefas de vídeo de venda", () => {
  const p = plan(C);
  const sale = Object.entries(p.tasks).filter(([, t]) => t.saleVideo);
  assert.ok(sale.length > 0);
  assert.ok(sale.every(([, t]) => t.state === "bloqueada"));
  assert.ok(Object.values(p.tasks).some((t) => !t.saleVideo && t.state === "disponivel"));
  const r = applyProgress(p, EMPTY_PROGRESS, { type: "concluir", taskId: B28_CONFIRM, at: NOW });
  assert.ok(r.ok);
  if (!r.ok) return;
  const after = plan(C, r.progress);
  assert.ok(!placed(after, "B28").some((b) => b.placement === "antecipado"));
  assert.ok(Object.values(after.tasks).filter((t) => t.saleVideo).some((t) => t.state === "disponivel"));
});

test("B29 em dois lugares com UMA identidade de progresso", () => {
  const p = plan(C);
  const id = taskIdOf("B29", "comparar");
  const r = applyProgress(p, EMPTY_PROGRESS, { type: "concluir", taskId: id, at: NOW });
  assert.ok(r.ok);
  if (!r.ok) return;
  const views = placed(plan(C, r.progress), "B29").flatMap((b) => b.items.filter((i) => i.taskId === id));
  assert.equal(views.length, 2);
  assert.ok(views.every((v) => v.state === "concluida"));
  assert.equal(plan(C, r.progress).progress.done, 1);
});

test("B08 destacado depois de 7 dias do início do crescimento", () => {
  const prog: ScaleProgress = { ...EMPTY_PROGRESS, growthStartedAt: NOW };
  assert.equal(placed(plan(A, prog, LATER(3)), "B08")[0].highlighted, false);
  assert.equal(placed(plan(A, prog, LATER(7)), "B08")[0].highlighted, true);
});

test("B30: tarefas aguardam resultado sem vendas anteriores", () => {
  const p = plan(C);
  assert.equal(p.tasks[taskIdOf("B30", "1")]?.state, "aguardando_resultado");
  assert.notEqual(plan(D).tasks[taskIdOf("B30", "1")]?.state, "aguardando_resultado");
});

/* --------------------------------- Progresso --------------------------------- */

test("“Fazer depois” adia sem concluir; próxima ação pula; tudo adiado → retomar", () => {
  let p = plan(A);
  let prog = EMPTY_PROGRESS;
  const first = p.nextAction.kind === "tarefa" ? p.nextAction.taskId : "";
  let r = applyProgress(p, prog, { type: "adiar", taskId: first, at: NOW });
  assert.ok(r.ok);
  if (!r.ok) return;
  prog = r.progress;
  p = plan(A, prog);
  assert.equal(p.tasks[first].state, "adiada");
  assert.notEqual(p.nextAction.kind === "tarefa" && p.nextAction.taskId, first);
  assert.equal(p.progress.done, 0);
  // Adia todas as disponíveis.
  for (const [id, t] of Object.entries(p.tasks)) {
    if (t.state !== "disponivel") continue;
    r = applyProgress(plan(A, prog), prog, { type: "adiar", taskId: id, at: NOW });
    if (r.ok) prog = r.progress;
  }
  assert.equal(plan(A, prog).nextAction.kind, "retomar_adiadas");
});

test("“Já fiz” conclui só aquela tarefa", () => {
  const p = plan(A);
  const id = taskIdOf("B02", "1");
  const r = applyProgress(p, EMPTY_PROGRESS, { type: "concluir", taskId: id, at: NOW });
  assert.ok(r.ok);
  if (!r.ok) return;
  const after = plan(A, r.progress);
  assert.equal(after.progress.done, 1);
  assert.equal(after.tasks[taskIdOf("B02", "2")].state, "disponivel");
});

test("replanejar preserva registros; variantes não se confundem (foto real ≠ personagem IA)", () => {
  const imgId = taskIdOf("B04", "img-1");
  const iaId = taskIdOf("B04", "ia-1");
  const r = applyProgress(plan(C), EMPTY_PROGRESS, { type: "concluir", taskId: imgId, at: NOW });
  assert.ok(r.ok);
  if (!r.ok) return;
  const ia = plan({ ...C, perfil: { modo: "ia_100", aparicao: null } }, r.progress);
  assert.ok(!ia.tasks[imgId]);
  assert.notEqual(ia.tasks[iaId]?.state, "concluida");
  assert.ok(ia.inactiveRecords.includes(imgId));
  const back = plan(C, r.progress);
  assert.equal(back.tasks[imgId].state, "concluida");
});

test("mudar nome ou meta não perde progresso", () => {
  const id = taskIdOf("B02", "1");
  const r = applyProgress(plan(A), EMPTY_PROGRESS, { type: "concluir", taskId: id, at: NOW });
  assert.ok(r.ok);
  if (!r.ok) return;
  const p = plan({ ...A, nome: "Outro Nome", meta30Dias: "aumentar_comissao" }, r.progress);
  assert.equal(p.tasks[id].state, "concluida");
  assert.equal(p.name, "Outro Nome");
});

test("semente da triagem: só o que foi marcado concluído, na variante certa, sem sobrescrever", () => {
  const input: TriagemPlanInput = { ...C, estruturaConta: { ...C.estruturaConta, foto: "concluido", bio: "pendente" } };
  const s = seedFromTriagem(EMPTY_PROGRESS, input, NOW);
  assert.equal(s.tasks[taskIdOf("B04", "img-1")]?.source, "triagem");
  assert.ok(!s.tasks[taskIdOf("B04", "ia-1")]);
  assert.ok(!s.tasks[taskIdOf("B06", "1")]);
  assert.equal(seedFromTriagem(s, input, LATER(1)), s);
});

test("sem equivalência legada não comprovada; XP não é tocado", () => {
  assert.equal(LEGACY_EQUIVALENCES.length, 0);
  const dir = fileURLToPath(new URL(".", import.meta.url));
  for (const f of readdirSync(dir).filter((f) => f.endsWith(".ts") && !f.endsWith(".test.ts"))) {
    const src = code(readFileSync(join(dir, f), "utf8"));
    assert.ok(!/computeXp|statusMap|localStorage|fetch\(|Math\.random|deepseek/i.test(src), f);
  }
});

test("componentes do plano não usam localStorage nem rede", () => {
  const dir = fileURLToPath(new URL("../../components/plano-scale/", import.meta.url));
  for (const f of readdirSync(dir, { recursive: true }).map(String).filter((f) => /\.tsx?$/.test(f))) {
    const src = code(readFileSync(join(dir, f), "utf8"));
    assert.ok(!/localStorage|sessionStorage|fetch\(|NEXT_PUBLIC_/.test(src), f);
  }
});

test("determinístico: mesmas respostas, mesmo plano e mesmo journeyId", () => {
  assert.deepEqual(plan(B), plan(B));
  assert.equal(stableHash({ a: 1, b: 2 }), stableHash({ b: 2, a: 1 }));
  assert.notEqual(plan(B).journeyId, plan(C).journeyId);
});

/* --------------------------------- Geração --------------------------------- */

test("geração: salva só o planInput (sem dados da equipe) e é idempotente", async () => {
  const store = createMemoryStore();
  const sub = submissionOf(SCENARIOS.C_aprovada_sem_vendas);
  const r1 = await generatePlan(store, sub, NOW);
  assert.ok(r1.ok);
  const rec = await store.loadRecord();
  const raw = JSON.stringify(rec);
  for (const k of ["whatsapp", "renda", "ocupacao", "objetivo", "teamData"]) assert.ok(!raw.includes(k), k);
  const r2 = await generatePlan(store, sub, LATER(1));
  assert.ok(r2.ok && r2.reused);
});

test("geração: erro recuperável, tentar de novo funciona sem perder respostas", async () => {
  const store = createMemoryStore({ failSaves: 1 });
  const sub = submissionOf(SCENARIOS.A_zero_fora_do_brasil);
  const r1 = await generatePlan(store, sub, NOW);
  assert.equal(r1.ok, false);
  assert.equal((await store.loadGeneration()).status, "falhou");
  const r2 = await generatePlan(store, sub, NOW);
  assert.ok(r2.ok && !r2.reused);
  assert.equal((await store.loadGeneration()).status, "concluida");
});

test("geração: replanejar mantém o progresso do registro anterior", async () => {
  const store = createMemoryStore();
  const sub = submissionOf(SCENARIOS.A_zero_fora_do_brasil);
  const r1 = await generatePlan(store, sub, NOW);
  assert.ok(r1.ok);
  if (!r1.ok) return;
  const id = taskIdOf("B02", "1");
  const done = applyProgress(r1.plan, r1.record.progress, { type: "concluir", taskId: id, at: NOW });
  assert.ok(done.ok);
  if (!done.ok) return;
  await store.saveRecord({ ...r1.record, progress: done.progress });
  const sub2 = submissionOf({ ...SCENARIOS.A_zero_fora_do_brasil, meta_30_dias: "aumentar_comissao" });
  const r2 = await generatePlan(store, sub2, LATER(1));
  assert.ok(r2.ok && !r2.reused);
  if (!r2.ok) return;
  assert.equal(r2.plan.tasks[id].state, "concluida");
});

test("tela de geração: 95% enquanto demora; 100% só com plano salvo e 6 s", () => {
  assert.equal(generationView(0, "pendente").percent, 0);
  const slow = generationView(20_000, "pendente");
  assert.equal(slow.phase, "gerando");
  assert.equal(slow.percent, GENERATION_HOLD_PERCENT);
  assert.equal(slow.stepsDone, 3);
  assert.equal(generationView(3000, "ok").phase, "gerando");
  assert.deepEqual(generationView(6000, "ok"), { phase: "pronto", percent: 100, stepsDone: 4 });
  assert.equal(generationView(1000, "erro").phase, "erro");
});
