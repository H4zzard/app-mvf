import type { Metadata } from "next";
import { DashboardView } from "@/components/dashboard/dashboard-view";
import { OnboardingGate } from "@/components/auth/onboarding-gate";

export const metadata: Metadata = { title: "Início" };

export default function InicioPage() {
  // Plano MVF SCALE no Início: só quando o portão do SERVIDOR libera (o layout entrega o modo).
  // Desligado = o Início das alunas reais não muda.
  return (
    <OnboardingGate route="inicio">
      <DashboardView />
    </OnboardingGate>
  );
}
