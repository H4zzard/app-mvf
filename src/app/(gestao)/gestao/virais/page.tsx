import type { Metadata } from "next";
import { Suspense } from "react";
import { ContentArea } from "@/components/gestao/content-area";
import { GestaoHeader } from "@/components/gestao/gestao-header";
import { NoAccess } from "@/components/gestao/no-access";
import { areaAccess } from "@/lib/admin/gestao-mode";
import { notFound } from "next/navigation";

export const metadata: Metadata = { title: "Vídeos Virais" };

/** Vídeos Virais (só operação real, D192): cadastro no banco; o publicado aparece na biblioteca das alunas e no Estúdio. */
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
  if (access.kind === "forbidden") return <NoAccess title="Vídeos Virais" />;
  return (
    <div>
      <GestaoHeader
        title="Vídeos Virais"
        description="Biblioteca de vídeos reais. Publicar exige autorização de uso, capa e origem/data do GMV (faturamento bruto, nunca lucro). Nada de nome, @ ou perfil do criador. O arquivo de vídeo é enviado ao bucket privado pela CLI autorizada (npm run virais -- upload); aqui você cadastra, revisa e publica."
      />
      <ContentArea kind="viral" />
    </div>
  );
}
