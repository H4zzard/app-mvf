import type { Metadata } from "next";
import { Suspense } from "react";
import { ProfileView } from "@/components/extras/profile-view";
import { getViewer } from "@/lib/auth/viewer";
import { pushMe, pushPublicKey } from "@/lib/notificacoes/server";
import PageLoading from "@/app/(app)/loading";

/**
 * Perfil — central de conta, evolução e ajuda (destino fixo da navegação).
 * Disponível para todas as contas: só mostra dados confirmados pela sessão (o e-mail da conta conectada vem do
 * servidor, D203). As partes demonstrativas só aparecem com a demo autorizada no servidor.
 */
export const metadata: Metadata = { title: "Perfil" };

export default function Page() {
  return (
    <Suspense fallback={<PageLoading />}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  const viewer = await getViewer();
  const member = viewer.kind === "member";
  // Notificações (D206): só conta real, com as chaves configuradas e a migration aplicada (senão “Em breve”).
  const publicKey = member ? pushPublicKey() : null;
  const push = member ? { publicKey: publicKey && (await pushMe()).ok ? publicKey : null } : null;
  return <ProfileView email={member && viewer.email ? viewer.email : null} push={push} />;
}
