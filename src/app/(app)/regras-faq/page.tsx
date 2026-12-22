import type { Metadata } from "next";
import { Suspense } from "react";
import { HelpPages } from "@/components/ajuda/help-pages";
import { accessGuide, officialFaq, PLATFORM_RULES, RULES_UPDATED_AT } from "@/lib/ajuda/content";

export const metadata: Metadata = { title: "Perguntas frequentes e regras" };

/** Perguntas frequentes, Regras da plataforma e Orientações de acesso, conteúdo OFICIAL para todas (D200). */
export default function Page() {
  return (
    <Suspense fallback={null}>
      <HelpPages faq={officialFaq()} rules={PLATFORM_RULES} rulesUpdatedAt={RULES_UPDATED_AT} access={accessGuide()} />
    </Suspense>
  );
}
