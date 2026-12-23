/**
 * Etapa 05 — metas, evolução, proteção, otimização e Início (B26–B30). Dados FICTÍCIOS.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { SCENARIOS } from "../triagem/scenarios.ts";
import { buildSubmission, type TriagemPlanInput } from "../triagem/contract.ts";
import { EMPTY_ACCOUNT_SETUP } from "../triagem/account-setup.ts";
import { triagemActivation } from "../triagem/activation.ts";
import type { TriagemAnswers } from "../triagem/questions.ts";
import { LEVEL_TABLE, THIRTY_DAY_LINKS, THIRTY_DAY_TABLE, getBlock, taskIdOf } from "./catalog.ts";
import { B28_CONFIRM, EMPTY_PROGRESS, buildScalePlan } from "./engine.ts";
import { applyProgress } from "./progress.ts";
import {
  B28_RULES,
  DIAGNOSIS_IDS,
  DIAGNOSIS_LINKS,
  EMPTY_DIAGNOSIS,
  EMPTY_PROTECTION,
  PROTECTION_NOT_READY,
  SAMPLE_RULE_INDEX,
  chooseDiagnosis,
  cleanOptimization,
  confirmProtection,
  diagnosisRowIndex,
  guardProgressAction,
  planBlockRefs,
  protectionReady,
} from "./protecao-ajuste.ts";
import { EMPTY_WORKSPACE, reduceWorkspace, type ScaleWorkspace, type WorkspaceAction } from "./workspace.ts";
import { createMemoryStore, workspaceOf } from "./storage.ts";
import { generatePlan, type GenerationResult } from "./generation.ts";
import { progressPercent, resolvePlanTarget, scaleHomeSummary, taskHref } from "./home.ts";
import { printInventory } from "./prints.ts";
import { navHrefFor, getDestination, SCALE_PLAN_HREF } from "../navigation/destinations.ts";
import type { ScalePlan, ScaleProgress } from "./types.ts";

const NOW = "2026-12-01T12:00:00.000Z";
const LATER = "2027-06-01T12:00:00.000Z";

const submit = (a: TriagemAnswers) => {
  const r = buildSubmission(a, EMPTY_ACCOUNT_SETUP);
  if (!r.ok) throw new Error(`cenário incompleto: ${JSON.stringify(r.pending)}`);
  return r.submission;
};
const inputOf = (a: TriagemAnswers) => submit(a).planInput;
const plan = (i: TriagemPlanInput, p: ScaleProgress = EMPTY_PROGRESS, now = NOW) => buildScalePlan(i, p, { now });
const placed = (pl: ScalePlan, id: string) => pl.stages.flatMap((s) => s.blocks.filter((b) => b.blockId === id));
const block = (pl: ScalePlan, id: string) => placed(pl, id)[0];
const ok = (r: ReturnType<typeof applyProgress>) => {
  assert.ok(r.ok, r.ok ? "" : r.reason);
  return (r as { ok: true; progress: ScaleProgress }).progress;
};
const act = (ws: ScaleWorkspace, a: WorkspaceAction) => {
  const r = reduceWorkspace(ws, a, new Set());
  assert.ok(r.ok, r.ok ? "" : r.reason);
  return (r as { ok: true; workspace: ScaleWorkspace }).workspace;
};
const src = (rel: string) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), "utf8");
const code = (rel: string) => src(rel).replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");

/** A: iniciante, própria imagem, nunca postou, sem Shop, meta “Primeira venda”. */
const A = inputOf(SCENARIOS.A_zero_fora_do_brasil);
/** B: 100% IA, postou sem resultado. */
const B = inputOf(SCENARIOS.B_conta_poucos_seguidores_ia);
/** C: Shop liberado (aprovada sem vendas), postou sem resultado, trava “Postei e não vendi”. */
const C = inputOf(SCENARIOS.C_aprovada_sem_vendas);
/** D: já vende, posta com frequência, R$ 3 a 10 mil, meta “Aumentar comissão”. */
const D = inputOf(SCENARIOS.D_ja_vende);
const METAS = Object.keys(THIRTY_DAY_TABLE.rows) as TriagemPlanInput["meta30Dias"][];
const LEVELS = Object.keys(LEVEL_TABLE.rows) as TriagemPlanInput["comissao"][];
const withMeta = (m: TriagemPlanInput["meta30Dias"]) => inputOf({ ...SCENARIOS.A_zero_fora_do_brasil, meta_30_dias: m });

/* ---------------------------------- B26 ---------------------------------- */

test("B26: as 4 metas oficiais, cada uma com exatamente 4 semanas iguais à tabela da p. 16", () => {
  assert.deepEqual(METAS, ["primeira_venda", "chegar_2_mil_seguidores", "vender_com_constancia", "aumentar_comissao"]);
  for (const m of METAS) {
    const it = block(plan(withMeta(m)), "B26").items.find((i) => i.weeks)!;
    const row = THIRTY_DAY_TABLE.rows[m];
    assert.equal(it.goal, row[0]);
    assert.equal(it.weeks!.length, 4, "sem semana extra");
    assert.deepEqual(
      it.weeks!.map((w) => w.text),
      row.slice(1),
    );
    assert.deepEqual(
      it.weeks!.map((w) => w.number),
      [1, 2, 3, 4],
    );
  }
});

test("B26: textos oficiais conferidos (meta 1 e meta 4)", () => {
  assert.deepEqual(THIRTY_DAY_TABLE.rows.primeira_venda.slice(1), ["Perfil e produto", "20 vídeos em andamento", "Completar 20 e ler os números", "Repetir o que funcionou ou ver o que precisa mudar"]);
  assert.equal(THIRTY_DAY_TABLE.rows.aumentar_comissao[1], "Achar o vídeo que mais vendeu");
  assert.equal(THIRTY_DAY_TABLE.rows.vender_com_constancia[3], "Repost e comentários");
  assert.match(THIRTY_DAY_TABLE.rows.chegar_2_mil_seguidores[1], /lives/);
});

test("B26: o roteiro não cria tarefas — trocar a meta não muda o conjunto de tarefas", () => {
  const ids = (m: TriagemPlanInput["meta30Dias"]) => Object.keys(plan(withMeta(m)).tasks).sort();
  for (const m of METAS) assert.deepEqual(ids(m), ids("primeira_venda"));
  assert.equal(
    getBlock("B26").items.filter((i) => i.kind === "tarefa" || i.kind === "confirmacao").length,
    0,
  );
});

test("B26: atalhos só para blocos presentes na jornada ativa (lista da proposta)", () => {
  for (const m of METAS) {
    const pl = plan(withMeta(m));
    const weeks = block(pl, "B26").items.find((i) => i.weeks)!.weeks!;
    weeks.forEach((w, k) => {
      for (const r of w.related) {
        assert.equal(r.kind, "bloco");
        if (r.kind === "bloco") {
          assert.ok(THIRTY_DAY_LINKS[m][k].includes(r.blockId));
          assert.ok(placed(pl, r.blockId).length > 0, `${r.blockId} fora do plano`);
        }
      }
    });
  }
  // IA: B21 (própria imagem) não aparece; B22 sim.
  const ia = block(plan({ ...B, meta30Dias: "primeira_venda" }), "B26").items.find((i) => i.weeks)!.weeks![1];
  assert.ok(!ia.related.some((r) => r.kind === "bloco" && r.blockId === "B21"));
  assert.ok(ia.related.some((r) => r.kind === "bloco" && r.blockId === "B22"));
});

test("B26: nenhuma semana conclui pelo tempo; o estado vem só dos blocos ligados concluídos", () => {
  const i = withMeta("primeira_venda");
  const early = block(plan(i, EMPTY_PROGRESS, NOW), "B26").items.find((x) => x.weeks)!.weeks!;
  const late = block(plan(i, EMPTY_PROGRESS, LATER), "B26").items.find((x) => x.weeks)!.weeks!;
  assert.deepEqual(early, late, "seis meses depois, nada muda sem progresso");
  assert.ok(early.every((w) => w.relatedDone === 0 && !("complete" in w)));
  const p = ok(applyProgress(plan(i), EMPTY_PROGRESS, { type: "concluir", taskId: taskIdOf("B29", "comparar"), at: NOW }));
  const after = block(plan(i, p), "B26").items.find((x) => x.weeks)!.weeks!;
  assert.equal(after[2].relatedDone, 1, "semana 3 (ler os números) liga ao B29 concluído");
});

test("B26: trocar a meta preserva todas as conclusões", () => {
  const i1 = withMeta("primeira_venda");
  let p = ok(applyProgress(plan(i1), EMPTY_PROGRESS, { type: "concluir", taskId: taskIdOf("B23", "manha-1"), at: NOW }));
  p = ok(applyProgress(plan(i1, p), p, { type: "concluir", taskId: taskIdOf("B29", "comparar"), at: NOW }));
  for (const m of METAS) {
    const pl = plan(withMeta(m), p);
    assert.equal(pl.progress.done, 2);
    assert.equal(pl.inactiveRecords.length, 0);
  }
});

/* ---------------------------------- B27 ---------------------------------- */

test("B27: os 5 níveis e focos pela pergunta 9, um só marcado como atual", () => {
  const expected = {
    nada: ["Iniciante", "Primeira venda, um produto"],
    ate_500: ["Começando", "Repetir o que já vendeu"],
    de_500_a_3_mil: ["Em crescimento", "Mais vídeos por dia"],
    de_3_a_10_mil: ["Avançada", "Mais produtos campeões"],
    acima_10_mil: ["Escala", "Vários produtos e rotina em lote"],
  } as const;
  for (const c of LEVELS) {
    const pl = plan({ ...D, comissao: c });
    assert.deepEqual([pl.level.label, pl.level.focus], expected[c]);
    const levels = block(pl, "B27").items.find((i) => i.levels)!.levels!;
    assert.deepEqual(
      levels.map((l) => l.id),
      LEVELS,
    );
    assert.deepEqual(
      levels.filter((l) => l.current).map((l) => l.id),
      [c],
    );
  }
});

test("B27: mudar a faixa não muda tarefas concluídas nem dá benefício comercial", () => {
  const p = ok(applyProgress(plan(D), EMPTY_PROGRESS, { type: "concluir", taskId: taskIdOf("B23", "manha-1"), at: NOW }));
  const a = plan({ ...D, comissao: "ate_500" }, p);
  const b = plan({ ...D, comissao: "acima_10_mil" }, p);
  assert.equal(a.progress.done, 1);
  assert.equal(b.progress.done, 1);
  assert.deepEqual(a.shop, b.shop, "o nível não mexe no Shop");
  assert.ok(!/xp|permiss|matricul|assinatura/i.test(JSON.stringify(b.level)));
  // Permissões, matrícula e XP não leem o nível do método.
  for (const f of ["../auth/permissions.ts", "../demo/xp.ts", "../demo/economy.ts"]) assert.ok(!/plano-scale|LEVEL_TABLE/.test(src(f)), f);
});

test("B27: o nível não chega à Tribo, ao Ranking nem a áreas públicas (só o plano e o Início usam o SCALE)", () => {
  const root = fileURLToPath(new URL("../../", import.meta.url));
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, e.name);
      if (e.isDirectory()) walk(full);
      else if (/\.(ts|tsx)$/.test(e.name)) files.push(full);
    }
  };
  walk(root);
  const allowed = [
    /^lib\/plano-scale\//,
    /^components\/plano-scale\//,
    /^app\/\(app\)\/meu-plano\/scale\//,
    /^components\/primeiro-acesso\//,
    /^components\/dashboard\/(scale-home|dashboard-view)\.tsx$/,
    /^components\/layout\/(bottom-nav|sidebar-nav)\.tsx$/,
    // Etapa 06: portão e estado inicial decididos no servidor (só lê o modo e o estado da própria aluna).
    /^app\/\(app\)\/layout\.tsx$/,
    /^lib\/triagem\/access\.ts$/,
    // D170: porta de entrada das telas do plano (só modo do portão e presença de triagem/plano; nada de nível ou comissão).
    /^lib\/data\/onboarding-guard\.ts$/,
    /^components\/auth\/onboarding-gate\.tsx$/,
    // D185: jornada da Dani usa o MESMO portão (só o modo e o rpc da própria aluna; nada de nível ou comissão).
    /^lib\/jornada-dani\/server\.ts$/,
    // D208: teste da liberação da jornada (só o modo do portão `dani`; nada de nível ou comissão).
    /^lib\/jornada-dani\/liberacao\.test\.ts$/,
    // D173: a Nina recebe só a FASE da jornada (nada de nível, comissão ou respostas).
    /^lib\/support-ai\/server\.ts$/,
    // Etapa 06: Gestão da EQUIPE (permissão + auditoria), nunca área pública da aluna.
    /^lib\/admin\/gestao-(real|server)(\.test)?\.ts$/,
    /^app\/\(gestao\)\/gestao\/metodologia\/page\.tsx$/,
    /^components\/gestao\/methodology-editor\.tsx$/,
    // D179: `/api/versao` lê só as CONSTANTES de versão (metodologia e motor); nada da aluna.
    /^lib\/app-update\/server\.ts$/,
  ];
  const importers = files
    .map((f) => f.slice(root.length).split(sep).join("/"))
    .filter((rel) => /from "[^"]*plano-scale/.test(readFileSync(join(root, rel), "utf8")));
  for (const rel of importers) assert.ok(allowed.some((r) => r.test(rel)), `importa o plano SCALE fora do permitido: ${rel}`);
  // O menu e o Início antigo só leem o sinal de presença (nada de nível, comissão ou progresso).
  for (const rel of ["components/layout/bottom-nav.tsx", "components/layout/sidebar-nav.tsx"]) {
    assert.ok(!/LEVEL_TABLE|comissao|level/.test(readFileSync(join(root, rel), "utf8")), rel);
  }
});

/* ---------------------------------- B28 ---------------------------------- */

test("B28: os 6 cuidados oficiais da p. 17, em ordem", () => {
  const rules = getBlock("B28").items.find((i) => i.key === "regras")!.options!;
  assert.equal(rules.length, B28_RULES);
  assert.equal(rules[0], "O produto do vídeo é o mesmo do carrinho.");
  assert.match(rules[1], /^Não prometa resultado garantido nem prazo/);
  assert.equal(rules[2], "Não diga que cura, trata ou previne doença.");
  assert.equal(rules[3], "Não fale mal de outra marca nem use marca alheia sem autorização.");
  assert.equal(rules[4], "Não use só foto de catálogo ou imagem de IA sem mostrar o produto.");
  assert.equal(rules[SAMPLE_RULE_INDEX], "Recebeu amostra gratuita, poste.");
});

test("B28: conferência — 5 cuidados + resposta da amostra (inclusive “não se aplica”)", () => {
  assert.equal(protectionReady(EMPTY_PROTECTION), false);
  let ws = EMPTY_WORKSPACE;
  for (let k = 0; k < 5; k++) ws = act(ws, { type: "protection-check", index: k, checked: true, at: NOW });
  assert.equal(protectionReady(ws.protection), false, "falta a amostra");
  const naoSeAplica = act(ws, { type: "protection-sample", value: "nao_se_aplica", at: NOW });
  assert.equal(protectionReady(naoSeAplica.protection), true);
  assert.equal(protectionReady(act(ws, { type: "protection-sample", value: "entendi", at: NOW }).protection), true);
  // Desmarcar volta a não estar pronta; índice da amostra e fora da faixa são recusados.
  assert.equal(protectionReady(act(naoSeAplica, { type: "protection-check", index: 2, checked: false, at: NOW }).protection), false);
  for (const index of [SAMPLE_RULE_INDEX, -1, 6, 1.5]) assert.equal(reduceWorkspace(ws, { type: "protection-check", index, checked: true, at: NOW }, new Set()).ok, false);
});

test("B28: a confirmação não passa pelo “Já fiz” genérico nem sem a conferência", () => {
  assert.ok(guardProgressAction({ type: "concluir", taskId: B28_CONFIRM, at: NOW }));
  assert.equal(guardProgressAction({ type: "adiar", taskId: B28_CONFIRM, at: NOW }), null);
  assert.equal(guardProgressAction({ type: "concluir", taskId: taskIdOf("B23", "manha-1"), at: NOW }), null);
  const pl = plan(C);
  const r = confirmProtection(pl, EMPTY_PROGRESS, EMPTY_PROTECTION, NOW);
  assert.deepEqual(r, { ok: false, reason: PROTECTION_NOT_READY });
  const ready = { understood: [0, 1, 2, 3, 4], sample: "nao_se_aplica" as const };
  const p = ok(confirmProtection(pl, EMPTY_PROGRESS, ready, NOW));
  assert.equal(p.tasks[B28_CONFIRM].status, "concluida");
  // Confirmar de novo não duplica registro nem evento.
  const again = ok(confirmProtection(plan(C, p), p, ready, LATER));
  assert.equal(again.events.length, p.events.length);
});

test("B28: protege as publicações de venda (B12 e B24) e libera depois da confirmação", () => {
  const sale = [taskIdOf("B12", "carrinho-6"), taskIdOf("B24", "5")];
  const before = plan(C);
  for (const id of sale) {
    assert.equal(before.tasks[id].state, "bloqueada", id);
    assert.equal(applyProgress(before, EMPTY_PROGRESS, { type: "concluir", taskId: id, at: NOW }).ok, false);
  }
  const p = ok(confirmProtection(before, EMPTY_PROGRESS, { understood: [0, 1, 2, 3, 4], sample: "entendi" }, NOW));
  const after = plan(C, p);
  for (const id of sale) assert.notEqual(after.tasks[id].state, "bloqueada", id);
  // Todas as tarefas de venda do motor passam pela mesma regra.
  for (const [id, t] of Object.entries(before.tasks)) if (t.saleVideo) assert.equal(t.state, "bloqueada", id);
});

test("B28: não é bloqueio global — treino, rotina, conteúdo e produto continuam disponíveis", () => {
  const pl = plan(A);
  for (const id of [taskIdOf("B19", "extra"), taskIdOf("B23", "manha-1"), taskIdOf("B23", "semana-1")]) {
    assert.ok(pl.tasks[id], `${id} deveria existir para A`);
    assert.equal(pl.tasks[id].state, "disponivel", id);
  }
  assert.ok(Object.values(pl.tasks).filter((t) => t.state === "bloqueada").every((t) => t.blockId <= "B12" || t.saleVideo), "só Shop/venda bloqueiam");
});

test("B28: antecipado e Etapa 8 com o MESMO ID; some do topo depois de confirmar", () => {
  const before = plan(C);
  const copies = placed(before, "B28");
  assert.deepEqual(
    copies.map((b) => b.placement).sort(),
    ["antecipado", "principal"],
  );
  const ids = copies.map((b) => b.items.find((i) => i.key === "confirmar")!.taskId);
  assert.equal(new Set(ids).size, 1);
  assert.equal(Object.keys(before.tasks).filter((id) => id === B28_CONFIRM).length, 1);
  const p = ok(confirmProtection(before, EMPTY_PROGRESS, { understood: [0, 1, 2, 3, 4], sample: "entendi" }, NOW));
  const after = placed(plan(C, p), "B28");
  assert.deepEqual(
    after.map((b) => b.placement),
    ["principal"],
  );
  assert.equal(after[0].items.find((i) => i.key === "confirmar")!.state, "concluida");
});

/* ---------------------------------- B29 ---------------------------------- */

test("B29: as 4 situações da p. 17, na ordem da tabela, com problema e orientação", () => {
  const rows = getBlock("B29").items.find((i) => i.key === "diagnostico")!.table!.rows;
  assert.equal(rows.length, DIAGNOSIS_IDS.length);
  const at = (id: (typeof DIAGNOSIS_IDS)[number]) => rows[diagnosisRowIndex(id)];
  assert.match(at("retencao_baixa")[0], /^Retenção baixa/);
  assert.equal(at("retencao_baixa")[1], "Gancho");
  assert.equal(at("retencao_baixa")[2], "Novo gancho, com ação");
  assert.equal(at("visualiza_nao_clica")[0], "Visualiza e não clica");
  assert.equal(at("visualiza_nao_clica")[1], "Conteúdo não gerou desejo");
  assert.equal(at("ctr_alto_conversao_baixa")[0], "CTR alto e conversão baixa");
  assert.match(at("ctr_alto_conversao_baixa")[2], /o mais barato, o anunciado, o da loja mais forte.*Depois, o produto/);
  assert.equal(at("ctr_baixo_conversao_alta")[0], "CTR baixo e conversão alta");
  assert.equal(at("ctr_baixo_conversao_alta")[2], "Melhorar gancho e vídeo");
});

test("B29: escolha manual; trocar guarda histórico; limpar não apaga; inválido recusado", () => {
  let d = chooseDiagnosis(EMPTY_DIAGNOSIS, "retencao_baixa", NOW)!;
  assert.equal(d.situation, "retencao_baixa");
  assert.equal(chooseDiagnosis(d, "retencao_baixa", LATER), d, "mesma escolha não duplica");
  d = chooseDiagnosis(d, "ctr_alto_conversao_baixa", LATER)!;
  assert.deepEqual(
    d.history.map((h) => h.situation),
    ["ctr_alto_conversao_baixa", "retencao_baixa"],
  );
  const cleared = chooseDiagnosis(d, null, LATER)!;
  assert.equal(cleared.situation, null);
  assert.equal(cleared.history.length, 2);
  assert.equal(chooseDiagnosis(d, "qualquer" as never, NOW), null);
  assert.equal(reduceWorkspace(EMPTY_WORKSPACE, { type: "set-diagnosis", situation: "outra" as never, at: NOW }, new Set()).ok, false);
});

test("B29: sem limites inventados — a ferramenta não usa os critérios de produto do B13", () => {
  const c = code("./protecao-ajuste.ts");
  assert.ok(!/product-analysis|PRODUCT_THRESHOLDS|ctr\s*[<>]=?|retention\s*[<>]/i.test(c));
  assert.ok(!/product-analysis|PRODUCT_THRESHOLDS/.test(code("../../components/plano-scale/kit/protection-blocks.tsx")));
});

test("B29: destaque pelas perguntas 10 e 20", () => {
  assert.equal(block(plan(C), "B29").highlighted, true, "postou sem resultado + postei e não vendi");
  assert.equal(block(plan({ ...D, publica: "posto_com_frequencia", trava: "falta_de_tempo" }), "B29").highlighted, false);
  assert.equal(block(plan({ ...A, trava: "postei_e_nao_vendi" }), "B29").highlighted, true);
  assert.equal(block(plan({ ...D, publica: "postei_sem_resultado", trava: "falta_de_tempo" }), "B29").highlighted, true);
});

test("B29: progresso único nas Etapas 5 e 8", () => {
  const pl = plan(D);
  const copies = placed(pl, "B29");
  assert.deepEqual(
    pl.stages.filter((s) => s.blocks.some((b) => b.blockId === "B29")).map((s) => s.number),
    [5, 8],
  );
  const id = taskIdOf("B29", "comparar");
  assert.ok(copies.every((b) => b.items.find((i) => i.key === "comparar")!.taskId === id));
  const p = ok(applyProgress(pl, EMPTY_PROGRESS, { type: "concluir", taskId: id, at: NOW }));
  const after = plan(D, p);
  assert.ok(placed(after, "B29").every((b) => b.complete));
  assert.equal(after.progress.done, 1, "conta uma vez só");
  // Nunca postou: só na Etapa 8.
  assert.deepEqual(
    placed(plan(A), "B29").map((b) => b.placement),
    ["principal"],
  );
});

test("B29: replanejar (deixa de aparecer na Etapa 5) preserva conclusão e diagnóstico", async () => {
  const store = createMemoryStore();
  const gen = async (a: TriagemAnswers) => {
    const r = await generatePlan(store, submit(a), NOW);
    assert.ok(r.ok);
    return r as Extract<GenerationResult, { ok: true }>;
  };
  const r1 = await gen(SCENARIOS.D_ja_vende);
  const p = ok(applyProgress(r1.plan, r1.record.progress, { type: "concluir", taskId: taskIdOf("B29", "comparar"), at: NOW }));
  const ws = act(workspaceOf(r1.record), { type: "set-diagnosis", situation: "visualiza_nao_clica", at: NOW });
  await store.saveRecord({ ...r1.record, progress: p, workspace: ws });
  const r2 = await gen({ ...SCENARIOS.D_ja_vende, publica: "nunca_postei" });
  assert.deepEqual(
    placed(r2.plan, "B29").map((b) => b.placement),
    ["principal"],
  );
  assert.equal(r2.plan.tasks[taskIdOf("B29", "comparar")].state, "concluida");
  assert.equal(workspaceOf(r2.record).diagnosis.situation, "visualiza_nao_clica");
});

test("B29: atalhos validados (só blocos do plano) e aulas/prints sem nada inventado", () => {
  const ia = plan(B);
  const refs = planBlockRefs(ia, DIAGNOSIS_LINKS.visualiza_nao_clica.blocks);
  assert.ok(refs.every((r) => r.kind === "bloco" && placed(ia, r.blockId).length > 0));
  assert.ok(!refs.some((r) => r.kind === "bloco" && r.blockId === "B21"), "IA não tem B21");
  assert.ok(refs.some((r) => r.kind === "bloco" && r.blockId === "B22"));
  // “Na prática” tem aula oficial de título idêntico; “quais métricas importam” é só parecida (pendente, D183).
  for (const it of block(plan(D), "B29").items.filter((i) => i.kind === "aula")) {
    const expected = it.lesson!.id === "aula-metricas-na-pratica" ? "l-como-ver-suas-metricas-na-pratica" : null;
    assert.equal(it.lesson!.catalogLessonId, expected, it.lesson!.id);
  }
  const need = printInventory().filter((n) => n.blockId === "B29");
  assert.deepEqual(
    need.map((n) => n.itemId),
    ["ref-s-b29-prints"],
  );
  const manifest = JSON.parse(src("../../content/scale-prints.json")) as { prints: { blockId: string }[] };
  assert.equal(manifest.prints.filter((x) => x.blockId === "B29").length, 0, "nenhum print inventado");
});

/* ---------------------------------- B30 ---------------------------------- */

test("B30: 3 passos oficiais; sem vendas ficam aguardando e não concluem", () => {
  const steps = getBlock("B30").items.filter((i) => i.kind === "tarefa");
  assert.deepEqual(
    steps.map((s) => s.text),
    [
      "Uma vez por semana, veja qual vídeo vendeu mais e faça mais dele.",
      "Reposte vídeo bom em outro horário, com outra legenda ou música.",
      "Responda de novo comentários antigos de quem demonstrou interesse.",
    ],
  );
  assert.equal(getBlock("B30").items.find((i) => i.key === "campeao")!.text, "Produto campeão é o que vende todo dia, não o que viralizou uma vez.");
  const pl = plan(A);
  for (const s of steps) {
    const id = taskIdOf("B30", s.key);
    assert.equal(pl.tasks[id].state, "aguardando_resultado");
    assert.equal(applyProgress(pl, EMPTY_PROGRESS, { type: "concluir", taskId: id, at: NOW }).ok, false);
  }
  for (const s of steps) assert.equal(plan(D).tasks[taskIdOf("B30", s.key)].state, "disponivel");
});

test("B30: vender de verdade só muda pela triagem; o progresso e a meta diária ficam", async () => {
  const store = createMemoryStore();
  const gen = async (a: TriagemAnswers) => {
    const r = await generatePlan(store, submit(a), NOW);
    assert.ok(r.ok);
    return r as Extract<GenerationResult, { ok: true }>;
  };
  const r1 = await gen(SCENARIOS.C_aprovada_sem_vendas);
  assert.equal(r1.plan.tasks[taskIdOf("B30", "1")].state, "aguardando_resultado");
  const p = ok(applyProgress(r1.plan, r1.record.progress, { type: "concluir", taskId: taskIdOf("B23", "manha-1"), at: NOW }));
  const ws = act(workspaceOf(r1.record), { type: "set-per-day", perDay: 10, at: NOW });
  await store.saveRecord({ ...r1.record, progress: p, workspace: ws });
  const r2 = await gen({ ...SCENARIOS.C_aprovada_sem_vendas, conta_afiliada: "ja_vendi", comissao: "ate_500" });
  assert.equal(r2.plan.tasks[taskIdOf("B30", "1")].state, "disponivel");
  assert.equal(r2.plan.tasks[taskIdOf("B23", "manha-1")].state, "concluida");
  assert.equal(workspaceOf(r2.record).multiplication.perDay, 10);
  assert.equal(r2.plan.level.label, "Começando");
});

test("B30: anotações são texto da aluna, com limites, e nunca mexem no progresso", () => {
  assert.ok("error" in cleanOptimization({ product: "Produto", video: "", result: "", keep: "", change: "" }));
  assert.ok("error" in cleanOptimization({ product: "", video: "x".repeat(121), result: "", keep: "", change: "" }));
  let ws = act(EMPTY_WORKSPACE, { type: "save-optimization", note: { product: " Sérum (exemplo) ", video: "Gancho da pergunta", result: "", keep: "o gancho", change: "a música" }, at: NOW });
  assert.equal(ws.optimizations[0].id, "otimizacao-1");
  assert.equal(ws.optimizations[0].product, "Sérum (exemplo)");
  ws = act(ws, { type: "remove-optimization", id: "otimizacao-1", at: NOW });
  assert.equal(ws.optimizations.length, 0);
  assert.ok(!("tasks" in ws));
});

test("B30 → B23: a mesma calculadora e a mesma meta (sem tabela copiada)", () => {
  assert.ok(planBlockRefs(plan(D), ["B23"]).length === 1);
  const c = code("../../components/plano-scale/kit/protection-blocks.tsx");
  assert.ok(!/MULTIPLICATION_PLANS|MULTIPLICATION_TABLE/.test(c));
});

/* ---------------------------------- Início ---------------------------------- */

test("Início: próxima ação, progresso e nível são os do motor", () => {
  const pl = plan(A);
  const s = scaleHomeSummary(pl, A, EMPTY_WORKSPACE);
  assert.equal(pl.nextAction.kind, "tarefa");
  if (s.next.kind === "tarefa" && pl.nextAction.kind === "tarefa") {
    assert.equal(s.next.taskId, pl.nextAction.taskId);
    assert.equal(s.next.href, taskHref(pl.nextAction.taskId));
    assert.equal(s.next.stage, pl.nextAction.stage);
  } else assert.fail("próxima ação deveria ser tarefa");
  assert.equal(s.progress.done, pl.progress.done);
  assert.equal(s.progress.total, pl.progress.total);
  assert.equal(s.progress.percent, progressPercent(pl));
  assert.deepEqual(s.level, pl.level);
  assert.equal(s.thirtyDayGoal, "Primeira venda");
});

test("Início: meta diária só do espaço de trabalho; sem escolha = sem meta", () => {
  assert.equal(scaleHomeSummary(plan(A), A, EMPTY_WORKSPACE).goal, null);
  const ws = act(EMPTY_WORKSPACE, { type: "set-per-day", perDay: 10, at: NOW });
  assert.deepEqual(scaleHomeSummary(plan(A), A, ws).goal, { perDay: 10, weekly: 70 });
});

test("Início: rotina da triagem (dia da pergunta 19) e variante 100% IA", () => {
  const img = scaleHomeSummary(plan(A), A, EMPTY_WORKSPACE).routine;
  assert.deepEqual(
    img.map((r) => r.id),
    ["manha", "producao", "noite"],
  );
  assert.match(img[1].text, /sábado/);
  assert.ok(!/gere e organize/.test(img[1].text));
  const ia = scaleHomeSummary(plan(B), B, EMPTY_WORKSPACE).routine;
  assert.match(ia[1].text, /gere e organize os vídeos no dia de produção/);
});

test("Início: depois de concluir, a próxima ação e o progresso mudam juntos", () => {
  const pl = plan(A);
  const first = scaleHomeSummary(pl, A, EMPTY_WORKSPACE);
  assert.equal(first.next.kind, "tarefa");
  const id = first.next.kind === "tarefa" ? first.next.taskId : "";
  const p = ok(applyProgress(pl, EMPTY_PROGRESS, { type: "concluir", taskId: id, at: NOW }));
  const second = scaleHomeSummary(plan(A, p), A, EMPTY_WORKSPACE);
  assert.notEqual(second.next.kind === "tarefa" ? second.next.taskId : "", id);
  assert.equal(second.progress.done, first.progress.done + 1);
});

test("Início: estados adiadas, aguardando e concluído (nunca “terminou” com pendência)", () => {
  const pl = plan(A);
  let p = EMPTY_PROGRESS;
  for (const [id, t] of Object.entries(pl.tasks)) if (t.state === "disponivel") p = ok(applyProgress(plan(A, p), p, { type: "adiar", taskId: id, at: NOW }));
  const s = scaleHomeSummary(plan(A, p), A, EMPTY_WORKSPACE);
  assert.equal(s.next.kind, "retomar_adiadas");
  if (s.next.kind === "retomar_adiadas") assert.ok(s.next.href.startsWith("/meu-plano/scale?tarefa="));
  const waiting = scaleHomeSummary({ ...pl, nextAction: { kind: "aguardando", reason: "Libera com 1.000 seguidores" } }, A, EMPTY_WORKSPACE);
  assert.deepEqual(waiting.next, { kind: "aguardando", reason: "Libera com 1.000 seguidores" });
  // O motor só diz “concluído” quando não há tarefa pendente, adiada, bloqueada ou aguardando.
  assert.notEqual(pl.nextAction.kind, "concluido");
});

test("Início → mapa: abre só tarefa existente e não bloqueada", () => {
  const pl = plan(C);
  const avail = Object.entries(pl.tasks).find(([, t]) => t.state === "disponivel")![0];
  assert.deepEqual(resolvePlanTarget(pl, { tarefa: avail, bloco: null }), { blockId: pl.tasks[avail].blockId, taskId: avail });
  assert.equal(resolvePlanTarget(pl, { tarefa: taskIdOf("B12", "carrinho-6"), bloco: null }), null, "bloqueada");
  assert.equal(resolvePlanTarget(pl, { tarefa: "t-s-b99-x", bloco: null }), null);
  assert.deepEqual(resolvePlanTarget(pl, { tarefa: null, bloco: "B27" }), { blockId: "B27" });
  assert.equal(resolvePlanTarget(pl, { tarefa: null, bloco: "https://exemplo.com" }), null);
  assert.equal(resolvePlanTarget(pl, { tarefa: null, bloco: "B20" }), null);
});

test("Navegação: “Plano” abre o mapa SCALE só com o portão do servidor E um plano na aba", () => {
  const plano = getDestination("plano");
  assert.equal(navHrefFor(plano, { scaleEnabled: true, scalePresent: true }), SCALE_PLAN_HREF);
  assert.equal(navHrefFor(plano, { scaleEnabled: true, scalePresent: false }), "/meu-plano");
  assert.equal(navHrefFor(plano, { scaleEnabled: false, scalePresent: true }), "/meu-plano");
  assert.equal(navHrefFor(getDestination("inicio"), { scaleEnabled: true, scalePresent: true }), "/inicio");
});

test("Produção: Início, menu e plano antigos continuam (o SCALE só liga pelo portão do servidor)", () => {
  assert.equal(triagemActivation({ NODE_ENV: "production", MVF_DEMO_MODE: "true", MVF_TRIAGEM_OFICIAL: "true" }).enabled, false);
  const view = src("../../components/dashboard/dashboard-view.tsx");
  assert.match(view, /if \(scale && scalePresent\) return <ScaleDashboard \/>/);
  // O Início e o menu recebem o modo do layout, que pergunta ao portão do servidor (Etapa 06).
  assert.match(view, /useScaleOffered\(\)/);
  const layout = src("../../app/(app)/layout.tsx");
  assert.match(layout, /scaleShellState\(\)/);
  assert.match(layout, /scalePlan = scale\.enabled/);
  assert.ok(!/triagemActivation|MVF_SCALE_MODE/.test(src("../../app/(app)/inicio/page.tsx")), "Início não decide sozinho");
});

test("sem IA, rede, relógio, localStorage ou XP nos módulos da Etapa 05", () => {
  for (const f of ["./protecao-ajuste.ts", "./home.ts", "../../components/plano-scale/scale-presence.ts", "../../components/plano-scale/kit/goal-blocks.tsx", "../../components/plano-scale/kit/protection-blocks.tsx", "../../components/dashboard/scale-home.tsx"]) {
    assert.ok(!/fetch\(|deepseek|openai|anthropic|gemini|Math\.random|new Date|Date\.now|localStorage|sessionStorage|computeXp|NEXT_PUBLIC_/i.test(code(f)), f);
  }
});
