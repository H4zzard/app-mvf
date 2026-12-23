import { Suspense } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { SessionProvider, type ClientViewer } from "@/components/layout/session-provider";
import { PlanProvider } from "@/components/plan/plan-provider";
import { DemoProvider } from "@/components/demo/demo-provider";
import { ConfigPendingScreen } from "@/components/auth/config-pending";
import { AppBootSkeleton } from "@/components/auth/boot-skeleton";
import { requirePrivateAccess } from "@/lib/auth/viewer";
import { loadStudentState } from "@/lib/data/student-repo";
import { primaryRole } from "@/lib/auth/permissions";
import { greetingName } from "@/lib/greeting";
import { StudioSessionProvider } from "@/components/estudio/studio-store";
import { scaleShellState } from "@/lib/plano-scale/server";
import { ScaleBootOffer } from "@/components/plano-scale/scale-boot-offer";
import { aulasViewFor, readAulasMode } from "@/lib/aulas-r2/media";
import { toAulasViewer } from "@/lib/aulas-r2/server";
import { PushGate } from "@/components/notificacoes/push-gate";

/**
 * Área privada. A sessão e o direito de acesso são verificados NO SERVIDOR
 * a cada carregamento (e novamente em cada Server Action e na RLS).
 * Sem configuração, a área fica FECHADA (nunca abre por falha).
 */
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <Suspense fallback={<AppBootSkeleton />}>
      <PrivateApp>{children}</PrivateApp>
    </Suspense>
  );
}

async function PrivateApp({ children }: { children: React.ReactNode }) {
  const viewer = await requirePrivateAccess();
  if (viewer.kind === "unconfigured") return <ConfigPendingScreen />;

  // Menu “Plano” → mapa MVF SCALE só quando o portão do servidor libera (memória no dev local;
  // banco com grupo controlado/aprovações). Senão é false e nada muda para as alunas.
  const scale = await scaleShellState();
  const scalePlan = scale.enabled;
  const scaleOffer = scale.boot ? <ScaleBootOffer owner={scale.owner} boot={scale.boot} /> : null;

  if (viewer.kind === "demo") {
    return (
      <SessionProvider viewer={{ mode: "demo", aulas: aulasViewFor(toAulasViewer(viewer), readAulasMode(process.env)) === "real" }}>
        <PlanProvider persistence={{ kind: "memory" }}>
          <DemoProvider>
            <AppShell demo scalePlan={scalePlan}>
              {scaleOffer}
              {children}
            </AppShell>
          </DemoProvider>
        </PlanProvider>
      </SessionProvider>
    );
  }

  const state = await loadStudentState(viewer.userId);
  const name = viewer.displayName || state.profile?.preferredName || greetingName(null);
  const clientViewer: ClientViewer = {
    mode: "member",
    displayName: name,
    initials: initialsOf(name),
    role: primaryRole(viewer.roles),
    roles: viewer.roles,
    aulas: aulasViewFor(toAulasViewer(viewer), readAulasMode(process.env)) === "real",
  };

  return (
    <SessionProvider viewer={clientViewer}>
      <PlanProvider persistence={{ kind: "server", initial: state }}>
        {/* Conta real: nunca DemoProvider (D194). Estúdio IA: rascunhos e envios em memória da sessão (D193). */}
        <StudioSessionProvider>
          <AppShell scalePlan={scalePlan}>
            {scaleOffer}
            {/* Convite de notificações (D206): uma vez por conta; nunca junto com a oferta do SCALE. */}
            {scaleOffer ? null : (
              <Suspense fallback={null}>
                <PushGate />
              </Suspense>
            )}
            {children}
          </AppShell>
        </StudioSessionProvider>
      </PlanProvider>
    </SessionProvider>
  );
}

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return (parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : (parts[0] ?? "MV").slice(0, 2)).toUpperCase();
}
