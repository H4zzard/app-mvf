import type { Metadata } from "next";
import { Suspense } from "react";
import { getViewer } from "@/lib/auth/viewer";
import { FeaturePlaceholder } from "@/components/feature-placeholder";
import { CommunityView } from "@/components/comunidade/community-view";
import { CommunityChat } from "@/components/comunidade-real/community-chat";
import { LivesBoard } from "@/components/lives/lives-board";
import { communityFeed, communityMe } from "@/lib/comunidade/server";
import { pickTab } from "@/lib/comunidade/rules";
import { canEnterLives, livesForViewer } from "@/lib/lives/rules";
import { publishedLivesConfig, thumbBaseUrl } from "@/lib/lives/server";
import { rsvpMany } from "@/lib/lives/rsvp-server";
import { rsvpOpen } from "@/lib/lives/rsvp";
import { COMPANY } from "@/config/legal";
import PageLoading from "@/app/(app)/loading";

export const metadata: Metadata = { title: "Tribo" };

/**
 * Tribo (D201/D202). Conta real: Lives + avisos da turma, decididos NO SERVIDOR (`community_me` confere acesso,
 * turma e papel no banco). Link de live só sai daqui para a turma SCALE e a equipe (`livesForViewer`). Votação de
 * presença (D203): só a turma SCALE vota; todas veem quem confirmou.
 * Sem a migration 20261222120000 → “Em breve” honesto. Demo local: a tela de exemplo antiga.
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
    return <p className="rounded-2xl border border-line bg-card p-4 text-sm text-muted">Não conseguimos abrir a Tribo agora. Recarregue a página em instantes.</p>;
  }
  const sp = await searchParams;
  const tab = pickTab(typeof sp.canal === "string" ? sp.canal : null, me.me);
  const [feed, config] = await Promise.all([tab === "lives" ? Promise.resolve(null) : communityFeed(tab, null), publishedLivesConfig()]);
  const base = thumbBaseUrl();
  const cards = config && base ? livesForViewer(config, canEnterLives(me.me)) : null;
  const offer = { url: config?.offer.url ?? null, note: config?.offer.note ?? "", supportUrl: COMPANY.supportChannel };
  // Votação de presença (D203): só das lives agendadas; o banco decide quem vota e quem vê os nomes de “Não vou”.
  const rsvp = cards ? await rsvpMany(cards.filter((c) => rsvpOpen(c.status)).map((c) => c.id)) : null;
  return (
    <CommunityChat
      me={me.me}
      initialTab={tab}
      initial={feed?.ok ? { messages: feed.messages, hasMore: feed.hasMore } : null}
      lives={<LivesBoard cards={cards} thumbBase={base ?? ""} offer={offer} rsvp={rsvp} />}
    />
  );
}
