import type { Metadata } from "next";
import { Suspense } from "react";
import { ProfileView } from "@/components/extras/profile-view";
import { getViewer } from "@/lib/auth/viewer";
import { pushMe, pushPublicKey } from "@/lib/notificacoes/server";
import { communityMe } from "@/lib/comunidade/server";
import { publishedLivesConfig } from "@/lib/lives/server";
import { COMPANY } from "@/config/legal";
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
  // Meus planos (D208): turma decidida no servidor (`community_me` = compra/acesso ativos); convite do SCALE = o MESMO
  // link/texto cadastrado na Gestão → Lives (nada de preço inventado). Falha de leitura → cartão sem turma.
  let plans: { turma: "mvf" | "scale" | null; staff: boolean; offer: { url: string | null; note: string; supportUrl: string | null } } | null = null;
  if (member) {
    const [me, config] = await Promise.all([communityMe().catch(() => null), publishedLivesConfig().catch(() => null)]);
    plans = {
      turma: me?.ok ? me.me.turma : null,
      staff: me?.ok ? me.me.staff : false,
      offer: { url: config?.offer.url ?? null, note: config?.offer.note ?? "", supportUrl: COMPANY.supportChannel },
    };
  }
  return <ProfileView email={member && viewer.email ? viewer.email : null} push={push} plans={plans} />;
}
