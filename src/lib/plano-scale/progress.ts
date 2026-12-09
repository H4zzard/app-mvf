/**
 * Progresso do plano MVF SCALE. Puro: datas chegam nas ações; o plano atual valida cada ação.
 *
 * - “Já fiz” conclui SÓ aquela tarefa (o bloco termina quando todas as aplicáveis terminam).
 * - “Fazer depois” adia sem concluir e sem XP; a tarefa continua na jornada.
 * - Tarefa bloqueada (Shop não liberado, B28 antes da venda) não pode ser concluída.
 * - Registros nunca são apagados: tarefas que deixam de se aplicar ficam guardadas.
 * - Nenhuma ação aqui dá XP: a tabela de XP real não muda nesta etapa.
 */
import type { TriagemPlanInput } from "../triagem/contract.ts";
import { reviewTaskIds } from "./profile-kit.ts";
import { MILESTONE_TASK } from "./engine.ts";
import { shopUnlockedVia } from "./rules.ts";
import type { ProgressEvent, ScalePlan, ScaleProgress } from "./types.ts";

export type ProgressAction =
  | { type: "concluir"; taskId: string; at: string }
  | { type: "adiar"; taskId: string; at: string }
  | { type: "reabrir"; taskId: string; at: string }
  | { type: "marco_mil_seguidores"; at: string };

export type ProgressResult = { ok: true; progress: ScaleProgress } | { ok: false; reason: string };

function push(p: ScaleProgress, e: Omit<ProgressEvent, "seq">): ProgressEvent[] {
  return [...p.events, { seq: p.events.length + 1, ...e }];
}

export function applyProgress(plan: ScalePlan, p: ScaleProgress, action: ProgressAction): ProgressResult {
  if (action.type === "marco_mil_seguidores") return { ok: true, progress: reachThousandFollowers(p, action.at) };
  const task = plan.tasks[action.taskId];
  if (!task) return { ok: false, reason: "Esta tarefa não faz parte do seu plano atual." };
  if (action.type === "concluir") {
    if (task.state === "concluida") return { ok: true, progress: p };
    if (task.state === "bloqueada") return { ok: false, reason: "Tarefa bloqueada: conclua o que falta antes." };
    if (task.state === "aguardando_resultado") return { ok: false, reason: "Esta tarefa ainda está aguardando o passo anterior." };
    // A confirmação dos 1.000 seguidores registra o marco junto.
    let next: ScaleProgress = {
      ...p,
      tasks: { ...p.tasks, [action.taskId]: { status: "concluida", at: action.at, source: "aluna" } },
      events: push(p, { at: action.at, type: "concluir", taskId: action.taskId }),
    };
    if (task.milestone === "mil_seguidores") next = reachThousandFollowers(next, action.at);
    return { ok: true, progress: next };
  }
  if (action.type === "adiar") {
    if (task.state === "concluida") return { ok: false, reason: "Tarefa já concluída." };
    if (task.state === "bloqueada") return { ok: false, reason: "Tarefa bloqueada." };
    return {
      ok: true,
      progress: { ...p, tasks: { ...p.tasks, [action.taskId]: { status: "adiada", at: action.at, source: "aluna" } }, events: push(p, { at: action.at, type: "adiar", taskId: action.taskId }) },
    };
  }
  // reabrir (desfazer conclusão ou adiamento)
  if (!p.tasks[action.taskId]) return { ok: true, progress: p };
  const rest = { ...p.tasks };
  delete rest[action.taskId];
  return { ok: true, progress: { ...p, tasks: rest, events: push(p, { at: action.at, type: "reabrir", taskId: action.taskId }) } };
}

/**
 * “Está certo” na conferência (B03): conclui as tarefas canônicas daquele item (ex.: a foto da
 * variante atual). Tudo ou nada: se uma não puder ser concluída, nada muda.
 */
export function concludeMany(plan: ScalePlan, p: ScaleProgress, taskIds: readonly string[], at: string): ProgressResult {
  let next = p;
  for (const taskId of taskIds) {
    const r = applyProgress(plan, next, { type: "concluir", taskId, at });
    if (!r.ok) return r;
    next = r.progress;
  }
  return { ok: true, progress: next };
}

/**
 * “Cheguei a 1.000 seguidores”: registra o marco (libera a Etapa 3 e tira o crescimento da
 * jornada ativa). NÃO conclui cadastro, vitrine nem carrinho e NÃO altera a situação de afiliada.
 * Idempotente: o primeiro registro vale.
 */
export function reachThousandFollowers(p: ScaleProgress, at: string): ScaleProgress {
  if (p.milestones.milSeguidores) return p;
  return { ...p, milestones: { milSeguidores: at }, events: push(p, { at, type: "marco_mil_seguidores" }) };
}

/** Início da etapa de crescimento (para o B08). Só quando o Shop não está liberado; nunca reescreve. */
export function startGrowthIfNeeded(p: ScaleProgress, input: TriagemPlanInput, at: string): ScaleProgress {
  if (p.growthStartedAt || shopUnlockedVia(input, p.milestones.milSeguidores)) return p;
  return { ...p, growthStartedAt: at, events: push(p, { at, type: "inicio_crescimento" }) };
}

/**
 * Reconhece o que a aluna MARCOU na estruturação da conta durante a triagem (Etapa 01) — fonte
 * única dessas respostas. “Concluído” lá (Já fiz / Está certo, com nome e @ válidos) conclui as
 * tarefas da VARIANTE atual. Campo preenchido sozinho, ou só passar pela tela, não conclui nada.
 * Nunca sobrescreve um registro existente.
 */
export function seedFromTriagem(p: ScaleProgress, input: TriagemPlanInput, at: string): ScaleProgress {
  const ids: string[] = [];
  const ai = input.perfil.modo === "ia_100";
  const s = input.estruturaConta;
  if (s.foto === "concluido") ids.push(...reviewTaskIds("foto", ai));
  // Nome e @ separados (p. 8): cada confirmação conclui só a sua tarefa.
  if (s.nomeConfirmado || s.nomeArroba === "concluido") ids.push(...reviewTaskIds("nome", ai));
  if (s.arrobaConfirmado || s.nomeArroba === "concluido") ids.push(...reviewTaskIds("arroba", ai));
  if (s.bio === "concluido") ids.push(...reviewTaskIds("bio", ai));
  let next = p;
  for (const id of ids) {
    if (next.tasks[id]) continue;
    next = {
      ...next,
      tasks: { ...next.tasks, [id]: { status: "concluida", at, source: "triagem" } },
      events: push(next, { at, type: "semente_triagem", taskId: id }),
    };
  }
  return next;
}

export { MILESTONE_TASK };
