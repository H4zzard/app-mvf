/**
 * Jornada da Dani (etapa 02, D185): quiz, geração, boas-vindas e apresentação conferidos contra o
 * PROTÓTIPO original (`MVF_REDESIGN_DANI/prototipo-plano-mvf.html`), que é a fonte de verdade.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { BLOCKS, caminho, getQuestion, HELLO, isComplete, needsButton, parseAnswers, QS, segments, splitTeam, TEAM_ONLY_IDS, tipFor, toggleMany, valid, visible, type DaniAnswers } from "./quiz.ts";
import { GEN, genFrame } from "./geracao.ts";
import { canAdvanceFrom, endAccepted, firstWelcomeStep, introText, presentationReady, SLOTS, VIDS, videoTitle, WELCOME } from "./boas-vindas.ts";
import { applyDaniCommand, buildPlanInput, EMPTY_JOURNEY, parseClientCommand, type ApplyContext, type DaniJourneyState } from "./registro.ts";
import { PRESENTATION_CHANNEL, WELCOME_VIDEO_LESSONS, WELCOME_VIDEO_SPEC_TITLES } from "../../config/jornada-dani.ts";

const ROOT = join(import.meta.dirname, "..", "..", "..");
const PROTO = readFileSync(join(ROOT, "MVF_REDESIGN_DANI", "prototipo-plano-mvf.html"), "utf8").replace(/data:image\/[a-z]+;base64,[A-Za-z0-9+/=]+/g, "");
const SPEC = readFileSync(join(ROOT, "MVF_REDESIGN_DANI", "PROMPT-PARA-O-CLAUDE-DO-DEV.md"), "utf8");

type ProtoQ = { id: number; b: number; type: string; t: string; h?: string; ph?: string; o?: string[]; max?: number; more?: string; moreph?: string; show?: (a: unknown) => boolean; tip?: (v: unknown) => string };

/** Avalia o trecho original (BLOCKS, noIA, caminho, QS) do protótipo, sem alterar nada. */
function protoQuiz(): { BLOCKS: string[]; QS: ProtoQ[]; caminho: (a: unknown, k?: boolean) => number } {
  const start = PROTO.indexOf("const BLOCKS=");
  const end = PROTO.indexOf("state.ans={};", start);
  assert.ok(start > 0 && end > start, "trecho do quiz encontrado no protótipo");
  return new Function(`${PROTO.slice(start, end)}; return { BLOCKS, QS, caminho };`)();
}
const P = protoQuiz();

/** Todas as combinações das perguntas que decidem condições (Q7, Q8, Q9, Q13, Q10). */
function combos(): DaniAnswers[] {
  const out: DaniAnswers[] = [];
  for (const a7 of [undefined, "Sim", "Não"])
    for (const a8 of [undefined, "0 a 999", "1.000 ou mais"])
      for (const a9 of [undefined, "Sim", "Ainda não", "Pedi e não fui aprovada"])
        for (const a13 of [undefined, "Sim", "Ainda não"])
          for (const a10 of [undefined, "Ainda não postei vídeo de produto", "Postei e não vendi", "Já vendi"]) out.push({ 7: a7, 8: a8, 9: a9, 13: a13, 10: a10 });
  return out;
}

test("quiz: perguntas, ordem, tipos, textos, opções e limites idênticos ao protótipo", () => {
  assert.deepEqual([...BLOCKS], P.BLOCKS);
  assert.equal(QS.length, P.QS.length);
  QS.forEach((q, i) => {
    const o = P.QS[i];
    for (const k of ["id", "b", "type", "t", "h", "ph", "max", "more", "moreph"] as const) assert.equal(q[k], o[k], `Q${o.id}.${k}`);
    assert.deepEqual(q.o ? [...q.o] : undefined, o.o, `Q${o.id}.o`);
    assert.equal(!!q.show, !!o.show, `Q${o.id}.show`);
  });
  // Ordem real (Q13 antes de Q10; Q22 logo depois; Q11 só no bloco “Seu perfil”).
  assert.deepEqual(QS.map((q) => q.id), [1, 2, 3, 4, 5, 6, 7, 8, 9, 13, 10, 22, 11, 15, 17, 18, 19, 20, 21]);
});

test("quiz: condições e caminho iguais ao protótipo em TODAS as combinações", () => {
  for (const a of combos()) {
    assert.deepEqual(visible(a).map((q) => q.id), P.QS.filter((q) => !q.show || q.show(a)).map((q) => q.id), JSON.stringify(a));
    assert.equal(caminho(a), P.caminho(a));
    assert.equal(caminho(a, true), P.caminho(a, true));
    for (const q of QS) assert.equal(tipFor(q, a), P.QS.find((x) => x.id === q.id)!.tip?.(a[q.id]) ?? "", `dica Q${q.id}`);
  }
});

test("quiz: os 4 caminhos da spec §3.3", () => {
  assert.equal(caminho({ 7: "Não" }), 1);
  assert.equal(caminho({ 7: "Sim", 8: "0 a 999" }), 1);
  assert.equal(caminho({ 7: "Sim", 8: "1.000 ou mais", 9: "Ainda não" }), 2);
  assert.equal(caminho({ 7: "Sim", 8: "1.000 ou mais", 9: "Pedi e não fui aprovada" }), 2);
  assert.equal(caminho({ 7: "Sim", 8: "1.000 ou mais", 9: "Sim", 13: "Ainda não" }), 3);
  assert.equal(caminho({ 7: "Sim", 8: "1.000 ou mais", 9: "Sim", 13: "Sim", 10: "Ainda não postei vídeo de produto" }), 3);
  assert.equal(caminho({ 7: "Sim", 8: "1.000 ou mais", 9: "Sim", 13: "Sim", 10: "Postei e não vendi" }), 4);
  assert.equal(caminho({ 7: "Sim", 8: "1.000 ou mais", 9: "Sim", 13: "Sim", 10: "Já vendi" }), 4);
  // Sem conta: não pergunta seguidores, Shop, vitrine nem meta.
  const ids = visible({ 7: "Não" }).map((q) => q.id);
  for (const id of [8, 9, 13, 10, 22, 21]) assert.ok(!ids.includes(id), `Q${id} oculta sem conta`);
  // Q22 só no caminho 4 com “Já vendi”.
  assert.ok(visible({ 7: "Sim", 8: "1.000 ou mais", 9: "Sim", 13: "Sim", 10: "Já vendi" }).some((q) => q.id === 22));
  assert.ok(!visible({ 7: "Sim", 8: "1.000 ou mais", 9: "Sim", 13: "Sim", 10: "Postei e não vendi" }).some((q) => q.id === 22));
});

test("quiz: validação, campo extra, limite de 3 e barra só com as visíveis", () => {
  const q15 = getQuestion(15)!;
  assert.equal(needsButton(q15, { 15: "Não" }), false, "escolha única avança sozinha");
  assert.equal(needsButton(q15, { 15: "Sim" }), true, "Sim abre “Quais produtos?” e o Continuar");
  assert.equal(valid(q15, { 15: "Sim" }), false);
  assert.equal(valid(q15, { 15: "Sim", "15x": "  " }), false);
  assert.equal(valid(q15, { 15: "Sim", "15x": "Escova" }), true);
  const q3 = getQuestion(3)!;
  assert.equal(valid(q3, { 3: "(11) 9999-999" }), false);
  assert.equal(valid(q3, { 3: "(11) 99999-9999" }), true);
  assert.equal(valid(getQuestion(1)!, { 1: "   " }), false);
  const q17 = getQuestion(17)!;
  let v: string[] = [];
  for (const o of ["Beleza", "Casa", "Moda"]) v = toggleMany(q17, v, o).value;
  const over = toggleMany(q17, v, "Pet");
  assert.equal(over.toast, "Escolha até 3");
  assert.deepEqual(over.value, ["Beleza", "Casa", "Moda"]);
  assert.deepEqual(toggleMany(q17, v, "Casa").value, ["Beleza", "Moda"], "tocar de novo desmarca");
  const q20 = getQuestion(20)!;
  assert.equal(toggleMany(q20, ["Vergonha", "Falta de tempo", "Não sei editar"], "Postei e não vendi").toast, undefined, "Q20 sem limite");
  // Segmentos: sem conta, o bloco “Seu momento” tem só a Q7.
  const list = visible({ 7: "Não" });
  const qi = list.findIndex((q) => q.id === 11);
  assert.deepEqual(segments(list, qi), [100, 100, 0, 0, 0]);
  assert.deepEqual(segments(list, 0), [0, 0, 0, 0, 0]);
});

test("quiz: primeira tela com os textos literais do protótipo (renderHello/paintPeek)", () => {
  for (const t of [HELLO.saved, HELLO.lead, ...HELLO.chips, HELLO.question, HELLO.peekLocked.title, HELLO.peekLocked.sub, HELLO.peekOpen.sub, ...HELLO.peekItems, HELLO.note])
    assert.ok(PROTO.includes(t), `“${t}” no protótipo`);
  assert.ok(PROTO.includes(`<h1>${HELLO.title[0]}<em>${HELLO.title[1]}</em>${HELLO.title[2]}</h1>`));
  assert.ok(PROTO.includes("'Plano da '+v"));
  assert.ok(PROTO.includes("'0/40'") || PROTO.includes(">0/40<"));
  assert.ok(PROTO.includes(`},320)`), "avanço automático de 320 ms");
});

test("geração: textos e tempos do protótipo; 95% sem confirmação; 100% só com o plano pronto", () => {
  for (const t of [...GEN.steps, GEN.title, GEN.sub, GEN.doneSub, GEN.button]) assert.ok(PROTO.includes(t), t);
  assert.ok(PROTO.includes("'Seu plano personalizado está pronto'+(nm?', '+nm:'')"));
  assert.ok(PROTO.includes("const total=6000") && PROTO.includes("(i+1)*1500") && PROTO.includes("},100);"));
  assert.ok(SPEC.includes("“Tentar de novo”"), "botão de erro definido na spec §4");
  assert.equal(GEN.doneTitle("Ana"), "Seu plano personalizado está pronto, Ana");
  assert.equal(GEN.doneTitle(""), "Seu plano personalizado está pronto");

  assert.deepEqual(genFrame(0, "pendente"), { pct: 0, checks: 0, end: false });
  assert.deepEqual(genFrame(1500, "pendente"), { pct: 25, checks: 1, end: false });
  assert.deepEqual(genFrame(4500, "pronto"), { pct: 75, checks: 3, end: false });
  assert.deepEqual(genFrame(6000, "pendente"), { pct: 95, checks: 3, end: false }, "sem confirmação para em 95%");
  assert.deepEqual(genFrame(60000, "pendente"), { pct: 95, checks: 3, end: false });
  assert.deepEqual(genFrame(6000, "pronto"), { pct: 100, checks: 4, end: true });
  assert.equal(genFrame(9000, "erro").end, false);
});

test("boas-vindas: textos, títulos, ordem e bloqueio iguais ao protótipo (sem “Pular”)", () => {
  const vids = PROTO.match(/const VIDS=(\[.*?\]\]);/)![1];
  assert.deepEqual(VIDS, JSON.parse(vids.replace(/'/g, '"')));
  for (const t of [WELCOME.tap, WELCOME.seen, WELCOME.wait, WELCOME.next, WELCOME.toPresentation, WELCOME.presEyebrow, WELCOME.presTitle, WELCOME.presLead, WELCOME.example, WELCOME.composerLabel, WELCOME.publish, WELCOME.publishedToast, WELCOME.publishedNote, WELCOME.finalButton])
    assert.ok(PROTO.includes(t), t);
  assert.ok(!/Pular/.test(JSON.stringify(WELCOME)));
  assert.equal(videoTitle(0, "Ana"), "Ana, antes de começar, assista");
  assert.equal(videoTitle(0, ""), "Antes de começar, assista");
  assert.equal(videoTitle(1, "Ana"), "Você não está sozinha");
  assert.equal(videoTitle(2, "Ana"), "Agora é decisão");
  assert.equal(firstWelcomeStep({}), 0);
  assert.equal(firstWelcomeStep({ V1: { watchedAt: "x" } }), 1);
  assert.equal(firstWelcomeStep({ V1: { watchedAt: "x" }, V2: { watchedAt: "x" }, V3: { watchedAt: "x" } }), 3);
  assert.equal(canAdvanceFrom(0, {}), false);
  assert.equal(canAdvanceFrom(0, { V1: { startedAt: "x" } }), false, "começar não é assistir");
  assert.equal(canAdvanceFrom(0, { V1: { watchedAt: "x" } }), true);
});

test("apresentação: modelo, validação de colchetes/20 caracteres e nada publicado sem canal", () => {
  assert.equal(
    introText("Ana", ""),
    "Oi, senhoras! 🩷\nMeu nome é Ana e sou de [sua cidade].\nHoje eu [o que você faz da vida].\nEntrei porque quero [seu sonho].\nQuem aqui também [algo seu para puxar conversa]?",
  );
  assert.ok(introText("", "ter renda").includes("Meu nome é [seu nome]") && introText("", "ter renda").includes("Entrei porque quero ter renda."));
  assert.equal(presentationReady(introText("Ana", "x")), false);
  assert.equal(presentationReady("Oi, senhoras! Sou a Ana"), true);
  assert.equal(presentationReady("Oi, senhoras!       "), false, "precisa de mais de 20 caracteres");
  // Pendência §5/§13: sem canal definido o botão não publica (e não existe ação de publicar).
  assert.equal(PRESENTATION_CHANNEL, null);
  assert.equal(parseClientCommand({ type: "publicar", text: "Oi, senhoras! Sou a Ana" }), null);
});

test("vídeos: V2/V3 = aulas oficiais com o MESMO título da §12.1 e arquivo no R2; V1 pendente", () => {
  const cat = JSON.parse(readFileSync(join(ROOT, "src", "content", "catalogo-oficial.json"), "utf8")) as { lessons: { id: string; title: string; media: { kind: string; assetId?: string } }[] };
  const media = JSON.parse(readFileSync(join(ROOT, "src", "content", "aulas-midia.json"), "utf8")) as { assets: Record<string, { durationSec: number }> };
  const norm = (s: string) => s.toLocaleLowerCase("pt-BR").trim();
  for (const slot of ["V2", "V3"] as const) {
    assert.ok(SPEC.includes(`| ${slot} | ${WELCOME_VIDEO_SPEC_TITLES[slot]} · Módulo 1 |`), `${slot} na §12.1`);
    const l = cat.lessons.find((x) => x.id === WELCOME_VIDEO_LESSONS[slot]);
    assert.ok(l, `${slot}: aula existe`);
    assert.equal(norm(l.title), norm(WELCOME_VIDEO_SPEC_TITLES[slot]), `${slot}: título idêntico`);
    assert.equal(l.media.kind, "proprio");
    assert.ok(media.assets[l.media.assetId!]?.durationSec > 0, `${slot}: arquivo no R2 com duração`);
  }
  assert.ok(SPEC.includes(`| V1 | ${WELCOME_VIDEO_SPEC_TITLES.V1} · Módulo 1 |`));
  assert.equal(WELCOME_VIDEO_LESSONS.V1, null, "V1 sem vídeo: nunca substituir por outra aula");
  assert.ok(!cat.lessons.some((x) => norm(x.title) === norm(WELCOME_VIDEO_SPEC_TITLES.V1)), "se a aula V1 chegar ao catálogo, ligar aqui (decisão + teste)");
});

/* ------------------------------ registro ------------------------------ */

const FULL: Record<string, string | string[]> = {
  1: "Ana",
  2: "Sim",
  3: "(11) 99999-9999",
  4: "CLT",
  5: "Até R$ 1.500",
  6: "ter uma renda a mais",
  7: "Sim",
  8: "1.000 ou mais",
  9: "Sim",
  13: "Sim",
  10: "Já vendi",
  22: "Até R$ 500",
  11: "Não quero aparecer",
  15: "Sim",
  "15x": "Escova secadora",
  17: ["Beleza", "Casa"],
  18: "3 horas",
  19: "Sábado",
  20: ["Vergonha"],
  21: "Quero escalar mais ainda minhas vendas",
};
const ctx = (now = "2026-12-13T12:00:00.000Z", dur = 600): ApplyContext => ({ now, durationSec: (s) => (s === "V1" ? null : dur) });
const ok = (r: ReturnType<typeof applyDaniCommand>): DaniJourneyState => {
  assert.ok(r.ok, JSON.stringify(r));
  return r.state;
};

test("plano: entrada do motor só com perguntas visíveis e sem Q3–Q6/Q22 (comercial)", () => {
  assert.equal(isComplete(FULL), true);
  const input = buildPlanInput(FULL)!;
  assert.equal(input.caminho, 4);
  for (const id of TEAM_ONLY_IDS) assert.ok(!(String(id) in input.answers), `Q${id} fora do plano`);
  assert.equal(input.answers["15x"], "Escova secadora");
  // Resposta de pergunta que sumiu não vai ao motor (ex.: voltou e disse que não tem conta).
  const semConta = { ...FULL, 7: "Não" };
  const i2 = buildPlanInput(semConta)!;
  for (const id of ["8", "9", "13", "10", "21"]) assert.ok(!(id in i2.answers), `Q${id} oculta não entra`);
  assert.equal(i2.caminho, 1);
  assert.equal(buildPlanInput({ ...FULL, 19: undefined }), null, "incompleto não gera");
  assert.deepEqual(Object.keys(splitTeam(FULL).team).sort(), ["22", "3", "4", "5", "6"]);
});

test("servidor: respostas do navegador são validadas (opção inexistente, limite, chave estranha)", () => {
  assert.deepEqual(parseAnswers(FULL), FULL);
  assert.equal(parseAnswers({ ...FULL, 2: "Talvez" }), null);
  assert.equal(parseAnswers({ ...FULL, 17: ["Beleza", "Casa", "Moda", "Pet"] }), null);
  assert.equal(parseAnswers({ ...FULL, 17: ["Beleza", "Beleza"] }), null);
  assert.equal(parseAnswers({ ...FULL, 99: "x" }), null);
  assert.equal(parseAnswers({ ...FULL, "2x": "x" }), null, "campo extra só onde existe");
  assert.equal(parseAnswers({ ...FULL, 1: "x".repeat(41) }), null);
  assert.equal(parseAnswers({ ...FULL, 6: "x".repeat(281) }), null);
  assert.equal(parseAnswers([]), null);
  assert.equal(parseClientCommand({ type: "video-entregue", slot: "V2" }), null, "só o servidor registra a entrega do vídeo");
  assert.equal(parseClientCommand({ type: "salvar-respostas", answers: FULL, cursor: 12 }), null, "cursor precisa ser pergunta existente");
});

test("registro: data de cada resposta, geração idempotente e quiz travado depois do plano", () => {
  let s = ok(applyDaniCommand(EMPTY_JOURNEY, { type: "salvar-respostas", answers: { 1: "Ana" }, cursor: 2 }, ctx("2026-12-13T10:00:00.000Z")));
  s = ok(applyDaniCommand(s, { type: "salvar-respostas", answers: { 1: "Ana", 2: "Sim" }, cursor: 3 }, ctx("2026-12-13T11:00:00.000Z")));
  assert.equal(s.answeredAt[1], "2026-12-13T10:00:00.000Z", "resposta igual mantém a data");
  assert.equal(s.answeredAt[2], "2026-12-13T11:00:00.000Z");
  assert.equal(s.cursor, 3);
  assert.deepEqual(applyDaniCommand(s, { type: "gerar", answers: s.answers }, ctx()), { ok: false, code: "incompleto" });
  s = ok(applyDaniCommand(s, { type: "gerar", answers: FULL }, ctx()));
  assert.equal(s.generation.status, "concluida");
  assert.ok(s.planInput);
  assert.equal(ok(applyDaniCommand(s, { type: "gerar", answers: FULL }, ctx())), s, "repetir não muda nada");
  assert.deepEqual(applyDaniCommand(s, { type: "gerar", answers: { ...FULL, 19: "Domingo" } }, ctx()), { ok: false, code: "plano-gerado" });
  assert.deepEqual(applyDaniCommand(s, { type: "salvar-respostas", answers: FULL, cursor: 1 }, ctx()), { ok: false, code: "plano-gerado" });
});

test("registro: vídeo só “assistido” depois de entregue pelo servidor, na ordem e com tempo suficiente", () => {
  const gen = ok(applyDaniCommand(EMPTY_JOURNEY, { type: "gerar", answers: FULL }, ctx()));
  assert.deepEqual(applyDaniCommand(EMPTY_JOURNEY, { type: "video-entregue", slot: "V2" }, ctx()), { ok: false, code: "sem-plano" });
  // V1 não tem vídeo (pendência): nunca é aceito; logo V2 fica fora de ordem.
  assert.deepEqual(applyDaniCommand(gen, { type: "video-terminou", slot: "V1" }, ctx()), { ok: false, code: "video-nao-confirmado" });
  assert.deepEqual(applyDaniCommand(gen, { type: "video-terminou", slot: "V2" }, ctx()), { ok: false, code: "video-fora-de-ordem" });
  // Simula V1 já assistido para conferir a regra de tempo do V2.
  const withV1: DaniJourneyState = { ...gen, videos: { V1: { watchedAt: "2026-12-13T12:00:00.000Z" } } };
  const started = ok(applyDaniCommand(withV1, { type: "video-entregue", slot: "V2" }, ctx("2026-12-13T12:00:00.000Z")));
  assert.equal(ok(applyDaniCommand(started, { type: "video-entregue", slot: "V2" }, ctx("2026-12-13T12:05:00.000Z"))).videos.V2!.startedAt, "2026-12-13T12:00:00.000Z", "mantém a 1ª entrega");
  assert.deepEqual(applyDaniCommand(started, { type: "video-terminou", slot: "V2" }, ctx("2026-12-13T12:04:00.000Z")), { ok: false, code: "video-nao-confirmado" }, "4 min de um vídeo de 10 min");
  const watched = ok(applyDaniCommand(started, { type: "video-terminou", slot: "V2" }, ctx("2026-12-13T12:05:00.000Z")));
  assert.equal(watched.videos.V2!.watchedAt, "2026-12-13T12:05:00.000Z");
  assert.equal(endAccepted(undefined, "2026-12-13T12:05:00.000Z", 600), false);
  assert.equal(endAccepted("2026-12-13T12:00:00.000Z", "2026-12-13T13:00:00.000Z", null), false, "sem duração conhecida: recusa");
  assert.deepEqual(SLOTS, ["V1", "V2", "V3"]);
});

test("segurança: telas não importam servidor, banco, manifesto do R2 nem guardam dados no aparelho", () => {
  const dir = join(ROOT, "src", "components", "jornada-dani");
  for (const f of readdirSync(dir)) {
    const src = readFileSync(join(dir, f), "utf8");
    assert.doesNotMatch(src, /jornada-dani\/(server|db-store)|aulas-midia|supabase|localStorage|sessionStorage|NEXT_PUBLIC_/, f);
    // Etapa 04: o catálogo inteiro dos cards (todas as versões) só no servidor.
    assert.doesNotMatch(src, /cards-data|dani-cards\.json|cards-build|prototipo-sandbox/, f);
  }
  const lib = join(ROOT, "src", "lib", "jornada-dani");
  // `server.ts` e `cards-data.ts` são server-only (imports do app); o resto é puro.
  for (const f of readdirSync(lib).filter((x) => x !== "server.ts" && x !== "cards-data.ts" && !x.endsWith(".test.ts"))) {
    assert.doesNotMatch(readFileSync(join(lib, f), "utf8"), /from "@\//, `${f}: módulo puro com imports relativos`);
  }
});

test("aba antiga (jornada reiniciada) recebe “reiniciada” ANTES da regra do aviso em toda Action (D196)", () => {
  const src = readFileSync(new URL("../../app/(app)/jornada/actions.ts", import.meta.url), "utf8");
  const lines = src.split("\n");
  const notice = lines.map((l, i) => (/if \(noticePending\(ctx\)\)/.test(l) ? i : -1)).filter((i) => i >= 0);
  assert.ok(notice.length >= 4);
  for (const i of notice) assert.match(lines[i - 1], /if \(staleEpoch\(ctx, epoch\)\) return/, `linha ${i + 1}: falta conferir a época antes do aviso`);
});
