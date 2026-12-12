/**
 * Jornada da Dani na Gestão real (etapa 06, D189) — PURO. Resume o estado validado (`journeyFromRow`) para
 * a tela da equipe usando o MESMO motor do mapa (plano, % e próxima etapa). Nenhuma regra nova: só leitura.
 * Respostas comerciais (Q3–Q6/Q22) ficam fora de `planAnswers`; só aparecem em `teamAnswers` quando o
 * banco as devolveu (admin + pedido explícito, auditado).
 */
import { NOMES, nextStep, progressPct, shopOpen } from "./motor.ts";
import { QS, TEAM_ONLY_IDS, visible } from "./quiz.ts";
import { currentPlan, effectiveDone, welcomeDone, type DaniHistoryEntry, type DaniJourneyState } from "./registro.ts";
import { SLOTS, type VideoSlot } from "./boas-vindas.ts";

export interface DaniAnswerRow {
  id: number;
  question: string;
  answer: string;
}

export interface DaniGestaoSummary {
  /** Quiz ainda em andamento (sem plano gerado). */
  quizOnly: boolean;
  planAnswers: DaniAnswerRow[];
  teamAnswers: DaniAnswerRow[] | null;
  plan: {
    caminho: string;
    generatedAt: string;
    phaseChanges: number;
    recalculatedAt: string | null;
    total: number;
    done: number;
    later: number;
    percent: number;
    next: string | null;
    k1At: string | null;
  } | null;
  videos: { slot: VideoSlot; watchedAt: string | null }[];
  presentation: "publicada" | "rascunho" | "nao-iniciada";
  welcomeDone: boolean;
  history: DaniHistoryEntry[];
  revision: number;
}

const fmt = (v: string | readonly string[] | undefined) => (Array.isArray(v) ? v.join(", ") : typeof v === "string" ? v : "");

function rows(state: DaniJourneyState, team: boolean): DaniAnswerRow[] {
  const qs = team ? QS.filter((q) => TEAM_ONLY_IDS.includes(q.id)) : visible(state.answers).filter((q) => !TEAM_ONLY_IDS.includes(q.id));
  return qs.filter((q) => fmt(state.answers[q.id]) !== "").map((q) => ({ id: q.id, question: q.t, answer: fmt(state.answers[q.id]) }));
}

/** `null` = conta sem jornada nova (nunca abriu o quiz da Dani). */
export function daniGestaoSummary(state: DaniJourneyState, teamIncluded: boolean, historyMax = 20): DaniGestaoSummary | null {
  if (!state.revision) return null;
  const list = currentPlan(state);
  const done = effectiveDone(state);
  const mp = { done, later: state.progress.later };
  const gen = state.generation;
  const next = gen.status === "concluida" ? nextStep(list, mp, shopOpen(state.planInput?.answers ?? {}, !!state.progress.k1At)) : null;
  return {
    quizOnly: gen.status !== "concluida",
    planAnswers: rows(state, false),
    teamAnswers: teamIncluded ? rows(state, true) : null,
    plan:
      gen.status === "concluida"
        ? {
            caminho: NOMES[gen.caminho],
            generatedAt: gen.at,
            phaseChanges: gen.fases ?? 0,
            recalculatedAt: gen.recalculadoEm ?? null,
            total: list.length,
            done: list.filter((c) => done[c.id]).length,
            later: list.filter((c) => !done[c.id] && state.progress.later[c.id]).length,
            percent: progressPct(list, mp),
            next: next?.t ?? null,
            k1At: state.progress.k1At,
          }
        : null,
    videos: SLOTS.map((slot) => ({ slot, watchedAt: state.videos[slot]?.watchedAt ?? null })),
    presentation: state.presentation.publishedAt ? "publicada" : state.presentation.draft ? "rascunho" : "nao-iniciada",
    welcomeDone: welcomeDone(state),
    history: state.progress.history.slice(-historyMax).reverse(),
    revision: state.revision,
  };
}

/** Rótulos do histórico para a equipe. */
export const HISTORY_LABEL: Record<DaniHistoryEntry["type"], string> = {
  "plano-gerado": "Plano gerado",
  concluiu: "Concluiu",
  "fazer-depois": "Fazer depois",
  "cheguei-1000": "Cheguei a 1.000",
  "desfez-1000": "Desfez “Cheguei a 1.000”",
  "mudou-fase": "Mudou de fase",
  "mudou-meta": "Mudou a meta",
  conferencia: "Conferência do B03",
};
