/**
 * Resumo do plano MVF SCALE para a página Início (Etapa 05). Puro: sem React, sem `Date`.
 *
 * NÃO calcula nada que o motor já calcula: próxima ação, progresso e nível vêm de `ScalePlan`;
 * meta diária vem do espaço de trabalho (B23); rotina vem dos textos do B23 já resolvidos pelo
 * motor (pergunta 19 e variante 100% IA). O Início e o mapa usam a MESMA função de porcentagem.
 */
import { THIRTY_DAY_TABLE, getBlock } from "./catalog.ts";
import { multiply } from "./multiplication.ts";
import type { TriagemPlanInput } from "../triagem/contract.ts";
import type { BlockId, ScalePlan, StageNumber } from "./types.ts";
import type { ScaleWorkspace } from "./workspace.ts";

export const SCALE_PLAN_PATH = "/meu-plano/scale";

/** Porcentagem do progresso (fonte única para o mapa e para o Início). */
export function progressPercent(plan: Pick<ScalePlan, "progress">): number {
  const { done, total } = plan.progress;
  return total ? Math.round((done / total) * 100) : 0;
}

/** Link direto para uma tarefa do plano (o mapa abre o bloco e rola até a tarefa). */
export const taskHref = (taskId: string) => `${SCALE_PLAN_PATH}?tarefa=${encodeURIComponent(taskId)}`;
export const blockHref = (blockId: BlockId) => `${SCALE_PLAN_PATH}?bloco=${blockId}`;

export type HomeNext =
  | { kind: "tarefa"; taskId: string; text: string; blockId: BlockId; blockTitle: string; stage: StageNumber; stageTitle: string; href: string }
  | { kind: "retomar_adiadas"; count: number; href: string }
  | { kind: "aguardando"; reason: string }
  | { kind: "concluido" };

export interface HomeRoutineLine {
  id: "manha" | "producao" | "noite";
  label: string;
  text: string;
}

export interface ScaleHomeSummary {
  name: string;
  next: HomeNext;
  progress: ScalePlan["progress"] & { percent: number };
  level: ScalePlan["level"];
  /** Meta diária escolhida na calculadora (B23). null = ainda não escolheu (nada inventado). */
  goal: { perDay: number; weekly: number } | null;
  routine: HomeRoutineLine[];
  /** Meta de 30 dias (pergunta 21), só o rótulo: as 4 semanas ficam no B26. */
  thirtyDayGoal: string;
}

const blockItemText = (plan: ScalePlan, blockId: BlockId, key: string): string | null => {
  for (const st of plan.stages) {
    for (const b of st.blocks) {
      if (b.blockId !== blockId) continue;
      const it = b.items.find((i) => i.key === key);
      if (it) return it.text;
    }
  }
  return null;
};

export function scaleHomeSummary(plan: ScalePlan, input: TriagemPlanInput, ws: ScaleWorkspace): ScaleHomeSummary {
  const n = plan.nextAction;
  let next: HomeNext;
  if (n.kind === "tarefa") {
    const stage = plan.stages.find((s) => s.number === n.stage);
    next = {
      kind: "tarefa",
      taskId: n.taskId,
      text: plan.tasks[n.taskId].text,
      blockId: n.blockId,
      blockTitle: getBlock(n.blockId).title,
      stage: n.stage,
      stageTitle: stage?.title ?? "",
      href: taskHref(n.taskId),
    };
  } else if (n.kind === "retomar_adiadas") next = { kind: "retomar_adiadas", count: n.taskIds.length, href: taskHref(n.taskIds[0]) };
  else next = n;

  const ai = input.perfil.modo === "ia_100";
  const routine: HomeRoutineLine[] = [];
  const morning = blockItemText(plan, "B23", "manha");
  if (morning) routine.push({ id: "manha", label: "Manhã", text: morning });
  const week = blockItemText(plan, "B23", "semana");
  const aiWeek = ai ? blockItemText(plan, "B23", "semana-ia") : null;
  if (week) routine.push({ id: "producao", label: "Dia de produção", text: aiWeek ? `${week} ${aiWeek}` : week });
  const night = blockItemText(plan, "B23", "noite");
  if (night) routine.push({ id: "noite", label: "Noite", text: night });

  const perDay = ws.multiplication.perDay;
  return {
    name: plan.name,
    next,
    progress: { ...plan.progress, percent: progressPercent(plan) },
    level: plan.level,
    goal: perDay === null ? null : { perDay, weekly: multiply(perDay).weeklyGoal },
    routine,
    thirtyDayGoal: THIRTY_DAY_TABLE.rows[input.meta30Dias][0],
  };
}

/**
 * Destino de um link para o mapa (`?tarefa=` ou `?bloco=`). Só abre o que existe no plano ATUAL;
 * tarefa bloqueada não é aberta como ação (abre só o mapa). Nada de redirecionamento externo.
 */
export function resolvePlanTarget(plan: ScalePlan, params: { tarefa: string | null; bloco: string | null }): { blockId: BlockId; taskId?: string } | null {
  if (params.tarefa) {
    const t = plan.tasks[params.tarefa];
    if (!t || t.state === "bloqueada") return null;
    const shown = plan.stages.some((s) => s.blocks.some((b) => b.blockId === t.blockId));
    return shown ? { blockId: t.blockId, taskId: params.tarefa } : null;
  }
  if (params.bloco) {
    const id = params.bloco as BlockId;
    return plan.stages.some((s) => s.blocks.some((b) => b.blockId === id)) ? { blockId: id } : null;
  }
  return null;
}
