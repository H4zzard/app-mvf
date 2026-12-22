import type { Metadata } from "next";
import { Suspense } from "react";
import { AnnouncementGroupCard } from "@/components/ajuda/announcement-group";
import { HelpCenter } from "@/components/ajuda/help-center";
import { ChatEntry } from "@/components/suporte/chat-entry";

export const metadata: Metadata = { title: "Central de ajuda" };

/**
 * Central de ajuda OFICIAL para todas (D200): Nina (se o atendimento estiver disponível, decidido no servidor),
 * convite do grupo de avisos do produto da aluna, WhatsApp oficial da equipe, atalhos e perguntas mais comuns.
 */
export default function Page() {
  return (
    <HelpCenter>
      <Suspense fallback={null}>
        <ChatEntry />
      </Suspense>
      <AnnouncementGroupCard />
    </HelpCenter>
  );
}
