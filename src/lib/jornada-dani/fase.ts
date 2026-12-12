/**
 * Tela “Mudei de fase” (spec §8; protótipo `renderFase` + ações `fasepick`/`fasesave`/`fasevolta`) — PURO.
 * Cópia do HTML do protótipo (há teste comparando com o `renderFase` original em sandbox).
 *
 * As perguntas são as do quiz (`QS`, mesmas regras de exibição) filtradas pelos ids da tela; as
 * respostas atuais já vêm marcadas. O recálculo em si é do registro (`applyPhaseChange`, no servidor).
 */
import { DANI_ICONS, type DaniIconName } from "../design/dani-icons.ts";
import { PHASE_QUESTION_IDS, planDiff, type DaniPlanCard } from "./motor.ts";
import { visible, type DaniAnswers } from "./quiz.ts";

const ic = (n: DaniIconName, s = 22) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true">${DANI_ICONS[n]}</svg>`;
const esc = (t: unknown) => String(t || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] as string);

/** Resultado do recálculo: títulos que entraram e saíram (protótipo `state.faseRes`). */
export interface FaseResult {
  novos: string[];
  saiu: string[];
}

/** Perguntas que a tela mostra para estas respostas (protótipo: `visible().filter(q=>ids.includes(q.id))`). */
export const faseQuestions = (a: DaniAnswers) => visible(a).filter((q) => PHASE_QUESTION_IDS.includes(q.id));

/** Resultado como o protótipo monta (títulos dos cards, na ordem do plano). */
export const faseResult = (before: readonly DaniPlanCard[], after: readonly DaniPlanCard[]): FaseResult => planDiff(before, after);

/** `renderFase()` do protótipo: tela de perguntas (`res` nulo) ou de resultado. */
export function faseHtml(a: DaniAnswers, res: FaseResult | null): string {
  if (res) {
    return `<div class="head"><div><div class="eyebrow">Mudei de fase</div><h1>Plano recalculado ✅</h1></div></div>
    ${res.novos.length ? `<div class="block"><h3>Entraram no seu plano</h3><ul class="dont">${res.novos.map((t) => `<li>✅ ${esc(t)}</li>`).join("")}</ul></div>` : ""}
    ${res.saiu.length ? `<div class="block"><h3>Saíram do seu plano</h3><ul class="dont">${res.saiu.map((t) => `<li>${esc(t)}</li>`).join("")}</ul></div>` : ""}
    ${!res.novos.length && !res.saiu.length ? '<p class="small">Nenhum card mudou. O seu plano já está certo para o seu momento.</p>' : ""}
    <p class="small muted">Tudo o que você já marcou como feito continua marcado.</p>
    <button class="btn" data-act="fasevolta" style="margin-top:14px">Ver meu plano</button>`;
  }
  const qs = faseQuestions(a);
  return `<div class="head"><div><div class="eyebrow">Meu plano</div><h1>Mudei de fase 🔄</h1></div></div>
    <div class="why" style="margin:0 0 14px">${ic("heart", 20)}<div class="small"><b>O que é isso?</b> O seu plano foi feito com as suas respostas. Quando a sua situação muda, responda de novo só estas perguntas. O app recalcula o plano, acrescenta os cards do seu novo momento e mantém tudo o que você já marcou como feito.</div></div>
    ${qs
      .map((q) => {
        const v = a[q.id];
        return `<div class="block"><h3>${esc(q.t)}</h3>${q.h ? `<p class="small muted">${esc(q.h)}</p>` : ""}<div class="opts ${q.type === "many" ? "many" : ""}" style="margin-top:10px">${(q.o ?? [])
          .map((o) => {
            const on = q.type === "many" ? ((v as readonly string[] | undefined) || []).includes(o) : v === o;
            return `<button class="opt ${on ? "on" : ""}" data-act="fasepick" data-q="${q.id}" data-v="${o}" aria-pressed="${on}"><span class="mrk">${ic("check", 14)}</span><span>${o}</span></button>`;
          })
          .join("")}</div></div>`;
      })
      .join("")}
    <button class="btn" data-act="fasesave" style="margin-top:14px">Recalcular meu plano</button>
    <button class="btn ghost" data-act="fasevolta" style="margin-top:10px">Cancelar</button>`;
}

/** Respostas da tela (só as perguntas da situação) a partir das respostas guardadas da aluna. */
export function faseAnswersOf(a: Readonly<Record<string, string | readonly string[] | undefined>>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const id of PHASE_QUESTION_IDS) if (typeof a[id] === "string") out[id] = a[id] as string;
  return out;
}
