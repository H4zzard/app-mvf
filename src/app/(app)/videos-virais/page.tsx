import { Suspense } from "react";
import type { Metadata } from "next";
import PageLoading from "@/app/(app)/loading";
import { FeaturePlaceholder } from "@/components/feature-placeholder";
import { ViralLibrary } from "@/components/virais/viral-library";
import { getViewer } from "@/lib/auth/viewer";
import { viralCardsFor } from "@/lib/virais/server";
import { ProductCatalogProvider } from "@/components/marketplace/product-catalog-context";
import { officialProductsForClient } from "@/lib/gestao-conteudo/published";

export const metadata: Metadata = { title: "Vídeos Virais" };

/**
 * Biblioteca de Vídeos Virais (catálogo OFICIAL, só vídeos reais).
 * Decidido NO SERVIDOR: alunas com acesso ativo veem só os PUBLICADOS; sem nenhum publicado, “Em breve”.
 * A demo local mostra também rascunhos (rotulados) para conferir antes de publicar.
 */
export default function Page() {
  return (
    <Suspense fallback={<PageLoading />}>
      <Library />
    </Suspense>
  );
}

async function Library() {
  const viewer = await getViewer();
  if (viewer.kind !== "demo" && viewer.kind !== "member") return <FeaturePlaceholder featureId="videos-virais" />;
  const cards = await viralCardsFor(viewer.kind);
  if (viewer.kind === "member" && cards.length === 0) return <FeaturePlaceholder featureId="videos-virais" />;
  // “Modelar vídeo” abre o pop-up da PostIQ (D198): não depende do Estúdio.
  return (
    <ProductCatalogProvider official={await officialProductsForClient()}>
      <ViralLibrary cards={cards} demo={viewer.kind === "demo"} />
    </ProductCatalogProvider>
  );
}
