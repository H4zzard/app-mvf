import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { GestaoHeader } from "@/components/gestao/gestao-header";
import { NoAccess } from "@/components/gestao/no-access";
import { NotificationsAdmin } from "@/components/notificacoes/notifications-admin";
import { areaAccess } from "@/lib/admin/gestao-mode";
import { pushAdminOverview, pushKeys } from "@/lib/notificacoes/server";

export const metadata: Metadata = { title: "Notificações" };

/** Disparo de notificações push (D206). Só operação real e só admin (`notifications:send`). */
export default function Page() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Carregando…</p>}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  const access = await areaAccess("notifications:send");
  if (access.kind === "demo") notFound();
  if (access.kind === "forbidden") return <NoAccess title="Notificações" />;
  const configured = pushKeys() !== null;
  const overview = await pushAdminOverview();
  return (
    <div>
      <GestaoHeader
        title="Notificações"
        description="Envie uma notificação para o celular de quem ativou, mesmo com o app fechado. Ao tocar, a pessoa vai para a área do app ou o link que você escolher."
      />
      {!configured ? (
        <p role="alert" className="mb-4 rounded-xl border border-warning/40 bg-warning-soft px-4 py-3 text-sm text-fg">
          As chaves de notificação (MVF_PUSH_PUBLIC_KEY e MVF_PUSH_PRIVATE_KEY) não estão configuradas neste ambiente. Ninguém recebe o convite e nada pode ser enviado até elas existirem.
        </p>
      ) : null}
      {!overview.ok ? (
        <p role="alert" className="rounded-xl border border-line bg-surface px-4 py-3 text-sm text-fg">
          {overview.error === "inativa"
            ? "O banco ainda não tem a migration das notificações (20261224120000). Aplique pelo SQL Editor e recarregue."
            : "Não conseguimos ler as notificações agora. Recarregue em instantes."}
        </p>
      ) : (
        <NotificationsAdmin devices={overview.value.devices} campaigns={overview.value.campaigns} />
      )}
    </div>
  );
}
