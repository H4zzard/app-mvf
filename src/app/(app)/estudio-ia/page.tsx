import type { Metadata } from "next";
import { connection } from "next/server";
import { DemoModule } from "@/components/demo/demo-module";
import { StudioHub } from "@/components/estudio/studio-hub";
import { readStudioAiConfig } from "@/lib/studio-ai/server";

// Estúdio IA: três ferramentas de TEXTO (demo local e prévia autorizada). Alunas sem acesso: “Em breve”.
export const metadata: Metadata = { title: "Estúdio IA" };

export default function Page() {
  return (
    <DemoModule featureId="estudio-ia">
      <Hub />
    </DemoModule>
  );
}

async function Hub() {
  await connection();
  return <StudioHub ai={readStudioAiConfig().enabled} />;
}
