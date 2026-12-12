/**
 * Etapa 05 (D188): ferramentas do Anexo A conferidas DIRETO contra o protótipo original da Dani.
 * - constantes (`BIOS`, `MULT`, `ROTEIRO`, `ACOES`, `PERGUNTAS`) = as do protótipo;
 * - o card com ferramenta (B03, B05, B06, calculadora, B26, B29, B35, B37, B41) gera o MESMO HTML do
 *   `renderCard` do protótipo com o mesmo `state.chk`/`how`/`task`, em milhares de estados sorteados,
 *   nos 10 perfis × Q11 × “Cheguei a 1.000” (inclui o que o `paintCalc` escreve depois);
 * - o redutor (`applyToolAction`) faz o mesmo que o `click`/`input` ORIGINAL do protótipo, disparado
 *   na sandbox (mesmos valores, conclusão automática do B03, “Cheguei a 1.000” do B07, troca de meta).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import raw from "../../content/dani-cards.json" with { type: "json" };
import { cardPosition, imageUrl, resolveCard, type DaniCardsFile } from "./cards.ts";
import { cardHtmlString, renderCardHtml, type CardContext } from "./card-render.ts";
import {
  ACOES,
  applyToolAction,
  BIOS,
  calcVerdict,
  checksOf,
  EMPTY_TOOLS,
  EMPTY_VIEW,
  MULT,
  parseToolAction,
  parseTools,
  PERGUNTAS,
  ROTEIRO,
  tasksOf,
  TOOL_CARDS,
  type DaniTools,
  type ToolAction,
  type ToolChk,
  type ToolView,
} from "./ferramentas.ts";
import { buildDaniPlan, CARD_IDS, GOAL1K, goalOptions, shopOpen, STAGES } from "./motor.ts";
import { PERFIS, profileAnswers, Q11_OPTIONS } from "./perfis.ts";
import { loadPrototype, resetState } from "./prototipo-sandbox.ts";
import { caminho, type DaniAnswers } from "./quiz.ts";

const FILE = raw as unknown as DaniCardsFile;
const { api } = loadPrototype();

/** Gerador determinístico (os mesmos sorteios em toda execução). */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s ^ (s >>> 15), 2246822507) + 0x9e3779b9) >>> 0;
    s ^= s >>> 13;
    return (s >>> 0) / 4294967296;
  };
}
const pick = <T,>(r: () => number, xs: readonly T[]) => xs[Math.floor(r() * xs.length)];

const NUMS = ["", "4", "3,9", "10.5", "2.000", "2.001", "abc", "1.234,5", "0", "10", "4,0", " 12 "];
const GOALS = [GOAL1K, ...goalOptions(2)];

function randomState(r: () => number): { tools: DaniTools; view: ToolView } {
  const chk: ToolChk = {};
  const maybe = (k: string, v: string | number | boolean | undefined) => {
    if (v !== undefined) chk[k] = v;
  };
  for (let i = 0; i < 4; i++) maybe(`s${i}`, pick(r, [undefined, "sim", "nao"]));
  for (const k of ["foto", "nome", "arroba", "bio"]) maybe(`y${k}`, pick(r, [undefined, "ok", "fix"]));
  maybe("at", pick(r, [undefined, 0, 1, 2, 3, 4, 5, 6, 7]));
  maybe("sob", pick(r, [undefined, "Silva", "Ávila Ñ", '<b>"x&', "de souza"]));
  maybe("bio", pick(r, [undefined, 0, 3, 9]));
  maybe("biotxt", pick(r, [undefined, "minha bio <&>\"", ""]));
  for (const k of ["ctr", "cv", "cr"]) maybe(k, pick(r, [undefined, ...NUMS]));
  maybe("mult", pick(r, [undefined, 0, 1, 2, 3, 4, 5, 6, 7]));
  maybe("goal", pick(r, [undefined, ...GOALS]));
  for (let i = 0; i < 4; i++) if (r() < 0.4) chk[`w${i}`] = true;
  for (let d = 0; d < 7; d++) for (let i = 0; i < 3; i++) if (r() < 0.5) chk[`g${d}-${i}`] = true;
  maybe("seg", pick(r, [undefined, "", "250", "1.500", "abc", "999", "1000"]));
  for (let i = 0; i < 6; i++) if (r() < 0.4) chk[`sk${i}`] = true;
  const view: ToolView = {
    qhow: { 0: r() < 0.3, 2: r() < 0.3, 3: r() < 0.3 },
    dia: Math.floor(r() * 7),
    diag: pick(r, [null, 0, 1, 2, 3, 4]),
    goalOpen: r() < 0.5,
  };
  return { tools: { chk, task: {} }, view };
}

const NAMES = ["Ana", "Maria Souza", "José", "  Bia  Lima  ", "Ñandú Óliveira"];

test("constantes = as do protótipo (BIOS, MULT, ROTEIRO, ACOES, PERGUNTAS)", () => {
  assert.deepEqual([...BIOS], [...api.BIOS]);
  assert.deepEqual(JSON.parse(JSON.stringify(MULT)), JSON.parse(JSON.stringify(api.MULT)));
  assert.deepEqual(JSON.parse(JSON.stringify(ROTEIRO)), JSON.parse(JSON.stringify(api.ROTEIRO)));
  assert.deepEqual([...ACOES], [...api.ACOES]);
  assert.deepEqual(JSON.parse(JSON.stringify(PERGUNTAS)), JSON.parse(JSON.stringify(api.PERGUNTAS)));
  assert.equal(BIOS.length, 10, "A.4: 10 modelos");
  assert.deepEqual(
    MULT.map((m) => m[0]),
    [1, 2, 3, 5, 10, 20, 30, 40],
    "A.11: 1, 2, 3, 5, 10, 20, 30, 40",
  );
});

test("calculadora (A.5): resultado = paintCalc do protótipo (vírgula, ponto de milhar, limites)", () => {
  const inputs = ["", "4", "3,99", "4,0", "3.9", "10", "9,99", "10.0", "2000", "2.000", "2.001", "2001", "1.999,5", "abc", "-1", " 7", "4%", "1,5,0", "0,0"];
  for (const k of ["ctr", "cv", "cr"] as const)
    for (const v of inputs) {
      resetState(api, {}, false);
      api.state.chk = { [k]: v };
      api.state.cur = "4B13";
      api.state.screen = "card";
      api.renderCard();
      assert.equal(calcVerdict(k, v), api.painted[k].textContent, `${k}=${JSON.stringify(v)}`);
    }
  assert.equal(calcVerdict("ctr", "4"), "✅ passa");
  assert.equal(calcVerdict("ctr", "3,9"), "❌ não passa");
  assert.equal(calcVerdict("cv", "10"), "✅ passa");
  assert.equal(calcVerdict("cr", "2.000"), "✅ passa");
  assert.equal(calcVerdict("cr", "2.001"), "❌ não passa");
  assert.equal(calcVerdict("ctr", ""), "");
});

/** Desenha um card no protótipo com o estado dado e devolve o HTML como fica na tela (com o `paintCalc`). */
function protoHtml(a: DaniAnswers, k1: boolean, id: string, st: number, tools: DaniTools, view: ToolView, done: Record<string, boolean>): string {
  resetState(api, a as Record<string, string>, k1, false);
  const chk: Record<string, unknown> = { ...tools.chk, dia: view.dia, goalOpen: view.goalOpen };
  if (view.diag !== null) chk.diag = view.diag;
  const how: Record<string, boolean> = {};
  for (const [i, v] of Object.entries(view.qhow)) if (v) how[`q${i}`] = true;
  Object.assign(api.state, { chk, how, task: { ...tools.task }, done: { ...done }, cur: `${st}${id}`, screen: "card" });
  api.renderCard();
  let html = api.view.innerHTML;
  for (const k of ["ctr", "cv", "cr"]) html = html.replace(`<i id="r-${k}"></i>`, `<i id="r-${k}">${api.painted[k]?.textContent ?? ""}</i>`);
  return html;
}

test("ferramentas: mesmo HTML do renderCard do protótipo (10 perfis × Q11 × Cheguei a 1.000 × estados sorteados)", () => {
  const r = rng(20261212);
  let n = 0;
  const seen = new Set<string>();
  for (const p of PERFIS)
    for (const q11 of Q11_OPTIONS)
      for (const k1 of [false, true])
        for (const name of NAMES)
          for (const horas of ["3 horas", undefined]) {
            const a = { ...profileAnswers(p.n, q11), 1: name } as Record<string, string | string[]>;
            if (!horas) delete a[18];
            const list = buildDaniPlan(a, k1);
            for (const b of list) {
              if (!(TOOL_CARDS as readonly string[]).includes(b.id)) continue;
              const res = resolveCard(FILE, b.id, a, k1);
              assert.ok(res?.exact, `${b.id} perfil ${p.n}`);
              for (let rep = 0; rep < 6; rep++) {
                const { tools, view } = rep === 0 ? { tools: EMPTY_TOOLS, view: EMPTY_VIEW } : randomState(r);
                const done: Record<string, boolean> = {};
                const pos = cardPosition(list, b.id, b.st, done);
                const ctx: CardContext = {
                  st: b.st,
                  stageName: STAGES[b.st],
                  pos: pos.pos,
                  count: pos.count,
                  backLabel: "Mapa",
                  shop: shopOpen(a, k1),
                  done: false,
                  marks: { task: tasksOf(tools, b.id), how: {}, chk: checksOf(tools, b.id) },
                  rules: false,
                  nextTitle: pos.next?.t ?? null,
                  img: imageUrl,
                  tools: { tools, view, answers: a, k1, guides: FILE.guides },
                };
                const want = protoHtml(a, k1, b.id, b.st, tools, view, done);
                assert.equal(cardHtmlString(renderCardHtml(res.card, ctx)), want, `perfil ${p.n} ${q11} k1=${k1} ${name} ${b.id} #${rep}`);
                seen.add(b.id);
                n++;
              }
            }
          }
  assert.deepEqual([...seen].sort(), [...TOOL_CARDS].sort(), "todos os cards com ferramenta conferidos");
  assert.ok(n > 3000, `${n} telas`);
});

/* ---------------- redutor = click/input do protótipo ---------------- */

/** Elemento falso para o ouvinte do protótipo (`closest('[data-act]')`). */
function fakeEl(dataset: Record<string, string>, text = "") {
  return {
    dataset,
    textContent: text,
    closest: (sel: string) => (sel === "[data-act]" ? fakeEl(dataset, text) : null),
    getAttribute: () => null,
  };
}
const click = (dataset: Record<string, string>, text = "") => api.dispatch("click", { target: fakeEl(dataset, text) });
const input = (id: string, value: string, dataset: Record<string, string> = {}, cls: string[] = []) =>
  api.dispatch("input", { target: { id, value, dataset, classList: { contains: (c: string) => cls.includes(c) } } });

/** Estado do protótipo (só o que é guardado) no formato do app: falso = ausente. */
function protoTools(): { tools: DaniTools; auto: string[]; k1: boolean } {
  const chk: ToolChk = {};
  for (const [k, v] of Object.entries(api.state.chk as Record<string, unknown>)) {
    if (["dia", "diag", "goalOpen"].includes(k) || /^qB0[456]$/.test(k)) continue;
    if (Array.isArray(v)) chk[k] = Array.from(v, (x) => !!x);
    else if (v === false || v === undefined) continue;
    else chk[k] = v as string | number | boolean;
  }
  const task: Record<string, true> = {};
  for (const [k, v] of Object.entries(api.state.task as Record<string, unknown>)) if (v) task[k] = true;
  const auto = ["B04", "B05", "B06"].filter((id) => (api.state.chk as Record<string, unknown>)[`q${id}`] && (api.state.done as Record<string, unknown>)[id]);
  return { tools: { chk, task }, auto, k1: !!api.state.k1 };
}
const normArrays = (t: DaniTools): DaniTools => ({
  chk: Object.fromEntries(Object.entries(t.chk).map(([k, v]) => [k, Array.isArray(v) ? Array.from(v, (x) => !!x) : v])),
  task: t.task,
});

test("redutor = ouvinte click/input ORIGINAL do protótipo (sequências sorteadas, por perfil)", () => {
  const r = rng(7);
  let steps = 0;
  for (const p of PERFIS)
    for (const q11 of Q11_OPTIONS) {
      const a = { ...profileAnswers(p.n, q11), 1: pick(r, NAMES) } as Record<string, string | string[]>;
      for (let run = 0; run < 6; run++) {
        resetState(api, a as Record<string, string>, false, false);
        Object.assign(api.state, { screen: "card", cur: "1B03" });
        let tools: DaniTools = EMPTY_TOOLS;
        let k1 = false;
        const auto = new Set<string>();
        let diaSel = 0;
        for (let s = 0; s < 40; s++) {
          const kind = pick(r, ["chk", "chkB07", "task", "sn", "yn", "at", "bio", "mult", "goal", "week", "gac", "sk", "texto"]);
          let act: ToolAction;
          // Card “atual” do protótipo: o ouvinte usa `state.cur` para checklist e passos.
          const curCard = pick(r, ["B03", "B13", "B26", "B37", "B41", "B05"]);
          api.state.cur = `1${curCard}`;
          if (kind === "chk") {
            const i = Math.floor(r() * 2);
            const cur = checksOf(tools, curCard)[i] ?? false;
            act = { a: "chk", card: curCard, i, on: !cur };
            click({ act: "chk", i: String(i) });
          } else if (kind === "chkB07") {
            api.state.cur = "2B07";
            const cur = checksOf(tools, "B07")[0] ?? false;
            act = { a: "chk", card: "B07", i: 0, on: !cur };
            click({ act: "chk", i: "0" });
          } else if (kind === "task") {
            const i = Math.floor(r() * 3);
            const cur = !!tools.task[`${curCard}${i}`];
            act = { a: "task", card: curCard, i, on: !cur };
            click({ act: "task", i: String(i) });
          } else if (kind === "sn") {
            const i = Math.floor(r() * 4);
            const v = pick(r, ["sim", "nao"] as const);
            act = { a: "sn", i, v };
            click({ act: "sn", i: String(i), v });
          } else if (kind === "yn") {
            const k = pick(r, ["foto", "nome", "arroba", "bio"] as const);
            const v = pick(r, ["ok", "fix"] as const);
            act = { a: "yn", k, v };
            click({ act: "yn", k, v });
          } else if (kind === "at") {
            const i = Math.floor(r() * 8);
            act = { a: "at", i };
            // O @ do botão vem do próprio extra do B05 do protótipo (nome dela + sobrenome digitado).
            const b05 = api.allBlocks().find((b) => b.id === "B05")!;
            const h = b05.extra!().match(new RegExp(`data-act="at" data-i="${i}" data-h="([^"]*)"`))?.[1] ?? "";
            click({ act: "at", i: String(i), h });
          } else if (kind === "bio") {
            const i = Math.floor(r() * 10);
            act = { a: "bio", i };
            click({ act: "bio", i: String(i) });
          } else if (kind === "mult") {
            const i = Math.floor(r() * 8);
            act = { a: "mult", i };
            click({ act: "mult", i: String(i) });
          } else if (kind === "goal") {
            const opts = goalOptions(caminho(a, k1));
            const i = Math.floor(r() * opts.length);
            act = { a: "goal", i };
            click({ act: "goalpick", i: String(i) }, opts[i]);
          } else if (kind === "week") {
            const i = Math.floor(r() * 4);
            act = { a: "week", i, on: !tools.chk[`w${i}`] };
            click({ act: "week", i: String(i) });
          } else if (kind === "gac") {
            if (r() < 0.3) {
              diaSel = Math.floor(r() * 7);
              click({ act: "gdia", i: String(diaSel) });
            }
            const i = Math.floor(r() * 3);
            act = { a: "gac", d: diaSel, i, on: !tools.chk[`g${diaSel}-${i}`] };
            click({ act: "gac", i: String(i) });
          } else if (kind === "sk") {
            const i = Math.floor(r() * 6);
            act = { a: "sk", i, on: !tools.chk[`sk${i}`] };
            click({ act: "sk", i: String(i) });
          } else {
            const k = pick(r, ["sob", "biotxt", "ctr", "cv", "cr", "seg"] as const);
            const value = pick(r, ["", "Silva", "4,5", "2.000", "nova bio ✨", "250"]);
            const prev = typeof tools.chk[k] === "string" ? (tools.chk[k] as string) : "";
            act = { a: "texto", k, prev, value };
            if (k === "sob") input("sob", value, { n: "ana" });
            else if (k === "biotxt") input("biotxt", value);
            else input(k === "seg" ? "seg" : `n-${k}`, value, { k }, ["num"]);
          }
          const res = applyToolAction(tools, act, { answers: a, k1, limits: () => ({ steps: 11, check: 2 }) });
          assert.ok(res.ok, `${kind} aceito`);
          tools = res.tools;
          for (const [id, on] of Object.entries(res.effects.auto)) {
            if (on) auto.add(id);
            else auto.delete(id);
          }
          if (res.effects.k1 !== undefined) k1 = res.effects.k1;
          if (res.effects.toast) assert.equal(res.effects.toast, api.lastToast(), `${kind}: toast`);
          const proto = protoTools();
          // Texto vazio: o protótipo guarda "" e o app não guarda nada (mesmo efeito na tela).
          const clean = (t: DaniTools): DaniTools => ({ chk: Object.fromEntries(Object.entries(t.chk).filter(([, v]) => v !== "")), task: t.task });
          assert.deepEqual(clean(normArrays(tools)), clean(normArrays(proto.tools)), `${kind} passo ${s}`);
          assert.deepEqual([...auto].sort(), proto.auto.sort(), `${kind}: conclusão automática do B03`);
          assert.equal(k1, proto.k1, `${kind}: Cheguei a 1.000`);
          steps++;
        }
      }
    }
  assert.ok(steps > 2000, `${steps} ações`);
});

test("redutor: trocar a meta zera só as 4 semanas (A.7); texto antigo não sobrescreve o novo", () => {
  const a = profileAnswers(9, Q11_OPTIONS[0]);
  const ctx = { answers: a, k1: false, limits: () => ({ steps: 11, check: 2 }) };
  let t: DaniTools = { chk: { w0: true, w2: true, bio: 3, ctr: "4", cB13: [true] }, task: { B130: true } };
  const r1 = applyToolAction(t, { a: "goal", i: 2 }, ctx);
  assert.ok(r1.ok);
  assert.deepEqual(r1.tools.chk, { bio: 3, ctr: "4", cB13: [true], goal: "Quero escalar mais ainda minhas vendas" });
  assert.deepEqual(r1.tools.task, { B130: true });
  t = r1.tools;
  const stale = applyToolAction(t, { a: "texto", k: "ctr", prev: "", value: "9" }, ctx);
  assert.deepEqual(stale, { ok: false, code: "valor-desatualizado" });
  const fresh = applyToolAction(t, { a: "texto", k: "ctr", prev: "4", value: "9" }, ctx);
  assert.ok(fresh.ok && fresh.tools.chk.ctr === "9");
  // Índice fora do checklist/passos do card = recusa.
  assert.deepEqual(applyToolAction(t, { a: "chk", card: "B13", i: 5, on: true }, ctx), { ok: false, code: "invalido" });
  assert.deepEqual(applyToolAction(t, { a: "chk", card: "B13", i: 0, on: true }, { ...ctx, limits: () => null }), { ok: false, code: "invalido" });
});

test("ações do navegador: só formatos válidos; nada de V1–V3/PRES, chave livre ou texto grande", () => {
  assert.equal(parseToolAction({ a: "chk", card: "V1", i: 0, on: true }), null);
  assert.equal(parseToolAction({ a: "chk", card: "B99", i: 0, on: true }), null);
  assert.equal(parseToolAction({ a: "chk", card: "B13", i: 0 }), null, "sem valor explícito");
  assert.equal(parseToolAction({ a: "texto", k: "goal", prev: "", value: "x" }), null);
  assert.equal(parseToolAction({ a: "texto", k: "sob", prev: "", value: "x".repeat(61) }), null);
  assert.equal(parseToolAction({ a: "at", i: 8 }), null);
  assert.equal(parseToolAction({ a: "mult", i: 1.5 }), null);
  assert.equal(parseToolAction({ a: "qualquer" }), null);
  assert.deepEqual(parseToolAction({ a: "sn", i: 1, v: "nao", extra: 1 }), { a: "sn", i: 1, v: "nao" });
});

test("ferramentas gravadas: chave desconhecida ou valor fora do formato nunca vira dado", () => {
  const t = parseTools({
    chk: { at: 3, sob: "Silva", hack: "x", goal: "Outra meta", s0: "talvez", cB13: [true, false], cV1: [true], w0: true, w9: true, "g6-2": true, ctr: 5, mult: 99 },
    task: { B130: true, V10: true, B9999: true, B051: "sim", B0519: true },
  });
  assert.deepEqual(t, { chk: { at: 3, sob: "Silva", cB13: [true, false], w0: true, "g6-2": true }, task: { B130: true, B0519: true } });
  assert.deepEqual(parseTools(null), EMPTY_TOOLS);
  assert.deepEqual(parseTools("x"), EMPTY_TOOLS);
  assert.ok(CARD_IDS.length === 39);
});

/* ---------------- Mudei de fase (§8) ---------------- */

import { faseAnswersOf, faseHtml, faseQuestions, faseResult } from "./fase.ts";
import { applyPhaseChange, EMPTY_PROGRESS, visibleAnswers } from "./registro.ts";
import { DIVERGENCIAS_FERRAMENTAS } from "./ferramentas.ts";
import { PHASE_QUESTION_IDS } from "./motor.ts";
import { getQuestion } from "./quiz.ts";

test("Mudei de fase: tela = renderFase do protótipo (perguntas visíveis e respostas atuais marcadas)", () => {
  const r = rng(99);
  let n = 0;
  for (const p of PERFIS)
    for (const q11 of Q11_OPTIONS) {
      const a = { ...profileAnswers(p.n, q11) } as Record<string, string | string[]>;
      for (let s = 0; s < 12; s++) {
        resetState(api, a as Record<string, string>, false, false);
        api.state.faseRes = null;
        api.renderFase();
        assert.equal(faseHtml(faseAnswersOf(a), null), api.view.innerHTML, `perfil ${p.n} ${q11} passo ${s}`);
        n++;
        // Toque numa resposta de uma pergunta visível (como o `fasepick`).
        const q = pick(r, faseQuestions(a));
        a[q.id] = pick(r, q.o!);
      }
    }
  assert.ok(n >= 240);
  // Q21 só aparece com caminho > 1 (mesma regra do quiz); Q8 só com conta.
  const semConta = faseQuestions({ 7: "Não", 11: "Sim, quero aparecer" }).map((q) => q.id);
  assert.deepEqual(semConta, [7, 11]);
});

test("Mudei de fase: resultado (Entraram/Saíram) = fasesave do protótipo; nada de progresso muda", () => {
  const r = rng(4242);
  let n = 0;
  for (const p of PERFIS)
    for (const q11 of Q11_OPTIONS)
      for (const k1 of [false, true])
        for (let rep = 0; rep < 4; rep++) {
          const full = { ...profileAnswers(p.n, q11) } as Record<string, string | string[]>;
          const planAnswers = visibleAnswers(full);
          const changes: Record<string, string> = {};
          const cur = { ...full };
          for (let s = 0; s < 3; s++) {
            const q = pick(r, faseQuestions(cur));
            const v = pick(r, q.o!);
            cur[q.id] = v;
            changes[q.id] = v;
          }
          // Só mudanças de perguntas que continuam visíveis no fim (o resto a tela não manda).
          const shown = new Set(faseQuestions(cur).map((q) => String(q.id)));
          for (const k of Object.keys(changes)) if (!shown.has(k)) delete changes[k];
          const progress = { ...EMPTY_PROGRESS, k1At: k1 ? "2026-12-12T00:00:00.000Z" : null, done: { B04: "2026-12-12T00:00:00.000Z" } };
          const st = {
            answers: full,
            answeredAt: {},
            planInput: { quizVersion: "dani-quiz-1", caminho: caminho(full), answers: planAnswers },
            generation: { status: "concluida" as const, at: "2026-12-12T00:00:00.000Z", caminho: caminho(full) },
            progress,
          };
          const res = applyPhaseChange(st, changes, "2026-12-13T00:00:00.000Z");
          assert.ok(res.ok, JSON.stringify(changes));
          assert.deepEqual(res.progress.done, progress.done);
          assert.equal(res.progress.k1At, progress.k1At);
          // Protótipo: mesmas respostas (sem as de perguntas que sumiram — divergência “fase-respostas-ocultas”).
          resetState(api, planAnswers as Record<string, string>, k1, false);
          api.state.faseOld = api.blocks().map((b) => ({ id: b.id, t: b.t }));
          api.state.ans = visibleAnswers({ ...full, ...changes });
          const now = api.blocks().map((b) => ({ id: b.id, t: b.t }));
          const old = api.state.faseOld as { id: string; t: string }[];
          const want: { novos: string[]; saiu: string[] } = JSON.parse(JSON.stringify({ novos: now.filter((x) => !old.find((o) => o.id === x.id)).map((x) => x.t), saiu: old.filter((o) => !now.find((x) => x.id === o.id)).map((o) => o.t) }));
          const got = faseResult(buildDaniPlan(planAnswers, k1), buildDaniPlan(res.planInput.answers, k1));
          assert.deepEqual(got, want, `perfil ${p.n} ${q11} k1=${k1} ${JSON.stringify(changes)}`);
          // Tela de resultado = renderFase do protótipo com o mesmo resultado.
          api.state.faseRes = want;
          api.renderFase();
          assert.equal(faseHtml({}, got), api.view.innerHTML);
          n++;
        }
  assert.ok(n >= 160);
  const nada = faseHtml({}, { novos: [], saiu: [] });
  assert.match(nada, /Nenhum card mudou\. O seu plano já está certo para o seu momento\./);
});

test("Mudei de fase: só perguntas da tela e só opções que existem", () => {
  const full = { ...profileAnswers(6, Q11_OPTIONS[0]) } as Record<string, string | string[]>;
  const st = {
    answers: full,
    answeredAt: {},
    planInput: { quizVersion: "dani-quiz-1", caminho: caminho(full), answers: visibleAnswers(full) },
    generation: { status: "concluida" as const, at: "x", caminho: caminho(full) },
    progress: EMPTY_PROGRESS,
  };
  assert.deepEqual(applyPhaseChange(st, { 19: "Domingo" }, "t"), { ok: false, code: "invalido" });
  assert.deepEqual(applyPhaseChange(st, { 8: "10 mil" }, "t"), { ok: false, code: "invalido" });
  assert.deepEqual(applyPhaseChange(st, { 10: "Já vendi" }, "t"), { ok: false, code: "invalido" }, "Q10 não aparece sem vitrine");
  for (const id of PHASE_QUESTION_IDS) assert.ok(getQuestion(id)?.o?.length, `Q${id} tem opções`);
});

test("divergências da etapa 05 registradas (avisar a Dani)", () => {
  assert.deepEqual(
    DIVERGENCIAS_FERRAMENTAS.map((d) => d.id),
    ["b03-respostas-nao", "b03-desmarcar-ja-fiz", "b07-checklist", "fase-cheguei-1000", "fase-cancelar", "fase-respostas-ocultas", "b26-meta-q21", "b41-selecao-inicial", "b18-mentorada"],
  );
  // O protótipo realmente não mostra os textos do “Não” do A.2 (perguntas 1, 3, 4).
  resetState(api, profileAnswers(4, Q11_OPTIONS[0]) as Record<string, string>, false, false);
  Object.assign(api.state, { chk: { s0: "nao", s1: "nao", s2: "nao", s3: "nao" }, cur: "1B03", screen: "card" });
  api.renderCard();
  for (const t of ["Mude para pessoal. Conta comercial não serve.", "Deixe a conta pública", "Ative agora."]) assert.ok(!api.view.innerHTML.includes(t), t);
  assert.ok(api.view.innerHTML.includes("<b>Como resolver</b>Crie uma conta nova, do jeito certo.<button"));
});
