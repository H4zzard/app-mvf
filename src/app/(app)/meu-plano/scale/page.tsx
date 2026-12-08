import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import PageLoading from "@/app/(app)/loading";
import { ScalePlanView } from "@/components/plano-scale/scale-plan-view";
import { firstAccessGate } from "@/lib/triagem/access";

export const metadata: Metadata = { title: "Plano MVF SCALE (teste)" };

/**
 * Plano MVF SCALE montado pelo motor determinístico (Etapa 02). SÓ no desenvolvimento (mesmo
 * portão do `/primeiro-acesso`); em produção responde 404 e o Meu Plano atual não muda.
 */
export default function ScalePlanPage() {
  return (
    <Suspense fallback={<PageLoading />}>
      <Gate />
    </Suspense>
  );
}

async function Gate() {
  if (!(await firstAccessGate())) notFound();
  return <ScalePlanView />;
}
