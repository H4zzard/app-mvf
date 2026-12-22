import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { GestaoHeader } from "@/components/gestao/gestao-header";
import { NoAccess } from "@/components/gestao/no-access";
import { LivesEditor } from "@/components/lives/lives-editor";
import { areaAccess } from "@/lib/admin/gestao-mode";
import { can } from "@/lib/auth/permissions";
import { readLivesConfig, thumbBaseUrl } from "@/lib/lives/server";
import { rsvpMany } from "@/lib/lives/rsvp-server";

export const metadata: Metadata = { title: "Lives" };

/**
 * Lives da Tribo (D202, só operação real): cadastro direto (sem rascunho), thumb, links e “Ao vivo agora”.
 * Lives: admin e especialista (`content:edit`); convite do SCALE: só admin (`content:publish`). Cada Action reconfere.
 */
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
  const base = thumbBaseUrl();
  const current = await readLivesConfig();
  // Votação de presença (D203): a equipe vê tudo (quem vai e quem não vai), com a própria sessão.
  const rsvp = current.ok ? await rsvpMany(current.config.lives.map((l) => l.id)) : null;
  return (
    <div>
      <GestaoHeader
        title="Lives"
        description="Lives da Tribo. Todas as alunas veem; só a turma MVF SCALE (e a equipe) entra. Marque “Ao vivo agora” quando a live começar."
      />
      {!current.ok || !base ? (
        <p role="alert" className="rounded-xl border border-line bg-surface px-4 py-3 text-sm text-fg">
          Não conseguimos ler as lives agora (armazenamento indisponível). Nada foi alterado; recarregue em instantes.
        </p>
      ) : (
        <LivesEditor initial={current.config} thumbBase={base} canEditOffer={can(access.roles, "content:publish")} rsvp={rsvp} />
      )}
    </div>
  );
}
