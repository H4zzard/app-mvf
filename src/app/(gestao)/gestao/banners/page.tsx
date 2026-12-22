import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { BannerEditor } from "@/components/banners/banner-editor";
import { GestaoHeader } from "@/components/gestao/gestao-header";
import { NoAccess } from "@/components/gestao/no-access";
import { areaAccess } from "@/lib/admin/gestao-mode";
import { readConfig } from "@/lib/config/env";
import { BANNER_BUCKET, readBannerConfig } from "@/lib/banners/server";

export const metadata: Metadata = { title: "Banners" };

/** Banners do topo do Início e das Aulas (D199). Só operação real e só admin (`content:publish`). */
export default function Page() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Carregando…</p>}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  const access = await areaAccess("content:publish");
  if (access.kind === "demo") notFound();
  if (access.kind === "forbidden") return <NoAccess title="Banners" />;
  const supa = readConfig().supabase;
  const current = await readBannerConfig();
  return (
    <div>
      <GestaoHeader
        title="Banners"
        description="Até 4 slides no topo do Início e das Aulas. Cada slide tem imagem própria, pode ser clicável e aparece só depois de ligado. As alterações chegam ao app das alunas em até 1 minuto."
      />
      {!current.ok || !supa ? (
        <p role="alert" className="rounded-xl border border-line bg-surface px-4 py-3 text-sm text-fg">
          Não conseguimos ler os banners agora (armazenamento indisponível). Nada foi alterado; recarregue em instantes.
        </p>
      ) : (
        <BannerEditor initial={current.config} imageBase={`${supa.url}/storage/v1/object/public/${BANNER_BUCKET}/`} />
      )}
    </div>
  );
}
