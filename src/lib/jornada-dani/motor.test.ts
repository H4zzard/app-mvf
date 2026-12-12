/**
 * Motor do plano da Dani (etapa 03, D186) conferido DIRETO contra as fontes originais:
 * - tabela 9.2 lida do `PROMPT-PARA-O-CLAUDE-DO-DEV.md` e matriz `plano-por-perfil.html` (as duas
 *   precisam concordar entre si);
 * - `blocks()`/`nextStep()` do `prototipo-plano-mvf.html`, executados numa sandbox (vm) com as mesmas
 *   respostas — fonte de verdade de comportamento.
 * As únicas diferenças aceitas com a tabela são as de `DIVERGENCIAS_DANI` (vale o protótipo).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import vm from "node:vm";
import {
  buildDaniPlan,
  CARD_IDS,
  CARD_META,
  currentGoal,
  DIVERGENCIAS_DANI,
  goalOptions,
  METAS,
  nextStep,
  parsePlano,
  phaseViews,
  planDiff,
  PLANO,
  profileOf,
  progressPct,
  rowSub,
  shopOpen,
  STAGES,
} from "./motor.ts";
import { PERFIS, profileAnswers, Q11_OPTIONS, type Q11 } from "./perfis.ts";
import { caminho, type DaniAnswers } from "./quiz.ts";
import { applyDaniCommand, applyProgressCommand, buildPlanInput, currentPlan, effectiveDone, EMPTY_JOURNEY, EMPTY_PROGRESS, welcomeDone, type DaniJourneyState } from "./registro.ts";

const DANI = join(import.meta.dirname, "..", "..", "..", "MVF_REDESIGN_DANI");
const SPEC = readFileSync(join(DANI, "PROMPT-PARA-O-CLAUDE-DO-DEV.md"), "utf8");
const MATRIX_HTML = readFileSync(join(DANI, "plano-por-perfil.html"), "utf8");
const PROTO = readFileSync(join(DANI, "prototipo-plano-mvf.html"), "utf8");

/* ---------------- tabela 9.2 (spec) ---------------- */
interface Row {
  phase: string;
  id: string;
  title: string;
  on: boolean[];
}
const TABLE: Row[] = (() => {
  const start = SPEC.indexOf("### 9.2 Cards por perfil");
  const end = SPEC.indexOf("### 9.3", start);
  return SPEC.slice(start, end)
    .split("\n")
    .filter((l) => /^\| [^-|][^|]*\| [A-Z0-9]+ — /.test(l))
    .map((l) => {
      const c = l.split("|").map((x) => x.trim());
      const [id, title] = c[2].split(" — ");
      return { phase: c[1], id, title, on: c.slice(3, 13).map((x) => x === "✓") };
    });
})();

/* ---------------- matriz plano-por-perfil.html ---------------- */
const HTML_ROWS = [...MATRIX_HTML.matchAll(/<tr><td class="n">([^<]+)<\/td>((?:<td class="[yk]">[^<]*<\/td>){10})<\/tr>/g)].map((m) => ({
  title: m[1].replace(/&lt;/g, "<").replace(/&amp;/g, "&"),
  on: [...m[2].matchAll(/<td class="([yk])">/g)].map((x) => x[1] === "y"),
}));

/* ---------------- protótipo original numa sandbox ---------------- */
const proto = (() => {
  const src = PROTO.slice(PROTO.indexOf("<script>") + 8, PROTO.lastIndexOf("</script>"));
  const el = (): unknown =>
    new Proxy(function () {}, {
      get: (_t, k) => (k === "classList" ? { add() {}, remove() {}, toggle() {} } : k === "style" || k === "dataset" ? {} : k === Symbol.toPrimitive ? () => "" : el()),
      set: () => true,
      apply: () => el(),
    });
  const mm = () => ({ matches: false, addEventListener() {} });
  const ctx: Record<string, unknown> = {
    document: { querySelector: el, querySelectorAll: () => [], getElementById: el, addEventListener() {}, documentElement: el(), body: el() },
    localStorage: { getItem: () => null, setItem() {} },
    matchMedia: mm,
    setTimeout: () => 0,
    clearTimeout() {},
    setInterval: () => 0,
    clearInterval() {},
    navigator: {},
    requestAnimationFrame() {},
  };
  ctx.window = { ...ctx, matchMedia: mm };
  vm.createContext(ctx);
  vm.runInContext(`${src}\n;globalThis.__api={state,blocks,nextStep};`, ctx);
  type P = { id: string; st: number; t: string; min: number; goal?: string; hot?: boolean };
  const api = ctx.__api as { state: Record<string, unknown>; blocks: () => P[]; nextStep: (l: P[]) => P | undefined };
  return {
    plan(a: DaniAnswers, k1 = false) {
      Object.assign(api.state, { ans: JSON.parse(JSON.stringify(a)), k1, done: {}, later: {}, fromAll: false });
      return api.blocks();
    },
    next(a: DaniAnswers, k1: boolean, done: Record<string, boolean>, later: Record<string, boolean>) {
      Object.assign(api.state, { ans: JSON.parse(JSON.stringify(a)), k1, done: { ...done }, later: { ...later }, fromAll: false });
      return api.nextStep(api.blocks())?.id ?? null;
    },
  };
})();

type SigCard = { id: string; st: number; t: string; min: number; goal?: string; hot?: boolean };
const sig = (l: readonly SigCard[]) => Array.from(l, (b) => `${b.id}|${b.st}|${b.t}|${b.min}|${b.goal ?? ""}|${!!b.hot}`);

/** Esperado pela tabela 9.2 + variação da Q11 (spec §9.3). */
function expectedByTable(n: number, q11: Q11): Set<string> {
  const s = new Set(TABLE.filter((r) => r.on[n - 1]).map((r) => r.id));
  s.add("B21");
  if (q11 === "Não quero aparecer") {
    s.delete("B19");
    s.add("B22");
    s.add("B15");
  }
  return s;
}

test("fontes: tabela 9.2 da spec e plano-por-perfil.html dizem o mesmo (35 linhas, mesma ordem)", () => {
  assert.equal(TABLE.length, 35);
  assert.equal(HTML_ROWS.length, 35);
  TABLE.forEach((r, i) => {
    const h = HTML_ROWS[i];
    assert.ok(r.title.startsWith(h.title) || h.title.startsWith(r.title.slice(0, 30)), `${r.id}: “${r.title}” × “${h.title}”`);
    assert.deepEqual(h.on, r.on, r.id);
  });
});

test("catálogo: 39 IDs originais (sem renumerar), fases e títulos do protótipo", () => {
  assert.equal(CARD_IDS.length, 39);
  assert.equal(new Set(CARD_IDS).size, 39);
  for (const id of ["B08", "B17", "B20", "B25", "B27", "B30", "B34"]) assert.ok(!(CARD_IDS as readonly string[]).includes(id), `${id} não existe na entrega`);
  // Fase de cada card = §11 da spec e = a das listas do protótipo.
  for (const id of CARD_IDS) {
    const sec = SPEC.match(new RegExp(`### ${id} — (.+)\\n\\n- \\*\\*Fase:\\*\\* (\\d)`));
    assert.ok(sec, `§11 sem ${id}`);
    assert.equal(CARD_META[id].phase, Number(sec[2]), `fase de ${id}`);
    if (id !== "B16") assert.equal(CARD_META[id].title, sec[1], `título de ${id}`);
    for (const n of [1, 2, 3, 4] as const) for (const [pid, st] of parsePlano(n)) if (pid === id) assert.equal(st, CARD_META[id].phase, `${id} no caminho ${n}`);
  }
  assert.deepEqual([...STAGES], ["Antes de tudo", "Conta e perfil", "Crescimento", "TikTok Shop", "Produto", "Conteúdo", "Métricas", "Rotina", "Meta", "Informações e ferramentas úteis"]);
  // As listas §9.4 são cópia literal das do protótipo.
  for (const n of [1, 2, 3, 4] as const) assert.ok(PROTO.includes(` ${n}:'${PLANO[n]}'`), `PLANO[${n}] literal`);
});

test("motor = blocks() do protótipo em TODAS as combinações de respostas que mudam o plano (com e sem “Cheguei a 1.000”)", () => {
  const opts: Record<string, (string | undefined)[]> = {
    2: ["Sim", "Não"],
    7: ["Sim", "Não", undefined],
    8: ["0 a 999", "1.000 ou mais", undefined],
    9: ["Sim", "Ainda não", "Pedi e não fui aprovada", undefined],
    13: ["Sim", "Ainda não", undefined],
    10: ["Ainda não postei vídeo de produto", "Postei e não vendi", "Já vendi", undefined],
    11: [...Q11_OPTIONS],
    15: ["Sim", "Não", undefined],
  };
  const keys = Object.keys(opts);
  let n = 0;
  const walk = (i: number, acc: Record<string, string>) => {
    if (i === keys.length) {
      const a = { 1: "Ana", 17: ["Beleza"], 19: "Sábado", ...acc };
      for (const k1 of [false, true]) {
        assert.deepEqual(sig(buildDaniPlan(a, k1)), sig(proto.plan(a, k1)), `${JSON.stringify(a)} k1=${k1}`);
        n++;
      }
      return;
    }
    for (const v of opts[keys[i]]) walk(i + 1, v === undefined ? acc : { ...acc, [keys[i]]: v });
  };
  walk(0, {});
  assert.equal(n, 2 * 3 * 3 * 4 * 3 * 4 * 2 * 3 * 2);
});

/* As 20 combinações principais: 10 perfis × Q11. */
const ORDER_DIVERGENCES = new Set<string>();
for (const p of PERFIS) {
  for (const q11 of Q11_OPTIONS) {
    test(`perfil ${p.n} (${p.nome}) · ${q11}: cards, fases, ordem, variações e próxima etapa`, () => {
      const a = profileAnswers(p.n, q11);
      assert.equal(profileOf(a), p.n);
      const plan = buildDaniPlan(a);
      const ids: string[] = plan.map((b) => b.id);
      assert.equal(new Set(ids).size, ids.length, "sem card repetido");
      // Igual ao protótipo (cards, fase, ordem, título, tempo, meta, destaque).
      assert.deepEqual(sig(plan), sig(proto.plan(a)));
      // Incluídos / excluídos contra a tabela 9.2 + §9.3.
      const exp = expectedByTable(p.n, q11);
      const extra = ids.filter((id) => !exp.has(id));
      const missing = [...exp].filter((id) => !ids.includes(id));
      assert.deepEqual(missing, [], "nenhum card da tabela falta");
      assert.deepEqual(extra, p.n === 8 ? ["B13"] : [], "só a divergência registrada (perfil 8 × B13)");
      for (const id of CARD_IDS) if (!ids.includes(id)) assert.ok(!exp.has(id), `${id} excluído também na tabela`);
      // Variações da Q11.
      if (q11 === "Sim, quero aparecer") {
        assert.ok(ids.includes("B19") && ids.includes("B21") && ids.includes("B40") && !ids.includes("B22") && !ids.includes("B15"));
      } else {
        assert.ok(!ids.includes("B19") && ids.includes("B21") && ids.includes("B40") && ids.includes("B22") && ids.includes("B15") && ids.includes("B13"));
      }
      // Fases: cada card na fase da tabela; fases em ordem crescente.
      for (const b of plan) {
        const row = TABLE.find((r) => r.id === b.id);
        if (row) assert.equal(STAGES[b.st].startsWith(row.phase.replace(" úteis", "")), true, `${b.id} na fase ${row.phase}`);
      }
      assert.deepEqual(
        plan.map((b) => b.st),
        [...plan.map((b) => b.st)].sort((x, y) => x - y),
      );
      // Ordem dentro de cada fase × ordem da tabela (anota divergências para conferir abaixo).
      for (const [i, name] of STAGES.entries()) {
        const mine: string[] = plan.filter((b) => b.st === i && TABLE.some((r) => r.id === b.id && r.on[p.n - 1])).map((b) => b.id);
        const theirs = TABLE.filter((r) => r.on[p.n - 1] && mine.includes(r.id)).map((r) => r.id);
        if (mine.join() !== theirs.join()) ORDER_DIVERGENCES.add(`${p.n}:${name}`);
      }
      // Próxima etapa (sem nada feito) = V1, como no protótipo; progresso 0%.
      const none = { done: {}, later: {} };
      assert.equal(nextStep(plan, none, shopOpen(a, false))?.id, "V1");
      assert.equal(proto.next(a, false, {}, {}), "V1");
      assert.equal(progressPct(plan, none), 0);
      // Boas-vindas concluídas → próxima = 1º card que não é meta longa, adiado nem B12 sem Shop.
      const welcome = { V1: true, V2: true, V3: true, PRES: true };
      const nx = nextStep(plan, { done: welcome, later: {} }, shopOpen(a, false));
      assert.equal(nx?.id, proto.next(a, false, welcome, {}));
      assert.equal(progressPct(plan, { done: welcome, later: {} }), Math.round((4 / plan.length) * 100));
      // Meta da semana: só para quem ainda não tem o Shop liberado (perfis 1–3).
      assert.equal(!shopOpen(a, false), p.n <= 3);
    });
  }
}

test("ordem dentro das fases: só as divergências registradas para a Dani (vale o protótipo)", () => {
  assert.deepEqual(
    [...ORDER_DIVERGENCES].sort(),
    [
      ...[1, 2, 3, 5, 6, 7, 8, 9, 10].map((n) => `${n}:TikTok Shop`),
      ...[4, 5, 6, 7, 9, 10].map((n) => `${n}:Produto`),
    ].sort(),
  );
  assert.deepEqual(
    DIVERGENCIAS_DANI.map((d) => d.id),
    ["perfil-8-b13", "ordem-tiktok-shop", "ordem-produto", "cheguei-1000-feitos", "b29-importante"],
  );
});

test("§9.3: Q2 = Não põe a VPN (B01) em “Antes de tudo” em QUALQUER perfil", () => {
  for (const p of PERFIS)
    for (const q11 of Q11_OPTIONS) {
      const plan = buildDaniPlan(profileAnswers(p.n, q11, { 2: "Não" }));
      const b01 = plan.find((b) => b.id === "B01");
      assert.ok(b01 && b01.st === 0, `perfil ${p.n}`);
      assert.deepEqual(plan.slice(0, 5).map((b) => b.id), ["V1", "V2", "V3", "PRES", "B01"]);
      assert.ok(!buildDaniPlan(profileAnswers(p.n, q11, { 2: "Sim" })).some((b) => b.id === "B01"));
    }
});

test("§9.3: Q15 = Sim põe o B14 só nos perfis 1 a 7", () => {
  for (const p of PERFIS)
    for (const q11 of Q11_OPTIONS) {
      const ids = buildDaniPlan(profileAnswers(p.n, q11, { 15: "Sim", "15x": "Escova" })).map((b) => b.id);
      assert.equal(ids.includes("B14"), p.n <= 7, `perfil ${p.n}`);
      assert.ok(!buildDaniPlan(profileAnswers(p.n, q11, { 15: "Não" })).some((b) => b.id === "B14"));
    }
});

test("§9.3: Q8 muda o título do B16 (só comprar abaixo de 1.000); B16 nunca nos perfis 8–10", () => {
  for (const p of PERFIS) {
    const b16 = buildDaniPlan(profileAnswers(p.n, "Sim, quero aparecer")).find((b) => b.id === "B16");
    if (p.n >= 8) assert.equal(b16, undefined);
    else assert.equal(b16?.t, p.n <= 3 ? "Compre o seu produto 📦" : "Comprar ou pedir amostra 📦", `perfil ${p.n}`);
  }
  // “Cheguei a 1.000” libera a amostra.
  assert.equal(buildDaniPlan(profileAnswers(2, "Sim, quero aparecer"), true).find((b) => b.id === "B16")?.t, "Comprar ou pedir amostra 📦");
});

test("§9.3: Q17, Q18, Q19, Q20, Q22, Q5 e o nome não mudam a lista de cards; perfis 9 e 10 iguais", () => {
  for (const p of PERFIS) {
    const base = buildDaniPlan(profileAnswers(p.n, "Sim, quero aparecer")).map((b) => b.id);
    const other = buildDaniPlan(
      profileAnswers(p.n, "Sim, quero aparecer", { 1: "Bia", 17: ["Pet"], 18: "Mais de 6 horas", 19: "Domingo", 20: ["Não sei editar"], 22: "Acima de R$ 10 mil", 5: "Acima de R$ 5.000" }),
    ).map((b) => b.id);
    assert.deepEqual(other, base, `perfil ${p.n}`);
  }
  for (const q11 of Q11_OPTIONS) assert.deepEqual(sig(buildDaniPlan(profileAnswers(9, q11))), sig(buildDaniPlan(profileAnswers(10, q11))));
});

test("§9.3: cards em todo plano; B29 “Importante para você” quando Q10 = Postei e não vendi (protótipo)", () => {
  const always = ["V1", "V2", "V3", "PRES", "B18", "B28", "B41", "B12", "B29", "B23", "B36", "B24", "B26", "B42", "B38", "B31"];
  for (const p of PERFIS) for (const q11 of Q11_OPTIONS) for (const id of always) assert.ok(buildDaniPlan(profileAnswers(p.n, q11)).some((b) => b.id === id), `${id} no perfil ${p.n}`);
  for (const p of PERFIS) assert.equal(buildDaniPlan(profileAnswers(p.n, "Não quero aparecer")).find((b) => b.id === "B29")?.hot, p.n === 8);
});

test("acréscimos: “Cheguei a 1.000” põe B02/B03–B06, B07, B37 na frente; Q9 = Ainda não põe B03; não aprovada põe B02…B09", () => {
  const a2 = profileAnswers(2, "Sim, quero aparecer");
  assert.equal(caminho(a2, true), 2);
  const k1 = buildDaniPlan(a2, true);
  assert.deepEqual(
    k1.filter((b) => b.st === 1 || b.st === 2).map((b) => b.id),
    ["B03", "B04", "B05", "B06", "B07", "B37"],
  );
  assert.ok(k1.some((b) => b.id === "B11"), "vitrine entra no plano");
  const k1sem = buildDaniPlan(profileAnswers(1, "Sim, quero aparecer"), true);
  assert.deepEqual(k1sem.filter((b) => b.st === 1).map((b) => b.id), ["B02", "B04", "B05", "B06"]);
  assert.deepEqual(buildDaniPlan(profileAnswers(4, "Sim, quero aparecer")).filter((b) => b.st === 1).map((b) => b.id), ["B03"]);
  assert.deepEqual(
    buildDaniPlan(profileAnswers(5, "Sim, quero aparecer")).filter((b) => b.st <= 3 && b.st >= 1).map((b) => b.id),
    ["B02", "B04", "B05", "B06", "B07", "B37", "B09", "B10", "B31", "B39"],
  );
  // Com Shop liberado (perfis 4+), o botão não existe e repetir não muda nada.
  assert.ok(shopOpen(profileAnswers(4, "Sim, quero aparecer"), false));
});

test("próxima etapa (protótipo nextStep): metas longas, adiados, B12 sem Shop, fallback e plano concluído", () => {
  const a = profileAnswers(2, "Sim, quero aparecer");
  const plan = buildDaniPlan(a);
  const all = Object.fromEntries(plan.map((b) => [b.id, true]));
  const doneExcept = (...ids: string[]) => Object.fromEntries(plan.filter((b) => !ids.includes(b.id)).map((b) => [b.id, true]));
  const check = (done: Record<string, boolean>, later: Record<string, boolean>, k1 = false) => {
    const mine = nextStep(buildDaniPlan(a, k1), { done, later }, shopOpen(a, k1))?.id ?? null;
    assert.equal(mine, proto.next(a, k1, done, later), JSON.stringify({ done: Object.keys(done).length, later, k1 }));
    return mine;
  };
  assert.equal(check(doneExcept("B07", "B37", "B12"), {}), "B07", "só restam metas e B12 → fallback para o primeiro não feito");
  assert.equal(check(doneExcept("B07", "B37", "B12", "B29"), {}), "B29");
  assert.equal(check(doneExcept("B04", "B05"), { B04: true }), "B05", "adiado não é próxima etapa");
  assert.equal(check(doneExcept("B04"), { B04: true }), "B04", "se só sobrou o adiado, ele volta (fallback)");
  assert.equal(check(doneExcept("B12", "B38"), {}), "B38", "B12 fica para depois sem o Shop");
  const k1Plan = buildDaniPlan(a, true);
  const k1Done = Object.fromEntries(k1Plan.filter((b) => !["B12", "B38"].includes(b.id)).map((b) => [b.id, true]));
  assert.equal(check(k1Done, {}, true), "B12", "com “Cheguei a 1.000” o B12 volta a ser próxima etapa");
  assert.equal(check(all, {}), null, "Você concluiu o plano");
  for (let s = 0; s < 40; s++) {
    const done: Record<string, boolean> = {};
    const later: Record<string, boolean> = {};
    plan.forEach((b, i) => {
      if ((i * 7 + s * 3) % 5 === 0) done[b.id] = true;
      else if ((i * 3 + s) % 4 === 0) later[b.id] = true;
    });
    check(done, later, s % 2 === 1);
  }
  assert.ok(METAS.includes("B07") && METAS.includes("B37"));
});

test("mapa: legenda das linhas, fases vazias escondidas, fase atual e contagem “X de Y”", () => {
  const a = profileAnswers(8, "Sim, quero aparecer");
  const plan = buildDaniPlan(a);
  const p = { done: { V1: 1, V2: 1, V3: 1, PRES: 1, B35: 1 }, later: { B31: 1 } };
  const next = nextStep(plan, p, true);
  assert.equal(next?.id, "B13");
  const phases = phaseViews(plan, p, next);
  assert.deepEqual(phases.map((f) => f.index), [0, 3, 4, 5, 6, 7, 8, 9], "fases 1 e 2 sem cards somem");
  assert.deepEqual(phases.find((f) => f.index === 0), { index: 0, name: "Antes de tudo", cards: plan.filter((b) => b.st === 0), done: 4, complete: true, current: false });
  assert.equal(phases.find((f) => f.current)?.index, 4);
  const row = (id: string) => rowSub(plan.find((b) => b.id === id)!, p);
  assert.equal(row("B35"), "Feito · toque para rever");
  assert.equal(row("B31"), "Para depois");
  assert.equal(row("B29"), "Importante para você");
  assert.equal(row("B36"), "1 vez por semana");
  assert.equal(row("B41"), "30 min");
  assert.equal(phaseViews(plan, { done: Object.fromEntries(plan.map((b) => [b.id, 1])), later: {} }, null).find((f) => f.current)?.index, 9);
  const g = buildDaniPlan(profileAnswers(1, "Sim, quero aparecer"));
  assert.equal(rowSub(g.find((b) => b.id === "B07")!, { done: {}, later: {} }), "Meta: 7 dias");
  assert.equal(rowSub(g.find((b) => b.id === "B37")!, { done: {}, later: {} }), "Todos os dias");
});

test("progresso: concluir/adiar/“Cheguei a 1.000” nunca apagam feito; recalcular o plano não mexe no progresso", () => {
  const answers = { ...profileAnswers(2, "Sim, quero aparecer") } as Record<string, string | string[]>;
  const ctx = (now: string) => ({ answers, now });
  let pr = EMPTY_PROGRESS;
  const step = (r: ReturnType<typeof applyProgressCommand>) => {
    assert.ok(r.ok, JSON.stringify(r));
    pr = r.progress;
  };
  step(applyProgressCommand(pr, { type: "fazer-depois", card: "B04" }, ctx("2026-12-13T10:00:00.000Z")));
  step(applyProgressCommand(pr, { type: "concluir", card: "B04" }, ctx("2026-12-13T10:01:00.000Z")));
  assert.deepEqual(pr.later, {});
  assert.equal(pr.done.B04, "2026-12-13T10:01:00.000Z");
  step(applyProgressCommand(pr, { type: "concluir", card: "B04" }, ctx("2026-12-13T10:02:00.000Z")));
  assert.equal(pr.done.B04, "2026-12-13T10:01:00.000Z", "concluir de novo não troca a data");
  assert.deepEqual(applyProgressCommand(pr, { type: "concluir", card: "B35" }, ctx("x")), { ok: false, code: "card-fora-do-plano" });
  assert.deepEqual(applyProgressCommand(pr, { type: "concluir", card: "PRES" }, ctx("x")), { ok: false, code: "card-fora-do-plano" });
  step(applyProgressCommand(pr, { type: "cheguei-1000" }, ctx("2026-12-13T10:03:00.000Z")));
  assert.equal(pr.k1At, "2026-12-13T10:03:00.000Z");
  assert.deepEqual(Object.keys(pr.done).sort(), ["B04", "B07"], "protótipo: só o B07 vira feito");
  const before = pr;
  step(applyProgressCommand(pr, { type: "cheguei-1000" }, ctx("2026-12-13T10:04:00.000Z")));
  assert.equal(pr, before, "com o Shop liberado, repetir não muda nada");
  assert.deepEqual(
    pr.history.map((h) => `${h.type}:${h.card ?? ""}`),
    ["fazer-depois:B04", "concluiu:B04", "cheguei-1000:"],
  );
  // Recalcular (Mudei de fase, etapa 05) = novo plano a partir das respostas; o progresso é o mesmo objeto.
  const old = buildDaniPlan(answers, true);
  const recalculado = buildDaniPlan({ ...answers, 9: "Sim", 8: "1.000 ou mais", 13: "Ainda não" }, true);
  const diff = planDiff(old, recalculado);
  assert.ok(diff.novos.includes("O que você já sabe fazer?") && diff.saiu.includes("Faça seu cadastro de afiliada"));
  assert.deepEqual(Object.keys(pr.done).sort(), ["B04", "B07"]);
  // Meta do B26 (Mudar minha meta, etapa 05).
  assert.deepEqual(goalOptions(1), ["Ativar o TikTok Shop e chegar a 1.000 seguidores", "Tenho 1.000 seguidores e quero fazer minha primeira venda"]);
  assert.equal(currentGoal(profileAnswers(1, "Sim, quero aparecer"), false, null), "Ativar o TikTok Shop e chegar a 1.000 seguidores");
  assert.equal(currentGoal(profileAnswers(10, "Sim, quero aparecer"), false, null), "Quero escalar mais ainda minhas vendas");
  assert.equal(currentGoal(profileAnswers(10, "Sim, quero aparecer"), false, "inventada"), "Quero escalar mais ainda minhas vendas");
});

test("integração com o quiz da etapa 02: a geração roda o motor no servidor e o mapa só abre depois das boas-vindas", () => {
  const team = { 3: "(11) 90000-0000", 4: "CLT", 5: "Até R$ 1.500", 6: "renda extra", 22: "Nada ainda" };
  const now = "2026-12-13T10:00:00.000Z";
  const ctx = { now, durationSec: () => 600 };
  for (const p of PERFIS)
    for (const q11 of Q11_OPTIONS) {
      const full = { ...profileAnswers(p.n, q11), ...team } as Record<string, string | string[]>;
      if (caminho(full) !== 4 || full[10] !== "Já vendi") delete full[22];
      const input = buildPlanInput(full);
      assert.ok(input, `perfil ${p.n} completo`);
      for (const k of ["3", "4", "5", "6", "22"]) assert.ok(!(k in input.answers), `Q${k} fora do plano`);
      const r = applyDaniCommand(EMPTY_JOURNEY, { type: "gerar", answers: full }, ctx);
      assert.ok(r.ok);
      const s: DaniJourneyState = r.state;
      const plan = buildDaniPlan(full);
      assert.deepEqual(currentPlan(s).map((b) => b.id), plan.map((b) => b.id), "mesmo plano com ou sem as respostas do comercial");
      assert.ok(s.generation.status === "concluida" && s.generation.motor === "dani-motor-1");
      if (s.generation.status === "concluida") assert.deepEqual(s.generation.cards, plan.map((b) => `${b.id}:${b.st}`));
      assert.deepEqual(s.progress.history, [{ at: now, type: "plano-gerado" }]);
      // Determinístico: gerar de novo com as mesmas respostas devolve o MESMO estado.
      const again = applyDaniCommand(s, { type: "gerar", answers: full }, { ...ctx, now: "2026-12-14T00:00:00.000Z" });
      assert.ok(again.ok && again.state === s);
      // Sem os 3 vídeos e a apresentação, nenhum comando do mapa passa.
      assert.ok(!welcomeDone(s));
      for (const cmd of [{ type: "cheguei-1000" as const }, { type: "concluir" as const, card: "B31" as const }, { type: "fazer-depois" as const, card: "B31" as const }])
        assert.deepEqual(applyDaniCommand(s, cmd, ctx), { ok: false, code: "boas-vindas-pendentes" });
      // V1–V3/PRES no mapa só pelo término real e pela publicação.
      assert.deepEqual(Object.keys(effectiveDone(s)), []);
    }
});
