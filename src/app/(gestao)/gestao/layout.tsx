import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { AdminProvider } from "@/components/gestao/admin-provider";
import { AdminShell } from "@/components/gestao/admin-shell";
import { RealGestaoShell } from "@/components/gestao/real-shell";
import { gestaoMode } from "@/lib/admin/gestao-mode";
import { permissionsOf } from "@/lib/auth/permissions";

export const metadata: Metadata = {
  title: { default: "Gestão", template: "%s · Gestão" },
  robots: { index: false, follow: false },
};

/**
 * Painel de gestão — UM painel, dois modos decididos NO SERVIDOR a cada requisição:
 * - DEMONSTRATIVO: só NODE_ENV=development + MVF_DEMO_MODE=true + MVF_ADMIN_DEMO=true (edita em memória);
 * - OPERAÇÃO REAL (Etapa 06): `MVF_GESTAO_MODE=real` + Supabase + equipe com `admin:access`.
 *   Cada tela confere a própria permissão e o banco confere o papel de novo e registra a leitura.
 * Qualquer outro caso: “não encontrada”. O Proxy já responde 404 antes; esta é a segunda defesa.
 */
export default function GestaoLayout({ children }: LayoutProps<"/gestao">) {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-muted">Carregando painel…</p>}>
      <Gate>{children}</Gate>
    </Suspense>
  );
}

async function Gate({ children }: { children: React.ReactNode }) {
  const mode = await gestaoMode();
  if (!mode) notFound();
  if (mode.kind === "real") return <RealGestaoShell permissions={permissionsOf(mode.roles)}>{children}</RealGestaoShell>;
  return (
    <AdminProvider>
      <AdminShell>{children}</AdminShell>
    </AdminProvider>
  );
}
