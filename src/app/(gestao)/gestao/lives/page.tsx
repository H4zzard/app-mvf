import type { Metadata } from "next";
import { Suspense } from "react";
import { ContentArea } from "@/components/gestao/content-area";
import { GestaoHeader } from "@/components/gestao/gestao-header";
import { NoAccess } from "@/components/gestao/no-access";
import { areaAccess } from "@/lib/admin/gestao-mode";
import { notFound } from "next/navigation";

export const metadata: Metadata = { title: "Lives" };

/** Lives (só operação real, D192): agenda oficial no banco; o publicado aparece em /lives. */
export default function Page() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Carregando…</p>}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  const access = await areaAccess("content:edit");
  if (access.kind === "demo") notFound();
  if (access.kind === "forbidden") return <NoAccess title="Lives" />;
  return (
    <div>
      <GestaoHeader
        title="Lives"
        description="Agenda oficial. A live publicada aparece para as alunas (horário de Brasília). Link da transmissão só aparece agendada/ao vivo; gravação só depois de encerrada e com autorização. Cancelar mantém a live visível como “Cancelada”."
      />
      <ContentArea kind="live" />
    </div>
  );
}
