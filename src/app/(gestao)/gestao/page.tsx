import type { Metadata } from "next";
import { Suspense } from "react";
import { OverviewView } from "@/components/gestao/overview-view";
import { RealOverview } from "@/components/gestao/real-overview";
import { gestaoMode } from "@/lib/admin/gestao-mode";

export const metadata: Metadata = { title: "Visão geral" };

export default function Page() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Carregando…</p>}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  const mode = await gestaoMode();
  if (mode?.kind === "real") return <RealOverview roles={mode.roles} />;
  return <OverviewView />;
}
