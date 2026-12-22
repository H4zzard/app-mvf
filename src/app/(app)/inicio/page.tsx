import type { Metadata } from "next";
import { DashboardView } from "@/components/dashboard/dashboard-view";
import { OnboardingGate } from "@/components/auth/onboarding-gate";
import { AppBanner } from "@/components/banners/app-banner";
import { TurmaAvisosCard } from "@/components/comunidade-real/turma-avisos-card";
import { LiveNowCard } from "@/components/lives/live-now-card";

export const metadata: Metadata = { title: "Início" };

export default function InicioPage() {
  // Plano MVF SCALE no Início: só quando o portão do SERVIDOR libera (o layout entrega o modo).
  // Desligado = o Início das alunas reais não muda.
  return (
    <OnboardingGate route="inicio">
      {/* Banners do topo (D199): editados pela equipe na Gestão; sem slide ligado, nada aparece. */}
      <AppBanner placement="inicio" className="mb-5" />
      {/* Live acontecendo agora (D202): só enquanto a equipe marca “Ao vivo agora” na Gestão. */}
      <LiveNowCard className="mb-5" />
      {/* Avisos da turma (MVF ou SCALE) na Tribo (D201); sem turma ou comunidade inativa, nada aparece. */}
      <TurmaAvisosCard className="mb-5" />
      <DashboardView />
    </OnboardingGate>
  );
}
