import type { Metadata } from "next";
import { DashboardView } from "@/components/dashboard/dashboard-view";
import { OnboardingGate } from "@/components/auth/onboarding-gate";
import { AppBanner } from "@/components/banners/app-banner";
import { AnnouncementGroupCard } from "@/components/ajuda/announcement-group";

export const metadata: Metadata = { title: "Início" };

export default function InicioPage() {
  // Plano MVF SCALE no Início: só quando o portão do SERVIDOR libera (o layout entrega o modo).
  // Desligado = o Início das alunas reais não muda.
  return (
    <OnboardingGate route="inicio">
      {/* Banners do topo (D199): editados pela equipe na Gestão; sem slide ligado, nada aparece. */}
      <AppBanner placement="inicio" className="mb-5" />
      {/* Convite do grupo de avisos do produto comprado (D200); sem grupo configurado, nada aparece. */}
      <AnnouncementGroupCard className="mb-5" />
      <DashboardView />
    </OnboardingGate>
  );
}
