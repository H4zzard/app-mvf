import type { Metadata } from "next";
import { Suspense } from "react";
import { ProductsAdminView } from "@/components/gestao/products-admin";
import { ContentArea } from "@/components/gestao/content-area";
import { GestaoHeader } from "@/components/gestao/gestao-header";
import { NoAccess } from "@/components/gestao/no-access";
import { areaAccess } from "@/lib/admin/gestao-mode";

export const metadata: Metadata = { title: "Produtos NUMI" };

/** Produtos NUMI. Demo: ferramenta demonstrativa. Real (D192): cadastro no banco, publicar = aprovar; reflete no Marketplace e no Estúdio. */
export default function Page() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Carregando…</p>}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  const access = await areaAccess("content:edit");
  if (access.kind === "demo") return <ProductsAdminView />;
  if (access.kind === "forbidden") return <NoAccess title="Produtos NUMI" />;
  return (
    <div>
      <GestaoHeader
        title="Produtos NUMI"
        description="Produtos oficiais do Marketplace e do Estúdio. Publicar aqui é a aprovação: o produto aparece para as alunas. Nunca inventar preço, comissão, benefício ou condição: sem dado conferido, fica “A confirmar”. Produtos não são apagados; despublicar tira do app."
      />
      <ContentArea kind="produto" />
    </div>
  );
}
