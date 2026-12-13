import type { Metadata } from "next";
import { connection } from "next/server";
import { DemoModule } from "@/components/demo/demo-module";
import { RecordingTool } from "@/components/estudio/recording-tool";
import { readStudioAiConfig } from "@/lib/studio-ai/server";
import { ProductCatalogProvider } from "@/components/marketplace/product-catalog-context";
import { officialProductsForClient } from "@/lib/gestao-conteudo/published";

// Ferramenta de TEXTO do Estúdio IA (demo local e prévia autorizada). Fora disso: “Em breve”, decidido no servidor.
// Roteiros escritos pela IA no servidor quando ela está configurada (D191); sem IA, o modelo local rotulado.
export const metadata: Metadata = { title: "Roteiro · Estúdio IA" };

export default function Page() {
  return (
    <DemoModule featureId="estudio-ia">
      <Tool />
    </DemoModule>
  );
}

async function Tool() {
  await connection();
  // Produtos oficiais efetivos (base + publicado na Gestão, D192).
  return (
    <ProductCatalogProvider official={await officialProductsForClient()}>
      <RecordingTool ai={readStudioAiConfig().enabled} />
    </ProductCatalogProvider>
  );
}
