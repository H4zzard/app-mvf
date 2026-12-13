import "server-only";
import { redirect } from "next/navigation";
import { getViewer } from "@/lib/auth/viewer";
import { loadStudentState } from "@/lib/data/student-repo";
import { getScaleContext } from "@/lib/plano-scale/server";
import { decideEntry, type EntryRoute } from "@/lib/plano-scale/entry";
import { entryFactsOf } from "@/lib/plano-scale/context";
import { getDaniContext } from "@/lib/jornada-dani/server";
import { daniEntryBlockers } from "@/lib/jornada-dani/liberacao";
import { hasPrivacyAck, welcomeDone } from "@/lib/jornada-dani/registro";
import { DANI_PRIVACY_NOTICE, PRESENTATION_CHANNEL, WELCOME_VIDEO_LESSONS } from "@/config/jornada-dani";

/**
 * Fato “jornada da Dani” da porta de entrada (D190). Só conta real com a jornada PERSISTIDA (portão SCALE +
 * aviso aprovado no lançamento + migration) E concluível (V1 e canal da apresentação definidos), ou conta no
 * modo de teste da jornada (D196). Senão "fora".
 */
async function daniEntryFact(): Promise<"fora" | "pendente" | "pronta"> {
  const ctx = await getDaniContext();
  if (!ctx || ctx.mode !== "persistido") return "fora";
  // D196: conta em modo de teste (autorizada pela equipe) não fica presa no V1/apresentação: tem os atalhos.
  if (!ctx.test && daniEntryBlockers({ v1Lesson: WELCOME_VIDEO_LESSONS.V1, presentationChannel: PRESENTATION_CHANNEL }).length > 0) return "fora";
  const s = ctx.state;
  return hasPrivacyAck(s, DANI_PRIVACY_NOTICE.version) && s.generation.status === "concluida" && welcomeDone(s, ctx.test) ? "pronta" : "pendente";
}

/**
 * Porta das telas do plano, no SERVIDOR (D170). Lê os fatos da própria aluna e aplica
 * `decideEntry`. Falha de leitura (banco, sessão, portão) SOBE como erro — a tela de erro aparece —
 * e nunca vira “sem plano” (o que mandaria uma aluna nova para o questionário antigo).
 * Modo demo não redireciona (mantém a trilha de exemplo testável).
 */
export async function guardPlanEntry(route: EntryRoute): Promise<void> {
  const viewer = await getViewer();
  if (viewer.kind !== "member") return;
  const [ctx, state, dani] = await Promise.all([getScaleContext(), loadStudentState(viewer.userId), daniEntryFact()]);
  const facts = { ...entryFactsOf(ctx, { hasOldProfile: state.profile !== null, hasOldPlan: state.revision > 0 }), dani };
  const decision = decideEntry(route, facts);
  if (decision.kind === "ir") redirect(decision.to);
}

/** Compatibilidade: Início. */
export async function redirectToOnboardingIfNeeded(): Promise<void> {
  await guardPlanEntry("inicio");
}
