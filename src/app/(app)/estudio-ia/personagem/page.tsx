import type { Metadata } from "next";
import { StudioGate } from "@/components/estudio/studio-gate";
import { CharacterTool } from "@/components/estudio/character-tool";

// Criar Personagem: escreve o PROMPT de texto (modelo local, sem IA) para criar a imagem no Google Flow.
// O app não gera imagem. Liberado para toda aluna com acesso ativo (D193).
export const metadata: Metadata = { title: "Criar Personagem · Estúdio IA" };

export default function Page() {
  return (
    <StudioGate>
      <CharacterTool />
    </StudioGate>
  );
}
