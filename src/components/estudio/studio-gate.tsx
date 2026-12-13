import { Suspense } from "react";
import { connection } from "next/server";
import { FeaturePlaceholder } from "@/components/feature-placeholder";
import PageLoading from "@/app/(app)/loading";
import { studioAccess } from "@/lib/studio-ai/access";

/**
 * Portão das telas do Estúdio IA (D193), decidido NO SERVIDOR por `studioAccess` (mesma regra das Actions):
 * aluna com acesso ativo usa o Estúdio (salvo `MVF_ESTUDIO=desligado|previa`); sem direito, “Em breve”.
 * Substitui o `DemoModule` só aqui: os outros módulos demonstrativos continuam como estavam.
 */
export function StudioGate({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<PageLoading />}>
      <Gate>{children}</Gate>
    </Suspense>
  );
}

async function Gate({ children }: { children: React.ReactNode }) {
  await connection();
  return (await studioAccess()) ? <>{children}</> : <FeaturePlaceholder featureId="estudio-ia" />;
}
