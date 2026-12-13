"use server";
/**
 * Jornada da Dani (D185). Cada chamada REAUTORIZA no servidor (`getDaniContext`: sessão, acesso ativo,
 * portão SCALE e migration `dani_*`). O navegador manda só intenção (respostas, id do vídeo, texto);
 * nunca plano, data, revisão de outra conta ou “assistido”. Falha fechada e sem detalhe técnico.
 */
import { getAulasView, resolveLessonPlayback } from "@/lib/aulas-r2/server";
import { DANI_PRIVACY_NOTICE, WELCOME_VIDEO_LESSONS } from "@/config/jornada-dani";
import { SLOTS, type VideoSlot } from "@/lib/jornada-dani/boas-vindas";
import { ackDaniPrivacy, loadDaniState, runDaniCommand } from "@/lib/jornada-dani/db-store";
import { applyContext, getDaniContext } from "@/lib/jornada-dani/server";
import { cardsFor, cardsOtherK1, type DaniCardSet } from "@/lib/jornada-dani/cards-data";
import { parseAnswers } from "@/lib/jornada-dani/quiz";
import { effectiveCardOverlayForViewer } from "@/lib/gestao-conteudo/published";
import {
  applyDaniCommand,
  applyPhaseChange,
  EMPTY_JOURNEY,
  EMPTY_PROGRESS,
  hasPrivacyAck,
  parseClientCommand,
  parseEpoch,
  REJECTION_MESSAGE,
  type DaniJourneyState,
} from "@/lib/jornada-dani/registro";

export type DaniActionResult = { ok: true; state: DaniJourneyState } | { ok: false; message: string };

const UNAVAILABLE = { ok: false as const, message: "A jornada não está disponível para a sua conta." };
const FAILED = { ok: false as const, message: REJECTION_MESSAGE.indisponivel };
/** Conta real sem a ciência do aviso de dados (desta versão): nada da jornada é gravado (D190). */
const NEEDS_NOTICE = { ok: false as const, message: REJECTION_MESSAGE.aviso };
const noticePending = (ctx: { mode: string; state: DaniJourneyState }) => ctx.mode === "persistido" && !hasPrivacyAck(ctx.state, DANI_PRIVACY_NOTICE.version);
/**
 * Aba aberta antes de um reinício feito pela equipe (D196): recusa com a mensagem certa ANTES de qualquer outra
 * regra (senão a aba antiga leria “confirme o aviso”, porque o reinício também limpa a ciência). Nada é gravado em
 * nenhum dos casos; `runDaniCommand` repete a conferência dentro da gravação.
 */
const RESTARTED = { ok: false as const, message: REJECTION_MESSAGE.reiniciada };
const staleEpoch = (ctx: { mode: string; state: DaniJourneyState }, epoch: unknown) => ctx.mode === "persistido" && ctx.state.resets !== parseEpoch(epoch);

/** Persistido: aplica e grava. Memória (só dev): só valida e devolve, sem gravar nada. */
async function run(raw: unknown, epoch: unknown): Promise<DaniActionResult> {
  try {
    const cmd = parseClientCommand(raw);
    if (!cmd) return { ok: false, message: REJECTION_MESSAGE.invalido };
    const ctx = await getDaniContext();
    if (!ctx) return UNAVAILABLE;
    if (staleEpoch(ctx, epoch)) return RESTARTED;
    if (noticePending(ctx)) return NEEDS_NOTICE;
    if (ctx.mode === "memoria") {
      // Desenvolvimento: só a geração passa pelo servidor (validação + entrada do motor); nada é gravado.
      if (cmd.type !== "gerar") return UNAVAILABLE;
      const r = applyDaniCommand(EMPTY_JOURNEY, cmd, applyContext());
      return r.ok ? { ok: true, state: r.state } : { ok: false, message: REJECTION_MESSAGE[r.code] };
    }
    const r = await runDaniCommand(ctx.rpc, ctx.userId, cmd, () => applyContext(ctx.test), parseEpoch(epoch));
    return r.ok ? { ok: true, state: r.state } : { ok: false, message: REJECTION_MESSAGE[r.code] };
  } catch {
    console.error("[jornada] falha ao gravar");
    return FAILED;
  }
}

export async function saveQuizProgress(answers: unknown, cursor: unknown, epoch?: unknown): Promise<DaniActionResult> {
  return run({ type: "salvar-respostas", answers, cursor }, epoch);
}

/**
 * Geração do plano: valida TODAS as respostas no servidor e roda o MOTOR (`motor.ts`); sem plano válido
 * não há “plano pronto”. `simular` só vale na memória do desenvolvimento (testar a espera em 95% e o erro).
 */
export async function generatePlan(answers: unknown, simular?: unknown, epoch?: unknown): Promise<DaniActionResult> {
  const ctx = await getDaniContext().catch(() => null);
  if (ctx?.mode === "memoria") {
    if (simular === "demora") await new Promise((r) => setTimeout(r, 9000));
    if (simular === "erro") return FAILED;
  }
  return run({ type: "gerar", answers }, epoch);
}

export async function markVideoEnded(slot: unknown, epoch?: unknown): Promise<DaniActionResult> {
  return run({ type: "video-terminou", slot }, epoch);
}

/**
 * Progresso do mapa (“Cheguei a 1.000”; “concluir”/“fazer-depois” para o card da etapa 04). Só na conta
 * real: o servidor confere que as boas-vindas terminaram e que o card é do plano atual. A prévia local
 * do desenvolvimento aplica o mesmo redutor só na memória da tela.
 */
export async function updatePlanProgress(raw: unknown, epoch?: unknown): Promise<DaniActionResult> {
  const t = raw && typeof raw === "object" ? (raw as { type?: unknown }).type : null;
  if (t !== "cheguei-1000" && t !== "concluir" && t !== "fazer-depois") return { ok: false, message: REJECTION_MESSAGE.invalido };
  return run(raw, epoch);
}

/**
 * Ferramentas dos cards (etapa 05, D188; Anexo A.1). Só na conta real: o servidor valida a ação, confere
 * o card na versão da aluna e aplica a regra (conferência do B03, B07, meta). Recusa devolve o estado
 * mais recente do banco para a tela se acertar (ex.: campo alterado em outro aparelho).
 * A prévia local do desenvolvimento aplica o mesmo redutor só na memória da tela.
 */
export async function updateTools(action: unknown, epoch?: unknown): Promise<DaniActionResult & { state?: DaniJourneyState }> {
  try {
    const cmd = parseClientCommand({ type: "ferramenta", action });
    if (!cmd) return { ok: false, message: REJECTION_MESSAGE.invalido };
    const ctx = await getDaniContext();
    if (!ctx || ctx.mode !== "persistido") return UNAVAILABLE;
    if (staleEpoch(ctx, epoch)) return RESTARTED;
    if (noticePending(ctx)) return NEEDS_NOTICE;
    const r = await runDaniCommand(ctx.rpc, ctx.userId, cmd, () => applyContext(ctx.test), parseEpoch(epoch));
    if (r.ok) return { ok: true, state: r.state };
    if (r.code === "reiniciada") return { ok: false, message: REJECTION_MESSAGE.reiniciada };
    return { ok: false, message: REJECTION_MESSAGE[r.code], state: await loadDaniState(ctx.rpc, ctx.userId) };
  } catch {
    console.error("[jornada] falha ao gravar ferramenta");
    return FAILED;
  }
}

export type PhaseActionResult =
  | { ok: true; state: DaniJourneyState | null; answers: Record<string, string | string[]>; full: Record<string, string | string[]>; cards: DaniCardSet; cardsOther: DaniCardSet }
  | { ok: false; message: string };

/**
 * “Mudei de fase” (spec §8): só as perguntas da situação; o servidor refaz o plano pelo MOTOR e devolve
 * os cards na versão das novas respostas. Nunca apaga progresso. Conta real: grava (com data de cada
 * resposta). Prévia local (`memoria`, só desenvolvimento): recebe as respostas do perfil da prévia,
 * aplica a MESMA regra e não grava nada.
 */
export async function changePhase(changes: unknown, preview?: unknown, epoch?: unknown): Promise<PhaseActionResult> {
  try {
    const cmd = parseClientCommand({ type: "mudei-de-fase", answers: changes });
    if (!cmd || cmd.type !== "mudei-de-fase") return { ok: false, message: REJECTION_MESSAGE.invalido };
    const ctx = await getDaniContext();
    if (!ctx) return UNAVAILABLE;
    if (staleEpoch(ctx, epoch)) return RESTARTED;
    if (noticePending(ctx)) return NEEDS_NOTICE;
    if (ctx.mode === "memoria") {
      const p = preview && typeof preview === "object" ? (preview as { answers?: unknown; k1?: unknown }) : null;
      const full = p ? parseAnswers(p.answers) : null;
      if (!full) return { ok: false, message: REJECTION_MESSAGE.invalido };
      const k1 = p?.k1 === true;
      const base = {
        answers: full,
        answeredAt: {},
        planInput: { quizVersion: EMPTY_JOURNEY.quizVersion, caminho: 1 as const, answers: full },
        generation: { status: "concluida" as const, at: applyContext().now, caminho: 1 as const },
        progress: { ...EMPTY_PROGRESS, k1At: k1 ? applyContext().now : null },
      };
      const r = applyPhaseChange(base, cmd.answers, applyContext().now);
      if (!r.ok) return { ok: false, message: REJECTION_MESSAGE[r.code] };
      const a = r.planInput.answers;
      return { ok: true, state: null, answers: a, full: r.answers, cards: cardsFor(a, k1), cardsOther: cardsOtherK1(a, k1) };
    }
    const r = await runDaniCommand(ctx.rpc, ctx.userId, cmd, () => applyContext(ctx.test), parseEpoch(epoch));
    if (!r.ok) return { ok: false, message: REJECTION_MESSAGE[r.code] };
    const a = r.state.planInput?.answers ?? {};
    const k1 = !!r.state.progress.k1At;
    const overlay = await effectiveCardOverlayForViewer();
    return { ok: true, state: r.state, answers: a, full: r.state.answers, cards: cardsFor(a, k1, overlay), cardsOther: cardsOtherK1(a, k1, overlay) };
  } catch {
    console.error("[jornada] falha ao recalcular o plano");
    return FAILED;
  }
}

/**
 * D196 · Atalhos do MODO DE TESTE (só conta autorizada pela equipe; o servidor confere a autorização em
 * `getDaniContext` a cada chamada). Registram o PULO com a hora do servidor — nunca “assistido”, nunca
 * “publicado” — e deixam de valer quando o modo de teste é desligado.
 */
export async function skipWelcomeVideoForTest(slot: unknown, epoch?: unknown): Promise<DaniActionResult> {
  const ctx = await getDaniContext().catch(() => null);
  if (!ctx || ctx.mode !== "persistido" || !ctx.test) return { ok: false, message: REJECTION_MESSAGE["so-teste"] };
  return run({ type: "video-pulado-teste", slot }, epoch);
}

export async function skipPresentationForTest(epoch?: unknown): Promise<DaniActionResult> {
  const ctx = await getDaniContext().catch(() => null);
  if (!ctx || ctx.mode !== "persistido" || !ctx.test) return { ok: false, message: REJECTION_MESSAGE["so-teste"] };
  return run({ type: "apresentacao-pulada-teste" }, epoch);
}

export async function savePresentationDraft(text: unknown, epoch?: unknown): Promise<DaniActionResult> {
  return run({ type: "rascunho-apresentacao", text }, epoch);
}

export type WelcomeVideoResult =
  | { ok: true; url: string; state: DaniJourneyState | null }
  | { ok: false; code: "pendente" | "indisponivel"; message: string };

/** URL assinada do vídeo da tela (aula oficial do R2), reconferindo sessão, acesso e portão das aulas. */
export async function requestWelcomeVideo(slot: unknown, epoch?: unknown): Promise<WelcomeVideoResult> {
  const fail = { ok: false as const, code: "indisponivel" as const, message: "O vídeo não carregou. Tente de novo." };
  try {
    if (typeof slot !== "string" || !(SLOTS as readonly string[]).includes(slot)) return fail;
    const ctx = await getDaniContext();
    if (!ctx) return fail;
    if (staleEpoch(ctx, epoch)) return { ok: false, code: "indisponivel", message: REJECTION_MESSAGE.reiniciada };
    if (noticePending(ctx)) return { ok: false, code: "indisponivel", message: REJECTION_MESSAGE.aviso };
    const lesson = WELCOME_VIDEO_LESSONS[slot as VideoSlot];
    if (!lesson) return { ok: false, code: "pendente", message: "Vídeo ainda não disponível" };
    const { view, viewer } = await getAulasView();
    const playback = await resolveLessonPlayback(view, viewer, lesson);
    if (!playback.ok) return fail;
    if (ctx.mode === "memoria") return { ok: true, url: playback.url, state: null };
    // Registra a entrega (hora do servidor): o término só é aceito depois de tempo suficiente.
    const r = await runDaniCommand(ctx.rpc, ctx.userId, { type: "video-entregue", slot: slot as VideoSlot }, () => applyContext(ctx.test), parseEpoch(epoch));
    if (!r.ok && r.code === "reiniciada") return { ok: false, code: "indisponivel", message: REJECTION_MESSAGE.reiniciada };
    return r.ok ? { ok: true, url: playback.url, state: r.state } : fail;
  } catch {
    console.error("[jornada] falha ao preparar vídeo", { slot: typeof slot === "string" ? slot : "?" });
    return fail;
  }
}

/**
 * Ciência do aviso de uso de dados da jornada (D190), ANTES da primeira pergunta. Conta real: grava versão
 * + hora do servidor. Memória do desenvolvimento: nada é gravado (a tela guarda só na memória).
 */
export async function acceptDaniNotice(epoch?: unknown): Promise<DaniActionResult> {
  try {
    const ctx = await getDaniContext();
    if (!ctx) return UNAVAILABLE;
    if (ctx.mode === "memoria") return { ok: true, state: { ...EMPTY_JOURNEY, privacy: { version: DANI_PRIVACY_NOTICE.version, at: applyContext().now } } };
    const r = await ackDaniPrivacy(ctx.rpc, ctx.userId, DANI_PRIVACY_NOTICE.version, parseEpoch(epoch));
    return r.ok ? { ok: true, state: r.state } : { ok: false, message: REJECTION_MESSAGE[r.code] };
  } catch {
    console.error("[jornada] falha ao registrar a ciência do aviso");
    return FAILED;
  }
}
