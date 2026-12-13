import type { Metadata } from "next";
import { DemoModule } from "@/components/demo/demo-module";
import { AnimationTool } from "@/components/estudio/animation-tool";
import { ProductCatalogProvider } from "@/components/marketplace/product-catalog-context";
import { officialProductsForClient } from "@/lib/gestao-conteudo/published";

// Ferramenta de TEXTO do Estúdio IA (demo local). Fora da demo: “Em breve”, decidido no servidor.
export const metadata: Metadata = { title: "Animar Personagem · Estúdio IA" };

export default function Page() {
  return (
    <DemoModule featureId="estudio-ia">
      <Tool />
    </DemoModule>
  );
}

/** Produtos oficiais efetivos (base + publicado na Gestão, D192). */
async function Tool() {
  return (
    <ProductCatalogProvider official={await officialProductsForClient()}>
      <AnimationTool />
    </ProductCatalogProvider>
  );
}
