import { Suspense } from "react";
import { guardPlanEntry } from "@/lib/data/onboarding-guard";
import type { EntryRoute } from "@/lib/plano-scale/entry";
import PageLoading from "@/app/(app)/loading";

/**
 * Envolve uma tela do plano (Início, Meu Plano, etapa, questionário antigo). A decisão (servidor,
 * `decideEntry`) fica atrás de <Suspense>, como pede o Cache Components.
 */
export function OnboardingGate({ route, children }: { route: EntryRoute; children: React.ReactNode }) {
  return (
    <Suspense fallback={<PageLoading />}>
      <Gate route={route}>{children}</Gate>
    </Suspense>
  );
}

async function Gate({ route, children }: { route: EntryRoute; children: React.ReactNode }) {
  await guardPlanEntry(route);
  return <>{children}</>;
}
