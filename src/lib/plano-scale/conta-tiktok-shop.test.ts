/**
 * Etapa 03 — conta, perfil, crescimento e TikTok Shop (B00–B12 e B25). Dados FICTÍCIOS.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { SCENARIOS } from "../triagem/scenarios.ts";
import { buildSubmission, type TriagemPlanInput } from "../triagem/contract.ts";
import { EMPTY_ACCOUNT_SETUP, partConfirmed, reduceAccountSetup, stepStatus, type AccountSetupState, type SetupAction } from "../triagem/account-setup.ts";
import type { TriagemAnswers } from "../triagem/questions.ts";
import { AVATAR_HAIR_OPTIONS, BLOCKER_TEXTS, HANDLE_MODELS, getBlock, taskIdOf } from "./catalog.ts";
import { B28_CONFIRM, EDITORIAL_HOLD_REASON, EMPTY_PROGRESS, MILESTONE_TASK, buildScalePlan } from "./engine.ts";
import { applyProgress, concludeMany, seedFromTriagem, startGrowthIfNeeded } from "./progress.ts";
import {
  BIO_CHAR_LIMIT,
  BIO_MODEL_OPTIONS,
  REVIEW_EXAMPLES,
  REVIEW_PARTS,
  REVIEW_TARGET_BLOCK,
  avatarPrompt,
  bioEdited,
  bioLength,
  handleSuggestions,
  reviewTaskIds,
} from "./profile-kit.ts";
import { parseScalePrints, printInventory, scalePrintsFor } from "./prints.ts";
import { createMemoryStore } from "./storage.ts";
import { generatePlan } from "./generation.ts";
import type { ScalePlan, ScaleProgress } from "./types.ts";

const NOW = "2026-12-01T12:00:00.000Z";
const LATER = (days: number) => new Date(Date.parse(NOW) + days * 86_400_000).toISOString();

const inputOf = (a: TriagemAnswers, setup: AccountSetupState = EMPTY_ACCOUNT_SETUP) => {
  const r = buildSubmission(a, setup);
  if (!r.ok) throw new Error("cenário incompleto");
  return r.submission.planInput;
};
const plan = (i: TriagemPlanInput, p: ScaleProgress = EMPTY_PROGRESS, now = NOW) => buildScalePlan(i, p, { now });
const placed = (pl: ScalePlan, id: string) => pl.stages.flatMap((s) => s.blocks.filter((b) => b.blockId === id));
const block = (pl: ScalePlan, id: string) => placed(pl, id)[0];
const ok = (r: ReturnType<typeof applyProgress>) => {
  assert.ok(r.ok, r.ok ? "" : r.reason);
  return (r as { ok: true; progress: ScaleProgress }).progress;
};
const setupWith = (...actions: SetupAction[]) => actions.reduce(reduceAccountSetup, EMPTY_ACCOUNT_SETUP);

const A = inputOf(SCENARIOS.A_zero_fora_do_brasil);
const B = inputOf(SCENARIOS.B_conta_poucos_seguidores_ia);
const C = inputOf(SCENARIOS.C_aprovada_sem_vendas);
const D = inputOf(SCENARIOS.D_ja_vende);
/** Conta nova sem Shop, perfil com a própria imagem (B09 aplicável após o marco). */
const C_SEM_SHOP: TriagemPlanInput = { ...C, contaAfiliada: "nao_criei", seguidores: "de_0_a_999", vitrine: "ainda_nao" };

/* ---------------------------------- B00 / B01 / B25 ---------------------------------- */

test("B00: texto oficial com o nome; só leitura (sem tarefa, sem XP)", () => {
  const b = block(plan(C), "B00");
  assert.equal(b.items[0].text, "Carla Modelo, esse é o seu plano. Ele foi montado para o momento em que você está hoje. Siga a ordem, uma tarefa de cada vez. A sua comparação é com quem você era ontem.");
  assert.ok(b.items.every((i) => !i.taskId));
});

test("B01: só para quem mora fora; aguarda aprovação — só na prévia da equipe, nunca para alunas", () => {
  const preview = (i: TriagemPlanInput) => buildScalePlan(i, EMPTY_PROGRESS, { now: NOW, previewHeld: true });
  assert.ok(block(preview(A), "B01"));
  for (const i of [B, C, D]) assert.equal(placed(preview(i), "B01").length, 0);
  const p = preview(A);
  const b01 = block(p, "B01");
  assert.equal(b01.editorial, "aguarda_aprovacao_operacional");
  for (const it of b01.items.filter((i) => i.taskId)) {
    assert.equal(it.state, "bloqueada");
    assert.equal(it.reason, EDITORIAL_HOLD_REASON);
  }
  assert.equal(applyProgress(p, EMPTY_PROGRESS, { type: "concluir", taskId: taskIdOf("B01", "1"), at: NOW }).ok, false);
  assert.ok(p.nextAction.kind === "tarefa" && p.nextAction.blockId !== "B01");
  assert.ok(!/garant/i.test(JSON.stringify(getBlock("B01").items)));
  // Alunas (padrão): bloco retido não aparece, não conta no progresso e não vira referência.
  const real = plan(A);
  assert.equal(placed(real, "B01").length, 0);
  assert.ok(!Object.keys(real.tasks).some((id) => id.startsWith("t-s-B01-")));
  assert.ok(!JSON.stringify(real).includes('"blockId":"B01"'));
  assert.equal(applyProgress(real, EMPTY_PROGRESS, { type: "concluir", taskId: taskIdOf("B01", "1"), at: NOW }).ok, false);
  assert.ok(real.progress.total < p.progress.total);
});

test("B25: as 6 travas, texto oficial e atalho só para bloco presente no plano", () => {
  for (const trava of Object.keys(BLOCKER_TEXTS) as TriagemPlanInput["trava"][]) {
    const it = block(plan({ ...C, trava }), "B25").items[0];
    assert.equal(it.text, BLOCKER_TEXTS[trava]);
    assert.ok(!it.taskId);
  }
  assert.deepEqual(block(plan({ ...C, trava: "nao_sei_escolher_produto" }), "B25").items[0].related?.map((r) => r.kind === "bloco" && r.blockId), ["B13"]);
  assert.deepEqual(block(plan({ ...C, trava: "falta_de_tempo" }), "B25").items[0].related?.map((r) => r.kind === "bloco" && r.blockId), ["B23"]);
  assert.deepEqual(block(plan({ ...C, trava: "postei_e_nao_vendi" }), "B25").items[0].related?.map((r) => r.kind === "bloco" && r.blockId), ["B29"]);
  // B29 não se aplica a quem nunca postou? Ele está sempre na Etapa 8; o atalho só existe se o bloco estiver ativo.
  assert.equal(block(plan({ ...C, trava: "vergonha" }), "B25").items[0].related, undefined);
});

/* ---------------------------------- B02 / B03 ---------------------------------- */

test("B02: cinco tarefas na ordem oficial, cada uma com título e resultado esperado", () => {
  const b = block(plan(A), "B02");
  const steps = b.items.filter((i) => i.taskId);
  assert.deepEqual(steps.map((s) => s.taskId), ["1", "2", "3", "4", "5"].map((k) => taskIdOf("B02", k)));
  assert.ok(steps.every((s) => s.title && s.expected));
  assert.match(steps[0].text, /e-mail novo/);
  assert.match(steps[4].text, /Diretrizes da Comunidade por 10 minutos/);
});

test("B02 e B03 nunca juntos, em todas as combinações de conta", () => {
  for (const contaCreator of ["sim", "nao", "nao_sei", "sem_conta"] as const)
    for (const seguidores of ["sem_perfil", "de_0_a_999", "mais_de_1_mil"] as const) {
      const p = plan({ ...C, contaCreator, seguidores });
      assert.ok(!(placed(p, "B02").length && placed(p, "B03").length), `${contaCreator}/${seguidores}`);
    }
});

test("B03: quatro verificações da conta + conferência certo × errado do PDF", () => {
  const b = block(plan(C), "B03");
  assert.equal(b.items.filter((i) => i.taskId).length, 4);
  assert.equal(REVIEW_EXAMPLES.foto.errado, "Escura, de longe, em grupo, filtro pesado ou logotipo");
  assert.equal(REVIEW_EXAMPLES.foto_ia.certo, "Parece uma pessoa real");
  assert.match(REVIEW_EXAMPLES.nome.errado, /Loja da Ana/);
  assert.match(REVIEW_EXAMPLES.arroba.errado, /@ana84729/);
  assert.match(REVIEW_EXAMPLES.bio.errado, /celulite/);
  assert.equal(b.items.find((i) => i.kind === "ferramenta_futura"), undefined);
});

test("Está certo conclui SÓ a tarefa correspondente; Ajustar aponta o bloco certo", () => {
  const p = plan(C);
  const afterFoto = ok(concludeMany(p, EMPTY_PROGRESS, reviewTaskIds("foto", false), NOW));
  const p2 = plan(C, afterFoto);
  assert.ok(reviewTaskIds("foto", false).every((id) => p2.tasks[id].state === "concluida"));
  for (const part of ["nome", "arroba", "bio"] as const) assert.ok(reviewTaskIds(part, false).every((id) => p2.tasks[id].state !== "concluida"), part);
  assert.equal(p2.progress.done, 2);
  assert.deepEqual(REVIEW_TARGET_BLOCK, { foto: "B04", nome: "B05", arroba: "B05", bio: "B06" });
  assert.deepEqual([...REVIEW_PARTS], ["foto", "nome", "arroba", "bio"]);
});

test("B05 só termina com nome E @ confirmados separadamente", () => {
  const nome = ok(concludeMany(plan(C), EMPTY_PROGRESS, reviewTaskIds("nome", false), NOW));
  assert.equal(plan(C, nome).history.some((h) => h.blockId === "B05"), false);
  const ambos = ok(concludeMany(plan(C, nome), nome, reviewTaskIds("arroba", false), NOW));
  assert.ok(plan(C, ambos).history.some((h) => h.blockId === "B05"));
});

test("Conferência: tudo ou nada (tarefa fora do plano não conclui as outras)", () => {
  const r = concludeMany(plan(C), EMPTY_PROGRESS, [...reviewTaskIds("bio", false), "t-s-b99-x"], NOW);
  assert.equal(r.ok, false);
});

/* ---------------------------------- B04 ---------------------------------- */

test("B04: foto real e foto de personagem têm tarefas distintas", () => {
  const img = block(plan(C), "B04").items.filter((i) => i.taskId).map((i) => i.taskId);
  const ia = block(plan(B), "B04").items.filter((i) => i.taskId).map((i) => i.taskId);
  assert.deepEqual(img, ["img-1", "img-2"].map((k) => taskIdOf("B04", k)));
  assert.deepEqual(ia, ["ia-1", "ia-2", "ia-3"].map((k) => taskIdOf("B04", k)));
});

test("Prompt da personagem: 5 cabelos do PDF, interpolação determinística, texto oficial preservado", () => {
  assert.deepEqual([...AVATAR_HAIR_OPTIONS], ["castanhos", "loiros", "ruivos", "crespos", "ondulados"]);
  for (const h of AVATAR_HAIR_OPTIONS) {
    const p = avatarPrompt(h);
    assert.ok(p.includes(`cabelos ${h},`));
    assert.ok(!p.includes("[") && !p.includes("{"));
    assert.equal(avatarPrompt(h), p);
  }
  const official = getBlock("B04").items.find((i) => i.key === "ia-2")!.text;
  assert.equal(
    official,
    'No Gemini, envie a foto e cole: "Crie uma foto realista de uma mulher brasileira, natural, cabelos [castanhos/loiros/ruivos/crespos/ondulados], tirando uma foto no espelho, com o celular no rosto. Essa foto vai ser usada de perfil em uma rede social, então ela precisa ser nítida. Anexei um exemplo de foto pra você ter referência."',
  );
});

/* ---------------------------------- B05 ---------------------------------- */

test("B05: os 8 modelos oficiais preenchidos com nome e sobrenome, sem acento", () => {
  assert.equal(HANDLE_MODELS.length, 8);
  const s = handleSuggestions("Ana Sousa Lima");
  assert.deepEqual(
    s.map((x) => x.handle),
    ["ana.dicas", "anasousalima", "dicasdaana", "ana.daily", "dailydaana", "ana.rotina", "rotinadaana", "anadicasdaily"],
  );
  assert.equal(handleSuggestions("Júlia")[0].handle, "julia.dicas");
  const semSobrenome = handleSuggestions("Bia");
  assert.equal(semSobrenome[1].handle, null);
  assert.equal(semSobrenome[1].missing, "sobrenome");
  assert.ok(handleSuggestions("").every((x) => x.handle === null && x.missing === "nome"));
  assert.ok(s.every((x) => !x.handle || /^[a-z0-9._]+$/.test(x.handle)));
});

test("B05: editar o @ normaliza; mudar o @ depois de confirmar volta a pendente", () => {
  let st = setupWith({ type: "field", field: "handle", value: "@@ana.dicas " });
  assert.equal(st.fields.handle, "ana.dicas");
  st = reduceAccountSetup(st, { type: "field", field: "profileName", value: "Ana Sousa" });
  st = reduceAccountSetup(st, { type: "review-handle", review: "esta_certo" });
  assert.equal(partConfirmed(st, "arroba"), true);
  assert.equal(partConfirmed(st, "nome"), false);
  st = reduceAccountSetup(st, { type: "field", field: "handle", value: "ana.rotina" });
  assert.equal(partConfirmed(st, "arroba"), false);
});

test("Escolher, editar ou salvar no kit NUNCA conclui um passo", () => {
  const st = setupWith(
    { type: "field", field: "profileName", value: "Ana Sousa" },
    { type: "field", field: "handle", value: "ana.dicas" },
    { type: "handle-origin", origin: "escolhido" },
    { type: "bio-model", modelId: "bio-3", text: BIO_MODEL_OPTIONS[2].text },
  );
  for (const step of ["foto", "nome_arroba", "bio"] as const) assert.notEqual(stepStatus(st, step), "concluido", step);
  assert.equal(partConfirmed(st, "nome"), false);
  assert.equal(partConfirmed(st, "arroba"), false);
});

/* ---------------------------------- B06 ---------------------------------- */

test("B06: 10 modelos oficiais (alternativas, não tarefas), IDs estáveis, emojis preservados", () => {
  assert.equal(BIO_MODEL_OPTIONS.length, 10);
  assert.deepEqual(BIO_MODEL_OPTIONS.map((m) => m.id), Array.from({ length: 10 }, (_, i) => `bio-${i + 1}`));
  assert.equal(BIO_MODEL_OPTIONS[9].text, "Sua amiga que te indica os melhores produtinhos 💛✨");
  assert.equal(BIO_MODEL_OPTIONS[0].text, "Mostro os produtos que eu testo e indico só os que eu AMO✨ Veja minha vitrine 👇");
  assert.equal(block(plan(C), "B06").items.filter((i) => i.taskId).length, 1);
  assert.equal(BIO_CHAR_LIMIT, null);
});

test("B06: edição detectada (trocar de modelo pede confirmação) e contagem por caractere visível", () => {
  assert.equal(bioEdited(BIO_MODEL_OPTIONS[0].text, "bio-1"), false);
  assert.equal(bioEdited("Meu texto", "bio-1"), true);
  assert.equal(bioEdited("", "bio-1"), false);
  assert.equal(bioLength("oi 💛✨"), 5);
});

/* ------------------------- Escolhas: triagem → plano ------------------------- */

test("Escolhas da triagem chegam ao plano e conclusões válidas viram progresso canônico", async () => {
  const setup = setupWith(
    { type: "field", field: "profileName", value: "Carla Modelo" },
    { type: "field", field: "handle", value: "carla.dicas" },
    { type: "review-name", review: "esta_certo" },
    { type: "bio-model", modelId: "bio-10", text: BIO_MODEL_OPTIONS[9].text },
    { type: "declare", step: "foto", declaration: "ja_fiz" },
    { type: "declare", step: "bio", declaration: "fazer_depois" },
  );
  const sub = buildSubmission(SCENARIOS.C_aprovada_sem_vendas, setup);
  assert.ok(sub.ok);
  if (!sub.ok) return;
  assert.equal(sub.submission.planInput.estruturaConta.campos.handle, "carla.dicas");
  assert.equal(sub.submission.planInput.estruturaConta.campos.bioModelId, "bio-10");
  const r = await generatePlan(createMemoryStore(), sub.submission, NOW);
  assert.ok(r.ok);
  if (!r.ok) return;
  const t = r.plan.tasks;
  assert.equal(t[taskIdOf("B04", "img-1")].state, "concluida");
  assert.equal(t[taskIdOf("B05", "nome-img")].state, "concluida");
  assert.notEqual(t[taskIdOf("B05", "arroba")].state, "concluida");
  assert.notEqual(t[taskIdOf("B06", "1")].state, "concluida");
  assert.equal(r.record.input.estruturaConta.campos.bioText, BIO_MODEL_OPTIONS[9].text);
  // Sem duplicar: semear de novo não cria registros nem eventos.
  assert.equal(seedFromTriagem(r.record.progress, r.record.input, LATER(1)), r.record.progress);
});

test("Adiar na triagem deixa o passo pendente no plano (sem conclusão e sem XP)", () => {
  const setup = setupWith(...(["foto", "nome_arroba", "bio"] as const).map((step): SetupAction => ({ type: "declare", step, declaration: "fazer_depois" })));
  const p = plan(inputOf(SCENARIOS.C_aprovada_sem_vendas, setup), seedFromTriagem(EMPTY_PROGRESS, inputOf(SCENARIOS.C_aprovada_sem_vendas, setup), NOW));
  assert.equal(p.progress.done, 0);
  assert.ok(placed(p, "B04").length && placed(p, "B05").length && placed(p, "B06").length);
});

/* ---------------------------------- B07 / B08 ---------------------------------- */

test("B07 + marco: confirma, libera o Shop, tira o crescimento e preserva o histórico", () => {
  const p = plan(C_SEM_SHOP);
  assert.ok(block(p, "B07") && block(p, "B08"));
  assert.ok(block(p, "B07").items.find((i) => i.key === "1")?.related?.some((r) => r.kind === "bloco" && r.blockId === "B23"));
  assert.ok(block(p, "B07").items.find((i) => i.key === "3")?.related?.some((r) => r.kind === "etapa" && r.stage === 4));
  const prog = ok(applyProgress(p, EMPTY_PROGRESS, { type: "concluir", taskId: MILESTONE_TASK, at: NOW }));
  const after = plan(C_SEM_SHOP, prog);
  assert.equal(after.shop.via, "marco");
  assert.equal(placed(after, "B07").length + placed(after, "B08").length, 0);
  assert.deepEqual(after.history.filter((h) => h.reason === "marco_mil_seguidores").map((h) => h.blockId), ["B07", "B08"]);
  assert.ok(after.inactiveRecords.includes(MILESTONE_TASK));
  assert.ok(!(after.nextAction.kind === "tarefa" && ["B07", "B08"].includes(after.nextAction.blockId)));
  assert.equal(after.shop.affiliateDeclared, "nao_criei");
  for (const k of ["1", "2", "3", "4", "5", "6"]) assert.notEqual(after.tasks[taskIdOf("B09", k)].state, "concluida");
});

test("B08: destaque com 7 dias; adiar ou reabrir não reinicia a data de crescimento", () => {
  let prog = startGrowthIfNeeded(EMPTY_PROGRESS, C_SEM_SHOP, NOW);
  assert.equal(prog.growthStartedAt, NOW);
  prog = ok(applyProgress(plan(C_SEM_SHOP, prog), prog, { type: "adiar", taskId: taskIdOf("B08", "1"), at: LATER(2) }));
  assert.equal(startGrowthIfNeeded(prog, C_SEM_SHOP, LATER(3)).growthStartedAt, NOW);
  assert.equal(block(plan(C_SEM_SHOP, prog, LATER(6)), "B08").highlighted, false);
  assert.equal(block(plan(C_SEM_SHOP, prog, LATER(7)), "B08").highlighted, true);
});

test("Shop bloqueado: Etapa 3 trancada, mas produto/conteúdo/rotina abertos", () => {
  const p = plan(C_SEM_SHOP);
  assert.equal(p.stages.find((s) => s.number === 3)?.locked, true);
  for (const n of [4, 5, 6]) assert.equal(p.stages.find((s) => s.number === n)?.locked, false, `etapa ${n}`);
  assert.ok(Object.entries(p.tasks).some(([id, t]) => id.startsWith("t-s-b13-") && t.state === "disponivel"));
});

/* ---------------------------------- B09 / B10 ---------------------------------- */

test("B09: nove passos; análise é uma espera real; 8 e 9 só depois da aprovação", () => {
  const shop: ScaleProgress = { ...EMPTY_PROGRESS, milestones: { milSeguidores: NOW } };
  const p = plan(C_SEM_SHOP, shop);
  const steps = block(p, "B09").items.filter((i) => i.taskId);
  assert.equal(steps.length, 9);
  assert.ok(steps.every((s) => s.printPending && s.title && s.expected));
  assert.equal(steps[6].approvalStep, true);
  assert.equal(p.tasks[taskIdOf("B09", "8")].state, "aguardando_resultado");
  assert.equal(applyProgress(p, shop, { type: "concluir", taskId: taskIdOf("B09", "8"), at: NOW }).ok, false);
  // “Ainda em análise” = adiar: a próxima ação segue para outras tarefas.
  const waiting = ok(applyProgress(p, shop, { type: "adiar", taskId: taskIdOf("B09", "7"), at: NOW }));
  assert.equal(plan(C_SEM_SHOP, waiting).tasks[taskIdOf("B09", "7")].state, "adiada");
  const approved = ok(applyProgress(p, shop, { type: "concluir", taskId: taskIdOf("B09", "7"), at: NOW }));
  const after = plan(C_SEM_SHOP, approved);
  assert.equal(after.tasks[taskIdOf("B09", "8")].state, "disponivel");
  // A resposta da pergunta 7 não muda por concluir passos.
  assert.equal(after.shop.affiliateDeclared, "nao_criei");
  // Aula do cadastro no Shop: ligada à aula oficial de título idêntico (D183).
  assert.ok(block(p, "B09").items.some((i) => i.kind === "aula" && i.lesson?.catalogLessonId === "l-como-se-cadastrar-no-tiktok-shop"));
});

test("B10: três passos e acesso ao suporte no terceiro", () => {
  const p = plan({ ...C, contaAfiliada: "nao_aprovada" });
  const steps = block(p, "B10").items.filter((i) => i.taskId);
  assert.equal(steps.length, 3);
  assert.equal(steps[2].support, true);
  assert.ok(!steps[0].support && !steps[1].support);
});

/* ---------------------------------- B11 / B12 ---------------------------------- */

test("B11: seis passos, atalho orientativo ao B13 e informação pendente sem vitrine respondida", () => {
  const p = plan(C_SEM_SHOP, { ...EMPTY_PROGRESS, milestones: { milSeguidores: NOW } });
  const b = block(p, "B11");
  assert.equal(b.items.filter((i) => i.taskId).length, 6);
  assert.ok(b.items.find((i) => i.key === "3")?.related?.some((r) => r.kind === "bloco" && r.blockId === "B13"));
  assert.equal(b.pendingInfo, null);
  assert.ok(block(plan({ ...C_SEM_SHOP, vitrine: null }), "B11").pendingInfo);
  assert.equal(getBlock("B13").recommendedAfter, undefined, "B13 não depende do B11 (sem ciclo)");
});

test("B12: dois grupos (6 + 3) e o carrinho respeita o B28", () => {
  const p = plan(C);
  const b = block(p, "B12");
  const groups = new Map<string, number>();
  for (const it of b.items.filter((i) => i.taskId)) groups.set(it.group!, (groups.get(it.group!) ?? 0) + 1);
  assert.deepEqual([...groups.values()], [6, 3]);
  assert.equal(p.tasks[taskIdOf("B12", "carrinho-6")].state, "bloqueada");
  assert.equal(p.tasks[taskIdOf("B12", "dinheiro-1")].state, "disponivel");
  const conf = ok(applyProgress(p, EMPTY_PROGRESS, { type: "concluir", taskId: B28_CONFIRM, at: NOW }));
  assert.equal(plan(C, conf).tasks[taskIdOf("B12", "carrinho-6")].state, "disponivel");
  assert.equal(b.items.filter((i) => i.kind === "aula").length, 2);
});

/* ------------------------------- Prints e aulas ------------------------------- */

test("Prints: manifesto válido, nada aprovado ainda, nenhuma imagem inventada", () => {
  const raw = JSON.parse(readFileSync(fileURLToPath(new URL("../../content/scale-prints.json", import.meta.url)), "utf8"));
  const r = parseScalePrints(raw);
  assert.ok(r.ok);
  if (!r.ok) return;
  for (const pr of r.prints) assert.ok(existsSync(fileURLToPath(new URL(`../../../public${pr.src}`, import.meta.url))), pr.src);
  for (const id of ["1", "7", "9"].map((k) => taskIdOf("B09", k))) assert.deepEqual(scalePrintsFor(id), []);
});

test("Prints: inventário cobre um print por passo do B09, B11 e B12, mais os exemplos de foto", () => {
  const inv = printInventory();
  const req = (b: string) => inv.filter((n) => n.blockId === b && n.required === "pdf").length;
  assert.equal(req("B09"), 9);
  assert.equal(req("B11"), 6);
  assert.equal(req("B12"), 9);
  assert.equal(req("B04"), 4);
  assert.ok(inv.every((n) => n.file === `public/jornada/scale/${n.blockId}/${n.itemId}.webp`));
  assert.equal(new Set(inv.map((n) => n.itemId)).size, inv.length);
  // O inventário do documento lista cada arquivo esperado.
  const doc = readFileSync(fileURLToPath(new URL("../../../docs/SCALE_CONTA_E_TIKTOK_SHOP.md", import.meta.url)), "utf8");
  for (const n of inv) assert.ok(doc.includes(n.file), `doc sem ${n.file}`);
});

test("Prints: manifesto recusa nome por posição, URL externa e item inexistente", () => {
  const base = { blockId: "B09", order: 1, alt: "Tela do perfil no TikTok", caption: "", screen: "TikTok · Perfil", capturedAt: "2026-12-01", uiVersion: null, approval: "pendente" };
  assert.equal(parseScalePrints({ version: 1, prints: [{ ...base, itemId: "t-s-b09-2", src: "/jornada/scale/B09/passo-2.webp" }] }).ok, false);
  assert.equal(parseScalePrints({ version: 1, prints: [{ ...base, itemId: "t-s-b09-2", src: "https://exemplo.com/x.webp" }] }).ok, false);
  assert.equal(parseScalePrints({ version: 1, prints: [{ ...base, itemId: "t-s-b09-99", src: "/jornada/scale/B09/t-s-b09-99.webp" }] }).ok, false);
  assert.ok(parseScalePrints({ version: 1, prints: [{ ...base, itemId: "t-s-b09-2", src: "/jornada/scale/B09/t-s-b09-2.webp" }] }).ok);
});

test("Aulas do Módulo 9 citadas e ligadas só às aulas oficiais de título idêntico (sem link inventado)", () => {
  const lessons = ["B09", "B11", "B12"].flatMap((id) => getBlock(id as "B09").items.filter((i) => i.kind === "aula"));
  assert.equal(lessons.length, 4);
  const p = plan(C);
  for (const b of ["B12"]) for (const it of block(p, b).items.filter((i) => i.kind === "aula")) assert.match(it.lesson?.catalogLessonId ?? "", /^l-como-/);
});

/* --------------------------------- Replanejar --------------------------------- */

test("Replanejar: pessoal → 100% IA → pessoal preserva o que vale e não mistura variantes", () => {
  const prog = ok(concludeMany(plan(C), EMPTY_PROGRESS, [...reviewTaskIds("foto", false), ...reviewTaskIds("nome", false)], NOW));
  const ia: TriagemPlanInput = { ...C, perfil: { modo: "ia_100", aparicao: null } };
  const pIa = plan(ia, prog);
  assert.ok(reviewTaskIds("foto", true).every((id) => pIa.tasks[id].state !== "concluida"));
  assert.notEqual(pIa.tasks[taskIdOf("B05", "nome-ia")].state, "concluida");
  assert.ok(pIa.inactiveRecords.includes(taskIdOf("B04", "img-1")));
  const back = plan(C, prog);
  assert.ok(reviewTaskIds("foto", false).every((id) => back.tasks[id].state === "concluida"));
  assert.equal(back.tasks[taskIdOf("B05", "nome-img")].state, "concluida");
});

test("Replanejar: passou a ter conta (B02 → B03) e confirmou vitrine — registros guardados", () => {
  const prog = ok(applyProgress(plan(A), EMPTY_PROGRESS, { type: "concluir", taskId: taskIdOf("B02", "1"), at: NOW }));
  const comConta: TriagemPlanInput = { ...A, contaCreator: "sim", seguidores: "de_0_a_999", vitrine: "sim" };
  const p = plan(comConta, prog);
  assert.equal(placed(p, "B02").length, 0);
  assert.ok(placed(p, "B03").length);
  assert.equal(placed(p, "B11").length, 0);
  assert.ok(p.inactiveRecords.includes(taskIdOf("B02", "1")));
  assert.equal(plan(A, prog).tasks[taskIdOf("B02", "1")].state, "concluida");
});

test("Adiar não conclui, não some da jornada e não muda o total", () => {
  const p = plan(C);
  const id = taskIdOf("B03", "1");
  const prog = ok(applyProgress(p, EMPTY_PROGRESS, { type: "adiar", taskId: id, at: NOW }));
  const after = plan(C, prog);
  assert.equal(after.progress.done, 0);
  assert.equal(after.progress.total, p.progress.total);
  assert.equal(after.tasks[id].state, "adiada");
});

test("Sem IA nem rede nos módulos e componentes da Etapa 03", () => {
  const files = [
    "./profile-kit.ts",
    "./prints.ts",
    "../../components/plano-scale/kit/profile-editors.tsx",
    "../../components/plano-scale/kit/blocks.tsx",
    "../../components/plano-scale/kit/guided-steps.tsx",
  ];
  for (const f of files) {
    const src = readFileSync(fileURLToPath(new URL(f, import.meta.url)), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
    assert.ok(!/fetch\(|deepseek|generativelanguage|openai|localStorage|sessionStorage|NEXT_PUBLIC_/i.test(src), f);
  }
});
