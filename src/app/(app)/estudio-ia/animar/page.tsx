import type { Metadata } from "next";
import { StudioGate } from "@/components/estudio/studio-gate";
import { AnimationTool } from "@/components/estudio/animation-tool";
import { studioAccess } from "@/lib/studio-ai/access";
import { ProductCatalogProvider } from "@/components/marketplace/product-catalog-context";
import { officialProductsForClient } from "@/lib/gestao-conteudo/published";

// Animador do Estúdio IA: escreve os PROMPTS por take (texto, modelo local, sem IA) para gerar o vídeo no Google Flow.
// O app não gera vídeo. Liberado para toda aluna com acesso ativo (D193).
export const metadata: Metadata = { title: "Animar Personagem · Estúdio IA" };

export default function Page() {
  return (
    <StudioGate>
      <Tool />
    </StudioGate>
  );
}

/** Produtos oficiais efetivos (base + publicado na Gestão, D192); aluna real: só aprovados. */
async function Tool() {
  const access = await studioAccess();
  return (
    <ProductCatalogProvider official={await officialProductsForClient()} scope={access?.scope}>
      <AnimationTool />
    </ProductCatalogProvider>
  );
}
