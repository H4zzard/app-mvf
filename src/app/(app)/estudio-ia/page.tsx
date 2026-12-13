import type { Metadata } from "next";
import { StudioGate } from "@/components/estudio/studio-gate";
import { StudioHub } from "@/components/estudio/studio-hub";
import { studioAiAvailable } from "@/lib/studio-ai/server";

// Estúdio IA: ferramentas de TEXTO. Liberado para toda aluna com acesso ativo (D193, `studioAccess`); senão “Em breve”.
export const metadata: Metadata = { title: "Estúdio IA" };

export default function Page() {
  return (
    <StudioGate>
      <Hub />
    </StudioGate>
  );
}

async function Hub() {
  return <StudioHub ai={await studioAiAvailable()} />;
}
