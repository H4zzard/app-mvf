import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import PageLoading from "@/app/(app)/loading";
import { FirstAccessFlow } from "@/components/primeiro-acesso/first-access-flow";
import { firstAccessGate } from "@/lib/triagem/access";

export const metadata: Metadata = { title: "Primeiro acesso" };

/**
 * Primeiro acesso + triagem oficial MVF SCALE (Etapa 01). SÓ no desenvolvimento
 * (`firstAccessGate`, decidido no servidor); em produção responde 404 e o fluxo atual
 * (`/onboarding`) continua sendo o caminho das alunas. Login e matrícula: layout do app.
 */
export default function PrimeiroAcessoPage() {
  return (
    <Suspense fallback={<PageLoading />}>
      <Gate />
    </Suspense>
  );
}

async function Gate() {
  const gate = await firstAccessGate();
  if (!gate) notFound();
  return <FirstAccessFlow allowVideoSimulation={gate.allowVideoSimulation} suggestedName={gate.suggestedName} persisted={gate.persisted} videos={gate.videos} />;
}
