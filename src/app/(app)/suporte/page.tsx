import type { Metadata } from "next";
import { Suspense } from "react";
import { TurmaAvisosCard } from "@/components/comunidade-real/turma-avisos-card";
import { HelpCenter } from "@/components/ajuda/help-center";
import { ChatEntry } from "@/components/suporte/chat-entry";

export const metadata: Metadata = { title: "Central de ajuda" };

/**
 * Central de ajuda OFICIAL para todas (D200): Nina (se o atendimento estiver disponível, decidido no servidor),
 * atalho para os avisos da turma na Comunidade (D201), WhatsApp oficial da equipe, atalhos e perguntas mais comuns.
 */
export default function Page() {
  return (
    <HelpCenter>
      <Suspense fallback={null}>
        <ChatEntry />
      </Suspense>
      <TurmaAvisosCard />
    </HelpCenter>
  );
}
