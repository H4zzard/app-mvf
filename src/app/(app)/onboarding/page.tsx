import type { Metadata } from "next";
import { OnboardingFlow } from "@/components/onboarding/onboarding-flow";
import { OnboardingGate } from "@/components/auth/onboarding-gate";

export const metadata: Metadata = { title: "Monte seu plano" };

/**
 * Questionário antigo (roteirizado, sem IA). Com o MVF SCALE liberado, a aluna NOVA nunca passa
 * por aqui: a porta (`decideEntry`, D170) leva ao `/primeiro-acesso`. A aluna antiga continua
 * usando esta tela para ajustar o plano anterior. SCALE desligado: tudo como antes.
 */
export default function OnboardingPage() {
  return (
    <OnboardingGate route="onboarding">
      <OnboardingFlow />
    </OnboardingGate>
  );
}
