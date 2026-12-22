import type { Metadata } from "next";
import { Suspense } from "react";
import { getViewer } from "@/lib/auth/viewer";
import { FeaturePlaceholder } from "@/components/feature-placeholder";
import { CommunityView } from "@/components/comunidade/community-view";
import { CommunityChat } from "@/components/comunidade-real/community-chat";
import { communityFeed, communityMe } from "@/lib/comunidade/server";
import { pickChannel } from "@/lib/comunidade/rules";
import PageLoading from "@/app/(app)/loading";

export const metadata: Metadata = { title: "Comunidade" };

/**
 * Comunidade (D201). Conta real: chat geral + avisos da turma, decididos NO SERVIDOR (`community_me` confere acesso,
 * turma e papel no banco). Sem a migration 20261222120000 → “Em breve” honesto. Demo local: a tela de exemplo antiga.
 */
export default function Page(props: PageProps<"/comunidade">) {
  return (
    <Suspense fallback={<PageLoading />}>
      <Content {...props} />
    </Suspense>
  );
}

async function Content({ searchParams }: PageProps<"/comunidade">) {
  const viewer = await getViewer();
  if (viewer.kind === "demo") return <CommunityView />;
  if (viewer.kind !== "member") return <FeaturePlaceholder featureId="comunidade" />;
  const me = await communityMe();
  if (!me.ok) {
    if (me.error === "inativa") return <FeaturePlaceholder featureId="comunidade" />;
    return <p className="rounded-2xl border border-line bg-card p-4 text-sm text-muted">Não conseguimos abrir a comunidade agora. Recarregue a página em instantes.</p>;
  }
  const sp = await searchParams;
  const channel = pickChannel(typeof sp.canal === "string" ? sp.canal : null, me.me);
  const feed = await communityFeed(channel, null);
  return <CommunityChat me={me.me} initialChannel={channel} initial={feed.ok ? { messages: feed.messages, hasMore: feed.hasMore } : null} />;
}
