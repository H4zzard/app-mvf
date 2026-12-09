import "server-only";
import { redirect } from "next/navigation";
import { getViewer } from "@/lib/auth/viewer";
import { loadStudentState } from "@/lib/data/student-repo";
import { getScaleContext } from "@/lib/plano-scale/server";
import { decideEntry, type EntryRoute } from "@/lib/plano-scale/entry";
import { entryFactsOf } from "@/lib/plano-scale/context";

/**
 * Porta das telas do plano, no SERVIDOR (D170). Lê os fatos da própria aluna e aplica
 * `decideEntry`. Falha de leitura (banco, sessão, portão) SOBE como erro — a tela de erro aparece —
 * e nunca vira “sem plano” (o que mandaria uma aluna nova para o questionário antigo).
 * Modo demo não redireciona (mantém a trilha de exemplo testável).
 */
export async function guardPlanEntry(route: EntryRoute): Promise<void> {
  const viewer = await getViewer();
  if (viewer.kind !== "member") return;
  const [ctx, state] = await Promise.all([getScaleContext(), loadStudentState(viewer.userId)]);
  const facts = entryFactsOf(ctx, { hasOldProfile: state.profile !== null, hasOldPlan: state.revision > 0 });
  const decision = decideEntry(route, facts);
  if (decision.kind === "ir") redirect(decision.to);
}

/** Compatibilidade: Início. */
export async function redirectToOnboardingIfNeeded(): Promise<void> {
  await guardPlanEntry("inicio");
}
