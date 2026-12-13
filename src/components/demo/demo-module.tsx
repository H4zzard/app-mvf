import { Suspense } from "react";
import { getViewer } from "@/lib/auth/viewer";
import { FeaturePlaceholder } from "@/components/feature-placeholder";
import PageLoading from "@/app/(app)/loading";

/**
 * Mostra o módulo de DEMONSTRAÇÃO só no modo demo LOCAL (decidido NO SERVIDOR). Conta real (aluna ou equipe)
 * vê sempre o “Em breve” honesto: nenhum dado de exemplo é renderizado nem enviado em produção (D194, sem prévia).
 */
export function DemoModule({ featureId, children }: { featureId: string; children: React.ReactNode }) {
  return (
    <Suspense fallback={<PageLoading />}>
      <Gate featureId={featureId}>{children}</Gate>
    </Suspense>
  );
}

async function Gate({ featureId, children }: { featureId: string; children: React.ReactNode }) {
  const viewer = await getViewer();
  if (viewer.kind === "demo") return <>{children}</>;
  return <FeaturePlaceholder featureId={featureId} />;
}
