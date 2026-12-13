import { Suspense } from "react";
import { FeaturePlaceholder } from "@/components/feature-placeholder";
import { DemoAulasProvider, RealAulasProvider } from "@/components/aulas/aulas-context";
import { getAulasView, loadLessonState } from "@/lib/aulas-r2/server";
import { effectiveCatalogForViewer } from "@/lib/gestao-conteudo/published";
import PageLoading from "@/app/(app)/loading";

/**
 * Portão da área de aulas (decidido NO SERVIDOR a cada requisição):
 *  - demo local → catálogo com aulas de exemplo (rotuladas), progresso em memória;
 *  - conta com acesso ativo e área liberada (MVF_AULAS_MODE / prévia) → aulas OFICIAIS do R2;
 *  - demais → “Em breve” (como antes). Esconder a tela não é a autorização: cada Server Action reconfere.
 */
export default function AulasLayout({ children }: LayoutProps<"/aulas">) {
  return (
    <Suspense fallback={<PageLoading />}>
      <Gate>{children}</Gate>
    </Suspense>
  );
}

async function Gate({ children }: { children: React.ReactNode }) {
  const { view, viewer } = await getAulasView();
  if (view === "demo") return <DemoAulasProvider>{children}</DemoAulasProvider>;
  if (view === "placeholder") return <FeaturePlaceholder featureId="aulas" />;
  // Prévia local do catálogo REAL no modo demo (só development): progresso em memória.
  if (viewer.kind === "demo") return <DemoAulasProvider catalogMode="real">{children}</DemoAulasProvider>;
  // Catálogo EFETIVO (base + publicado na Gestão, D192) decidido aqui e repassado à tela.
  const [initial, catalogFile] = await Promise.all([loadLessonState(), effectiveCatalogForViewer()]);
  return (
    <RealAulasProvider initial={initial} catalogFile={catalogFile}>
      {children}
    </RealAulasProvider>
  );
}
