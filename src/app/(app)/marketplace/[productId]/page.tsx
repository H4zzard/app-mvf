import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ProductDetail } from "@/components/marketplace/product-detail";
import { isVisibleIn } from "@/lib/products";
import { effectiveProductCatalog } from "@/lib/gestao-conteudo/published";
import { marketplaceAccess } from "@/lib/products/access";
import PageLoading from "@/app/(app)/loading";

export const metadata: Metadata = { title: "Produto" };

export default function Page({ params }: PageProps<"/marketplace/[productId]">) {
  return (
    <Suspense fallback={<PageLoading />}>
      <ProductPage params={params} />
    </Suspense>
  );
}

async function ProductPage({ params }: { params: PageProps<"/marketplace/[productId]">["params"] }) {
  const { productId } = await params;
  const product = (await effectiveProductCatalog()).get(productId);
  const access = await marketplaceAccess();
  // Sem acesso, o layout já mostra “Em breve”. Produto fora do escopo (demonstrativo/rascunho para aluna real) = 404.
  if (!product || (access && !isVisibleIn(product, access.scope))) notFound();
  return <ProductDetail productId={productId} />;
}
