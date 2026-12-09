import type { Metadata } from "next";
import { ProductsAdminView } from "@/components/gestao/products-admin";
import { requireDemoGestao } from "@/lib/admin/gestao-mode";

export const metadata: Metadata = { title: "Produtos NUMI" };

/** Ferramenta DEMONSTRATIVA (memória + exportação): não existe na operação real. */
export default async function Page() {
  await requireDemoGestao();
  return <ProductsAdminView />;
}
