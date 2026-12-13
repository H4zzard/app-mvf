import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { AdminProvider } from "@/components/gestao/admin-provider";
import { AdminShell } from "@/components/gestao/admin-shell";
import { GestaoShell } from "@/components/gestao/gestao-shell";
import { gestaoMode } from "@/lib/admin/gestao-mode";
import { navFor } from "@/lib/admin/gestao-nav";
import { ROLE_LABELS } from "@/lib/admin/gestao-real";
import { can, permissionsOf } from "@/lib/auth/permissions";
import { contentQueue } from "@/lib/gestao-conteudo/gestao";

export const metadata: Metadata = {
  title: { default: "Gestão", template: "%s · Gestão" },
  robots: { index: false, follow: false },
};

/**
 * Painel de gestão — UM painel, dois modos decididos NO SERVIDOR a cada requisição:
 * - DEMONSTRATIVO: só NODE_ENV=development + MVF_DEMO_MODE=true + MVF_ADMIN_DEMO=true (edita em memória);
 * - OPERAÇÃO REAL (Etapa 06, unificada em D192): `MVF_GESTAO_MODE=real` + Supabase + equipe com `admin:access`;
 *   mesmo visual do demonstrativo, 12 áreas filtradas pelo papel real, tudo gravado no banco.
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
  if (mode.kind === "real") {
    // D192: UM painel real no visual do demonstrativo; só as áreas que o papel (lido do banco) permite.
    const staff = mode.roles.filter((r) => r in ROLE_LABELS) as (keyof typeof ROLE_LABELS)[];
    const queue = can(mode.roles, "content:edit") ? await contentQueue() : null;
    return (
      <GestaoShell items={navFor(permissionsOf(mode.roles))} roleLabel={staff.map((r) => ROLE_LABELS[r]).join(" · ") || "Equipe"} pending={queue?.ok ? queue.value.length : 0}>
        {children}
      </GestaoShell>
    );
  }
  return (
    <AdminProvider>
      <AdminShell>{children}</AdminShell>
    </AdminProvider>
  );
}
