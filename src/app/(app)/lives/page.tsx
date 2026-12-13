import type { Metadata } from "next";
import { Suspense } from "react";
import PageLoading from "@/app/(app)/loading";
import { DemoModule } from "@/components/demo/demo-module";
import { LivesView } from "@/components/extras/lives-view";
import { OfficialLives } from "@/components/extras/official-lives";
import { getViewer } from "@/lib/auth/viewer";
import { effectiveLivesForViewer } from "@/lib/gestao-conteudo/published";

/**
 * Lives (D192), decidido NO SERVIDOR: conta real com lives PUBLICADAS na Gestão → agenda oficial (sem exemplo).
 * Sem nenhuma publicada: como antes (demo local com exemplos rotulados; alunas reais veem “Em breve”).
 */
export const metadata: Metadata = { title: "Lives" };

export default function Page() {
  return (
    <Suspense fallback={<PageLoading />}>
      <Gate />
    </Suspense>
  );
}

async function Gate() {
  const viewer = await getViewer();
  if (viewer.kind === "member") {
    const lives = await effectiveLivesForViewer();
    if (lives.length > 0) return <OfficialLives lives={lives} />;
  }
  return (
    <DemoModule featureId="lives">
      <LivesView />
    </DemoModule>
  );
}
