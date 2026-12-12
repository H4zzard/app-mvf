import { test } from "node:test";
import assert from "node:assert/strict";
import { daniGestaoSummary } from "./gestao.ts";
import { journeyFromRow } from "./db-store.ts";
import { buildPlanInput, currentPlan, EMPTY_JOURNEY, type DaniJourneyState } from "./registro.ts";
import { profileAnswers } from "./perfis.ts";
import { nextStep, progressPct } from "./motor.ts";
import { TEAM_ONLY_IDS } from "./quiz.ts";

const TEAM = { 3: "(11) 90000-0000", 4: "CLT", 5: "Até R$ 1.500", 6: "renda extra (exemplo)", 22: "Ainda não ganho" };

function generated(): DaniJourneyState {
  const answers = { ...profileAnswers(2, "Sim, quero aparecer"), ...TEAM };
  const planInput = buildPlanInput(answers)!;
  return {
    ...EMPTY_JOURNEY,
    answers,
    revision: 7,
    generation: { status: "concluida", at: "2026-12-12T10:00:00.000Z", caminho: planInput.caminho, fases: 1, recalculadoEm: "2026-12-12T11:00:00.000Z" },
    planInput,
    videos: { V2: { watchedAt: "2026-12-12T10:05:00.000Z" } },
    progress: { done: { B03: "2026-12-12T10:10:00.000Z" }, auto: { B04: "2026-12-12T10:11:00.000Z" }, later: { B05: "2026-12-12T10:12:00.000Z" }, k1At: null, history: [{ at: "2026-12-12T10:10:00.000Z", type: "concluiu", card: "B03" }] },
  };
}

test("sem jornada nova: null (a Gestão diz que a conta não começou)", () => {
  assert.equal(daniGestaoSummary(EMPTY_JOURNEY, false), null);
  assert.equal(daniGestaoSummary(journeyFromRow({ journey: null, team: null }), true), null);
});

test("resumo usa o MESMO motor do mapa (cards, %, próxima etapa) e separa as respostas comerciais", () => {
  const s = generated();
  const r = daniGestaoSummary(s, false)!;
  const list = currentPlan(s);
  const done = { B03: "x", B04: "x", V2: "x" };
  assert.equal(r.plan!.total, list.length);
  assert.equal(r.plan!.done, 3, "Já fiz + conclusão automática do B03 + vídeo assistido");
  assert.equal(r.plan!.percent, progressPct(list, { done, later: s.progress.later }));
  assert.equal(r.plan!.next, nextStep(list, { done, later: s.progress.later }, false)?.t ?? null);
  assert.equal(r.plan!.later, 1);
  assert.equal(r.plan!.phaseChanges, 1);
  assert.equal(r.teamAnswers, null);
  for (const row of r.planAnswers) assert.ok(!TEAM_ONLY_IDS.includes(row.id), `Q${row.id} comercial fora das respostas do plano`);
  assert.deepEqual(r.videos.map((v) => !!v.watchedAt), [false, true, false]);
  assert.equal(r.presentation, "nao-iniciada");
  assert.equal(r.welcomeDone, false);
  const withTeam = daniGestaoSummary(s, true)!;
  assert.deepEqual(withTeam.teamAnswers!.map((x) => x.id).sort((a, b) => a - b), [3, 4, 5, 6, 22]);
});

test("quiz em andamento: sem plano, respostas parciais visíveis", () => {
  const r = daniGestaoSummary({ ...EMPTY_JOURNEY, answers: { 1: "Ana", 2: "Sim" }, revision: 2 }, false)!;
  assert.equal(r.quizOnly, true);
  assert.equal(r.plan, null);
  assert.deepEqual(r.planAnswers.map((x) => x.id), [1, 2]);
});
