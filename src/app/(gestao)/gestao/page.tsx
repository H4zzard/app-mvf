import type { Metadata } from "next";
import { OverviewView } from "@/components/gestao/overview-view";
import { RealOverview } from "@/components/gestao/real-overview";
import { gestaoMode } from "@/lib/admin/gestao-mode";
import { permissionsOf } from "@/lib/auth/permissions";

export const metadata: Metadata = { title: "Visão geral" };

export default async function Page() {
  const mode = await gestaoMode();
  if (mode?.kind === "real") return <RealOverview permissions={permissionsOf(mode.roles)} />;
  return <OverviewView />;
}
