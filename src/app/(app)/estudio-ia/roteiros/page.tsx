import type { Metadata } from "next";
import { StudioGate } from "@/components/estudio/studio-gate";
import { RecordingTool } from "@/components/estudio/recording-tool";
import { studioAiAvailable } from "@/lib/studio-ai/server";
import { studioAccess } from "@/lib/studio-ai/access";
import { ProductCatalogProvider } from "@/components/marketplace/product-catalog-context";
import { officialProductsForClient } from "@/lib/gestao-conteudo/published";

// Roteiro do Estúdio IA (D193: liberado para toda aluna com acesso ativo). Roteiros escritos pela IA no servidor
// quando ela está configurada E o controle de consumo do banco está ativo; senão, o modelo local rotulado.
export const metadata: Metadata = { title: "Roteiro · Estúdio IA" };

export default function Page() {
  return (
    <StudioGate>
      <Tool />
    </StudioGate>
  );
}

async function Tool() {
  const access = await studioAccess();
  // Produtos oficiais efetivos (base + publicado na Gestão, D192); aluna real: só aprovados.
  return (
    <ProductCatalogProvider official={await officialProductsForClient()} scope={access?.scope}>
      <RecordingTool ai={await studioAiAvailable()} />
    </ProductCatalogProvider>
  );
}
