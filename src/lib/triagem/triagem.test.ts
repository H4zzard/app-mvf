/**
 * Etapa 01 — primeiro acesso e triagem oficial MVF SCALE (PDF de 19 páginas).
 * Dados de teste fictícios.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { BLOCKS, CONDITIONAL_FIELDS, QUESTIONS, TRIAGEM_VERSION, getField, type MultiField, type TriagemAnswers } from "./questions.ts";
import { normalizeWhatsapp, progress, questionScreens, sanitizeTriagemDraft, setAnswer, toggleMulti, validateField, validateName } from "./rules.ts";
import { TEAM_ONLY_QUESTIONS, buildSubmission, consolidate } from "./contract.ts";
import { EMPTY_ACCOUNT_SETUP, reduceAccountSetup, stepStatus } from "./account-setup.ts";
import { blockReason, buildFlow, videoBlockReason, initialFirstAccessState, reduceFirstAccess, type FirstAccessState } from "./flow.ts";
import { LEGACY_POLICY, firstAccessDecision, legacyDraft } from "./legacy.ts";
import { triagemActivation } from "./activation.ts";
import { SCENARIOS } from "./scenarios.ts";
import { FIRST_ACCESS_VIDEOS, checkFirstAccessVideos } from "../../config/primeiro-acesso.ts";
import { isAppNavHidden, destinationForPath } from "../navigation/destinations.ts";

const read = (p: string) => readFileSync(p, "utf8");
const ids = (a: TriagemAnswers) => questionScreens(a).map((s) => s.question.id);

/* ---------------- Formulário ---------------- */

test("21 perguntas principais, IDs únicos e estáveis, numeração canônica 1–21", () => {
  assert.equal(QUESTIONS.length, 21);
  assert.deepEqual(
    QUESTIONS.map((q) => q.ref),
    Array.from({ length: 21 }, (_, i) => i + 1),
  );
  const all = [...QUESTIONS.map((q) => q.id), ...CONDITIONAL_FIELDS.map((c) => c.id)];
  assert.equal(new Set(all).size, all.length, "IDs repetidos");
  for (const id of all) assert.match(id, /^[a-z0-9_]+$/);
  for (const q of QUESTIONS) {
    if (q.kind === "single" || q.kind === "multi") {
      const v = q.options.map((o) => o.value);
      assert.equal(new Set(v).size, v.length, `${q.id}: opção repetida`);
    }
  }
  assert.match(TRIAGEM_VERSION, /^mvf-scale-triagem-\d+$/);
});

test("Bloco 5 usa 18–21 (o PDF p. 3 reinicia em 15; a tabela p. 4–5 é a canônica)", () => {
  const b5 = QUESTIONS.filter((q) => q.block === "rotina_meta");
  assert.deepEqual(
    b5.map((q) => [q.ref, q.id]),
    [
      [18, "horas_semana"],
      [19, "dia_producao"],
      [20, "trava"],
      [21, "meta_30_dias"],
    ],
  );
});

test("cinco blocos, na ordem, com as perguntas certas", () => {
  assert.deepEqual(
    BLOCKS.map((b) => b.title),
    ["Sobre você", "Seu momento", "Seu perfil", "Produtos", "Sua rotina e meta"],
  );
  const refsOf = (b: string) => QUESTIONS.filter((q) => q.block === b).map((q) => q.ref);
  assert.deepEqual(refsOf("sobre_voce"), [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(refsOf("seu_momento"), [7, 8, 9, 10]);
  assert.deepEqual(refsOf("seu_perfil"), [11, 12]);
  assert.deepEqual(refsOf("produtos"), [13, 14, 15, 16, 17]);
  assert.deepEqual(refsOf("rotina_meta"), [18, 19, 20, 21]);
});

test("opções do PDF preservadas (renda, comissão, seguidores 0–999, categorias sem extras)", () => {
  const labels = (id: Parameters<typeof getField>[0]) => {
    const f = getField(id);
    return f.kind === "single" || f.kind === "multi" ? f.options.map((o) => o.label) : [];
  };
  assert.equal(labels("renda").length, 6);
  assert.ok(labels("renda").includes("De R$ 3.500,00 a R$ 5.000,00"), "rótulo exato do PDF (sobreposição em validação)");
  assert.equal(labels("comissao").length, 5);
  assert.ok(labels("seguidores").includes("0–999") && !labels("seguidores").some((l) => l.includes("900")));
  assert.deepEqual(labels("categorias"), ["Beleza", "Casa", "Moda", "Saúde", "Cosmético", "Maquiagem", "Skincare", "Bebê", "Pet", "Outras"]);
  assert.deepEqual(labels("trava").length, 6);
  assert.deepEqual(labels("meta_30_dias").length, 4);
  assert.equal(labels("dia_producao").length, 7);
  assert.equal(getField("dia_producao").kind, "single", "um dia de produção (interpretação registrada)");
});

/* ---------------- Validação ---------------- */

test("nome: obrigatório, só letras, até 40", () => {
  assert.equal(validateName("Ana"), null);
  assert.equal(validateName("  Maria   Clara  "), null);
  assert.equal(validateName("Ana-Júlia d'Ávila"), null);
  assert.ok(validateName(""));
  assert.ok(validateName("   "));
  assert.ok(validateName("Ana123"));
  assert.ok(validateName("@ana"));
  assert.ok(validateName("A".repeat(41)));
});

test("WhatsApp: brasileiro com/sem +55 e internacional", () => {
  assert.deepEqual(normalizeWhatsapp("(11) 91234-5678"), { ok: true, e164: "+5511912345678" });
  assert.deepEqual(normalizeWhatsapp("+55 21 3456-7890"), { ok: true, e164: "+552134567890" });
  assert.deepEqual(normalizeWhatsapp("+351 912 345 678"), { ok: true, e164: "+351912345678" });
  assert.deepEqual(normalizeWhatsapp("+1 (415) 555-0100"), { ok: true, e164: "+14155550100" });
  assert.deepEqual(normalizeWhatsapp("00351912345678"), { ok: true, e164: "+351912345678" });
  for (const bad of ["", "123", "(11) 81234-5678", "(01) 91234-5678", "+0 12345678", "+12345678901234567", "11 9abc-5678"]) {
    assert.equal(normalizeWhatsapp(bad).ok, false, bad);
  }
});

test("profissão: múltipla escolha (CLT e autônoma juntas)", () => {
  const a: TriagemAnswers = { ocupacao: ["clt", "autonoma"] };
  assert.equal(validateField("ocupacao", a), null);
  assert.ok(validateField("ocupacao", { ocupacao: [] }));
});

test("formatos de aparição: múltipla escolha, só para ‘Com a minha imagem’", () => {
  const img: TriagemAnswers = { perfil_modo: "minha_imagem", aparicao: ["rosto", "broll_pov"] };
  assert.equal(validateField("aparicao", img), null);
  assert.ok(validateField("aparicao", { perfil_modo: "minha_imagem" }), "exige ao menos um formato");
  assert.deepEqual(questionScreens(img).find((s) => s.question.id === "perfil_modo")?.followUps, ["aparicao"]);
  assert.deepEqual(questionScreens({ perfil_modo: "ia_100" }).find((s) => s.question.id === "perfil_modo")?.followUps, []);
});

test("categorias: no máximo 3", () => {
  const f = getField("categorias") as MultiField;
  let sel: string[] = [];
  for (const c of ["beleza", "casa", "moda", "pet"]) sel = toggleMulti(f, sel, c);
  assert.deepEqual(sel, ["beleza", "casa", "moda"]);
  assert.ok(validateField("categorias", { categorias: ["beleza", "casa", "moda", "pet"] }));
  assert.deepEqual(toggleMulti(f, sel, "casa"), ["beleza", "moda"]);
  assert.deepEqual(toggleMulti(f, [], "inventada"), []);
});

/* ---------------- Condições ---------------- */

test("perfil 100% IA pula 15, 16 e 17 (13 e 14 seguem as próprias condições)", () => {
  const a: TriagemAnswers = { perfil_modo: "ia_100", conta_creator: "sim", seguidores: "de_0_a_999" };
  const s = ids(a);
  for (const q of ["produtos_em_casa", "comprar_amostra", "categorias"] as const) assert.ok(!s.includes(q), q);
  assert.ok(s.includes("vitrine") && s.includes("criterios"));
});

test("pergunta 13 pulada sem conta (12 = sem conta ou 8 = sem perfil), nunca por não ser afiliada", () => {
  assert.ok(!ids({ conta_creator: "sem_conta" }).includes("vitrine"));
  assert.ok(!ids({ seguidores: "sem_perfil" }).includes("vitrine"));
  assert.ok(ids({ conta_afiliada: "nao_criei", conta_creator: "sim", seguidores: "de_0_a_999" }).includes("vitrine"));
  const c = consolidate({ conta_creator: "sem_conta" });
  assert.ok(c.notApplicable.some((n) => n.field === "vitrine"));
  assert.equal(c.informed.vitrine, undefined, "pulada não vira “Não”");
});

test("campo “Quais?” só aparece com 15 = Sim e é obrigatório então", () => {
  const sim: TriagemAnswers = { perfil_modo: "minha_imagem", produtos_em_casa: "sim" };
  assert.deepEqual(questionScreens(sim).find((s) => s.question.id === "produtos_em_casa")?.followUps, ["produtos_em_casa_quais"]);
  assert.ok(validateField("produtos_em_casa_quais", sim));
  assert.equal(validateField("produtos_em_casa_quais", { ...sim, produtos_em_casa_quais: "Escova" }), null);
  assert.deepEqual(questionScreens({ perfil_modo: "minha_imagem", produtos_em_casa: "nao" }).find((s) => s.question.id === "produtos_em_casa")?.followUps, []);
});

test("progresso conta só perguntas aplicáveis", () => {
  assert.equal(progress({}).total, 21);
  assert.equal(progress({ perfil_modo: "ia_100" }).total, 18);
  assert.equal(progress({ perfil_modo: "ia_100", conta_creator: "sem_conta" }).total, 17);
  assert.equal(progress(SCENARIOS.B_conta_poucos_seguidores_ia).answered, 18);
});

/* ---------------- Fluxo ---------------- */

test("ordem: boas-vindas → Tribo → “Agora vamos montar” → Blocos 1–3 → conta → Blocos 4–5 → revisão", () => {
  const flow = buildFlow({});
  assert.deepEqual(flow.slice(0, 3), ["video_boas_vindas", "video_tribo", "intro_plano"]);
  assert.equal(flow[3], "pergunta:nome");
  const setup = flow.indexOf("estrutura_conta");
  assert.equal(flow[setup - 1], "pergunta:conta_creator");
  assert.equal(flow[setup + 1], "pergunta:vitrine");
  assert.equal(flow.at(-1), "revisao");
  assert.equal(flow.at(-2), "pergunta:meta_30_dias");
  assert.deepEqual(
    FIRST_ACCESS_VIDEOS.map((v) => v.id),
    ["boas_vindas", "tribo"],
  );
  assert.ok(!flow.some((s) => /comunidade|apresenta/.test(s)), "sem apresentação obrigatória na comunidade");
});

/** Percorre o fluxo como a aluna: simula vídeos (dev), aceita aviso, responde e avança. */
function walk(answers: TriagemAnswers): FirstAccessState {
  let s = initialFirstAccessState();
  s = reduceFirstAccess(s, { type: "video", video: "boas_vindas", status: "simulado" });
  s = reduceFirstAccess(s, { type: "next" });
  s = reduceFirstAccess(s, { type: "video", video: "tribo", status: "simulado" });
  s = reduceFirstAccess(s, { type: "next" });
  s = reduceFirstAccess(s, { type: "consent", accepted: true, at: "2026-12-08T12:00:00.000Z" });
  for (const [k, v] of Object.entries(answers)) s = reduceFirstAccess(s, { type: "answer", field: k as never, value: v });
  for (let i = 0; i < 40 && s.cursor !== "revisao"; i++) s = reduceFirstAccess(s, { type: "next" });
  return s;
}

test("vídeo sem mídia não bloqueia nem vira assistido (D166); aviso de dados exigido antes do Bloco 1", () => {
  let s = initialFirstAccessState();
  assert.equal(blockReason(s), null);
  s = reduceFirstAccess(s, { type: "next" });
  assert.equal(s.cursor, "video_tribo");
  assert.equal(s.videos.boas_vindas, "pendente", "nunca marcado como assistido");
  s = reduceFirstAccess(s, { type: "next" });
  assert.equal(s.cursor, "intro_plano");
  assert.deepEqual(s.videos, { boas_vindas: "pendente", tribo: "pendente" });
  assert.equal(reduceFirstAccess(s, { type: "next" }).cursor, "intro_plano", "sem aceite não avança");
  s = reduceFirstAccess(s, { type: "consent", accepted: true, at: "2026-12-08T12:00:00.000Z" });
  assert.equal(reduceFirstAccess(s, { type: "next" }).cursor, "pergunta:nome");
  // As telas de vídeo continuam no fluxo (prontas para quando a mídia for cadastrada).
  assert.deepEqual(buildFlow({}).slice(0, 2), ["video_boas_vindas", "video_tribo"]);
});

test("vídeo cadastrado: vale a regra configurada (livre / até o fim)", () => {
  const src = { provider: "privado", bucket: "b", key: "k.mp4" };
  assert.equal(videoBlockReason({ source: src, completion: "livre" }, "pendente"), null);
  assert.equal(videoBlockReason({ source: src, completion: "ate_o_fim" }, "pendente"), "Assista até o final para continuar.");
  assert.equal(videoBlockReason({ source: src, completion: "ate_o_fim" }, "assistido"), null);
  assert.equal(videoBlockReason({ source: null, completion: "ate_o_fim" }, "pendente"), null, "sem mídia nunca exige reprodução");
});

test("não avança com resposta inválida; voltar preserva as respostas", () => {
  let s = walk({});
  assert.equal(s.cursor, "pergunta:nome");
  s = reduceFirstAccess(s, { type: "answer", field: "nome", value: "Ana Teste" });
  s = reduceFirstAccess(s, { type: "next" });
  assert.equal(s.cursor, "pergunta:mora_brasil");
  s = reduceFirstAccess(s, { type: "back" });
  assert.equal(s.cursor, "pergunta:nome");
  assert.equal(s.answers.nome, "Ana Teste");
});

for (const [name, answers] of Object.entries(SCENARIOS)) {
  test(`cenário ${name}: chega à revisão e entrega ao contrato`, () => {
    let s = walk(answers);
    assert.equal(s.cursor, "revisao", name);
    s = reduceFirstAccess(s, { type: "submit", at: "2026-12-08T12:00:00.000Z" });
    assert.equal(s.status, "triagem_concluida_dev");
    assert.ok(s.submission);
  });
}

test("cenário A: fora do Brasil, sem perfil — 13 não se aplica, WhatsApp internacional", () => {
  const r = buildSubmission(SCENARIOS.A_zero_fora_do_brasil, EMPTY_ACCOUNT_SETUP);
  assert.ok(r.ok);
  if (!r.ok) return;
  assert.equal(r.submission.planInput.moraNoBrasil, "nao");
  assert.equal(r.submission.planInput.vitrine, null);
  assert.equal(r.submission.teamData.whatsappE164, "+351912345678");
});

test("cenário B: 100% IA — 15–17 ficam null no motor, sem aparição", () => {
  const r = buildSubmission(SCENARIOS.B_conta_poucos_seguidores_ia, EMPTY_ACCOUNT_SETUP);
  assert.ok(r.ok);
  if (!r.ok) return;
  const p = r.submission.planInput;
  assert.deepEqual(p.perfil, { modo: "ia_100", aparicao: null });
  assert.equal(p.produtosEmCasa, null);
  assert.equal(p.comprarOuAmostra, null);
  assert.equal(p.categorias, null);
  assert.equal(p.vitrine, "ainda_nao");
});

test("cenários C e D: dados do motor corretos", () => {
  const c = buildSubmission(SCENARIOS.C_aprovada_sem_vendas, EMPTY_ACCOUNT_SETUP);
  assert.ok(c.ok && c.submission.planInput.contaAfiliada === "aprovada_sem_vendas" && c.submission.planInput.seguidores === "mais_de_1_mil");
  assert.ok(c.ok && c.submission.planInput.produtosEmCasa?.tem === "sim");
  const d = buildSubmission(SCENARIOS.D_ja_vende, EMPTY_ACCOUNT_SETUP);
  assert.ok(d.ok && d.submission.planInput.comissao === "de_3_a_10_mil" && d.submission.planInput.criterios === "sim_e_uso");
});

test("cenário E: 100% IA → Com a minha imagem recupera 15–17 como rascunho, nunca usados enquanto inaplicáveis", () => {
  let s = walk({ ...SCENARIOS.C_aprovada_sem_vendas, perfil_modo: "ia_100" });
  // Respostas antigas de 15–17 continuam guardadas, mas fora do plano.
  let sub = reduceFirstAccess(s, { type: "submit", at: "2026-12-08T12:00:00.000Z" }).submission!;
  assert.equal(sub.planInput.categorias, null);
  assert.ok(sub.consolidation.retainedDraft.includes("categorias"));
  assert.ok(sub.consolidation.retainedDraft.includes("aparicao"));
  // Muda para Com a minha imagem: 15–17 voltam preenchidas, aparição volta.
  s = reduceFirstAccess(s, { type: "edit", question: "perfil_modo" });
  assert.equal(s.cursor, "pergunta:perfil_modo");
  s = reduceFirstAccess(s, { type: "answer", field: "perfil_modo", value: "minha_imagem" });
  assert.ok(ids(s.answers).includes("categorias"));
  s = reduceFirstAccess(s, { type: "next" });
  assert.equal(s.cursor, "revisao", "nada novo pendente: volta à revisão");
  sub = reduceFirstAccess(s, { type: "submit", at: "2026-12-08T12:00:00.000Z" }).submission!;
  assert.deepEqual(sub.planInput.categorias, ["casa", "beleza", "skincare"]);
  assert.equal(sub.planInput.perfil.modo, "minha_imagem");
});

test("alterar resposta depois de concluir invalida a entrega anterior", () => {
  let s = walk(SCENARIOS.D_ja_vende);
  s = reduceFirstAccess(s, { type: "submit", at: "2026-12-08T12:00:00.000Z" });
  assert.equal(s.status, "triagem_concluida_dev");
  s = reduceFirstAccess(s, { type: "reopen" });
  s = reduceFirstAccess(s, { type: "edit", question: "trava" });
  s = reduceFirstAccess(s, { type: "answer", field: "trava", value: "vergonha" });
  assert.equal(s.submission, null);
  assert.equal(s.status, "em_andamento");
});

test("edição que cria pergunta nova pendente passa por ela antes da revisão", () => {
  let s = walk({ ...SCENARIOS.B_conta_poucos_seguidores_ia });
  s = reduceFirstAccess(s, { type: "edit", question: "perfil_modo" });
  s = reduceFirstAccess(s, { type: "answer", field: "perfil_modo", value: "minha_imagem" });
  assert.equal(reduceFirstAccess(s, { type: "next" }).cursor, "pergunta:perfil_modo", "aparição obrigatória");
  s = reduceFirstAccess(s, { type: "answer", field: "aparicao", value: ["rosto"] });
  s = reduceFirstAccess(s, { type: "next" });
  assert.equal(s.cursor, "pergunta:produtos_em_casa");
});

/* ---------------- Contrato e separação de dados ---------------- */

test("perguntas 3 a 6 só para a equipe; inaplicáveis nunca chegam ao motor", () => {
  assert.deepEqual(TEAM_ONLY_QUESTIONS, ["whatsapp", "ocupacao", "renda", "objetivo"]);
  const r = buildSubmission(SCENARIOS.D_ja_vende, EMPTY_ACCOUNT_SETUP);
  assert.ok(r.ok);
  if (!r.ok) return;
  const plan = JSON.stringify(r.submission.planInput);
  assert.ok(!/whatsapp|renda|ocupacao|objetivo|91234|acima_5000|exclusiva_internet/i.test(plan), "dado da equipe vazou para o plano");
  assert.equal(r.submission.teamData.renda, "acima_5000");
});

test("pendências impedem a entrega (nada inventado)", () => {
  const r = buildSubmission({ nome: "Ana" }, EMPTY_ACCOUNT_SETUP);
  assert.equal(r.ok, false);
  if (!r.ok) assert.ok(r.pending.length >= 15);
});

/* ---------------- Estruturação da conta ---------------- */

test("estruturação: passar pela tela não conclui; Nome e @ exigem os dois dados válidos", () => {
  let s = EMPTY_ACCOUNT_SETUP;
  assert.equal(stepStatus(s, "foto"), "pendente");
  s = reduceAccountSetup(s, { type: "declare", step: "nome_arroba", declaration: "ja_fiz" });
  assert.equal(stepStatus(s, "nome_arroba"), "pendente", "sem nome e @ não marca");
  s = reduceAccountSetup(s, { type: "field", field: "profileName", value: "Ana Teste" });
  s = reduceAccountSetup(s, { type: "review-name", review: "esta_certo" });
  assert.equal(stepStatus(s, "nome_arroba"), "pendente", "só o nome certo não basta");
  s = reduceAccountSetup(s, { type: "field", field: "handle", value: "@dicasdaana" });
  assert.equal(s.fields.handle, "dicasdaana");
  s = reduceAccountSetup(s, { type: "review-handle", review: "esta_certo" });
  assert.equal(stepStatus(s, "nome_arroba"), "concluido");
  s = reduceAccountSetup(s, { type: "field", field: "handle", value: "outra.coisa" });
  assert.equal(stepStatus(s, "nome_arroba"), "pendente", "mudou o @: precisa conferir de novo");
  s = reduceAccountSetup(s, { type: "declare", step: "bio", declaration: "fazer_depois" });
  assert.equal(stepStatus(s, "bio"), "fazer_depois");
  s = reduceAccountSetup(s, { type: "review", step: "foto", review: "ajustar" });
  assert.equal(stepStatus(s, "foto"), "ajustar");
});

test("estruturação pendente não bloqueia a triagem", () => {
  const s = walk(SCENARIOS.A_zero_fora_do_brasil);
  assert.equal(s.cursor, "revisao");
  const done = reduceFirstAccess(s, { type: "submit", at: "2026-12-08T12:00:00.000Z" });
  assert.equal(done.submission?.planInput.estruturaConta.foto, "pendente");
});

/* ---------------- Rascunho ---------------- */

test("rascunho: desconhecidos e inválidos descartados; inaplicável guardado", () => {
  const d = sanitizeTriagemDraft({
    nome: "Ana",
    renda: "inventada",
    categorias: ["beleza", "beleza"],
    hacker: "x",
    perfil_modo: "ia_100",
    comprar_amostra: "comprar",
  });
  assert.deepEqual(d, { nome: "Ana", perfil_modo: "ia_100", comprar_amostra: "comprar" });
  assert.deepEqual(sanitizeTriagemDraft(null), {});
  assert.deepEqual(sanitizeTriagemDraft([1, 2]), {});
  assert.deepEqual(setAnswer({ nome: "A" }, "nome", ""), {});
});

test("nome da conta só como sugestão editável", () => {
  const s = initialFirstAccessState({ nome: "Ana da Conta" });
  assert.equal(s.answers.nome, "Ana da Conta");
  const t = reduceFirstAccess(s, { type: "answer", field: "nome", value: "Aninha" });
  assert.equal(t.answers.nome, "Aninha");
});

/* ---------------- Compatibilidade, ativação e segurança ---------------- */

test("alunas antigas: nunca forçadas, plano antigo não conta como triagem nova", () => {
  assert.equal(LEGACY_POLICY, "nao_exigir");
  const old = firstAccessDecision({ hasLegacyProfile: true, triagem: null }, true);
  assert.deepEqual(old, { route: "fluxo_atual", triagemConcluida: false, offerTriagem: false });
  assert.equal(firstAccessDecision({ hasLegacyProfile: true, triagem: null, policy: "convidar" }, true).offerTriagem, true);
  assert.equal(firstAccessDecision({ hasLegacyProfile: false, triagem: null }, true).route, "primeiro_acesso");
  assert.equal(firstAccessDecision({ hasLegacyProfile: false, triagem: null }, false).route, "fluxo_atual", "desativada: fluxo atual");
  assert.deepEqual(legacyDraft({ preferredName: "Ana" }), { nome: "Ana" }, "só o nome; o resto fica pendente");
  assert.deepEqual(legacyDraft(null), {});
});

test("cenário F: aluna antiga com progresso — a triagem não toca em plano, progresso, XP nem favoritos", () => {
  for (const f of readdirSync("src/lib/triagem").filter((x) => x.endsWith(".ts") && !x.endsWith(".test.ts"))) {
    const src = read(join("src/lib/triagem", f));
    assert.doesNotMatch(src, /statusMap|applyProfile|computeXp|user_task_progress|apply_onboarding|favorites|PlanProvider|usePlan/, f);
  }
  const flow = read("src/components/primeiro-acesso/first-access-flow.tsx");
  assert.doesNotMatch(flow, /usePlan|applyProfile|saveDraft|useDemo/);
});

test("ativação: só no desenvolvimento; produção mantém o onboarding atual", () => {
  assert.equal(triagemActivation({ NODE_ENV: "production", MVF_TRIAGEM_OFICIAL: "true", MVF_DEMO_MODE: "true" }).enabled, false);
  assert.equal(triagemActivation({ NODE_ENV: "production" }).allowVideoSimulation, false);
  assert.equal(triagemActivation({ NODE_ENV: "development" }).enabled, false);
  assert.equal(triagemActivation({ NODE_ENV: "development", MVF_DEMO_MODE: "true" }).enabled, true);
  assert.equal(triagemActivation({ NODE_ENV: "development", MVF_TRIAGEM_OFICIAL: "true" }).enabled, true);
  const page = read("src/app/(app)/primeiro-acesso/page.tsx");
  assert.match(page, /firstAccessGate\(\)/);
  assert.match(page, /notFound\(\)/);
  assert.match(read("src/lib/triagem/access.ts"), /getViewer\(\)/);
  assert.match(read("src/app/(app)/onboarding/page.tsx"), /<OnboardingFlow \/>/, "onboarding atual intacto");
  assert.equal(isAppNavHidden("/onboarding", { hasProfile: false }), true);
  assert.equal(isAppNavHidden("/primeiro-acesso", { hasProfile: true }), true, "modo foco no primeiro acesso");
  assert.equal(destinationForPath("/primeiro-acesso")?.id, "plano");
});

test("sem IA, rede, chave ou armazenamento local na triagem", () => {
  const files = [
    ...readdirSync("src/lib/triagem").map((f) => join("src/lib/triagem", f)),
    ...readdirSync("src/components/primeiro-acesso").map((f) => join("src/components/primeiro-acesso", f)),
    "src/config/primeiro-acesso.ts",
    "src/app/(app)/primeiro-acesso/page.tsx",
  ].filter((f) => !f.endsWith(".test.ts"));
  for (const f of files) {
    const src = read(f);
    assert.doesNotMatch(src, /deepseek|support-ai|openai|fetch\(|NEXT_PUBLIC_|localStorage|sessionStorage|console\.log/i, f);
  }
});

test("vídeos: cadastro válido, sem URL externa, sem autoplay", () => {
  assert.deepEqual(checkFirstAccessVideos(), []);
  assert.ok(
    checkFirstAccessVideos([{ id: "boas_vindas", title: "X", subtitle: "", completion: "livre", source: { provider: "local", src: "https://exemplo.com/v.mp4" } }]).length > 0,
  );
  const player = read("src/components/primeiro-acesso/video-step.tsx");
  assert.doesNotMatch(player, /autoPlay/);
  assert.match(player, /preload="metadata"/);
  for (const v of FIRST_ACCESS_VIDEOS) if (v.source?.provider === "local") assert.ok(existsSync(join("public", v.source.src)), v.source.src);
  // Etapa 06: vídeo privado só por bucket + caminho seguro (URL assinada gerada no servidor).
  assert.deepEqual(checkFirstAccessVideos([{ id: "tribo", title: "X", subtitle: "", completion: "livre", source: { provider: "privado", bucket: "midia-primeiro-acesso", key: "tribo/v1.mp4" } }]), []);
  assert.ok(checkFirstAccessVideos([{ id: "tribo", title: "X", subtitle: "", completion: "livre", source: { provider: "privado", bucket: "midia", key: "../segredo.mp4" } }]).length > 0);
});
