import type { Metadata } from "next";
import { connection } from "next/server";
import { DemoModule } from "@/components/demo/demo-module";
import { RecordingTool } from "@/components/estudio/recording-tool";
import { readStudioAiConfig } from "@/lib/studio-ai/server";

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
  return <RecordingTool ai={readStudioAiConfig().enabled} />;
}
