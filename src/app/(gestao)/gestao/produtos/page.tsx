import type { Metadata } from "next";
import { Suspense } from "react";
import { ProductsAdminView } from "@/components/gestao/products-admin";
import { requireDemoGestao } from "@/lib/admin/gestao-mode";

export const metadata: Metadata = { title: "Produtos NUMI" };

/** Ferramenta DEMONSTRATIVA (memória + exportação): não existe na operação real. */
export default function Page() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Carregando…</p>}>
      <Content />
    </Suspense>
  );
}

/** Conteúdo: lê sessão/URL atrás de <Suspense> (Cache Components). */
async function Content() {
  await requireDemoGestao();
  return <ProductsAdminView />;
}
