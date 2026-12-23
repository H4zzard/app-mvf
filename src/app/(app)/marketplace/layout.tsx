import { Suspense } from "react";
import PageLoading from "@/app/(app)/loading";
import { FeaturePlaceholder } from "@/components/feature-placeholder";
import { ProductListsProvider } from "@/components/marketplace/product-lists";
import { marketplaceAccess } from "@/lib/products/access";
import { ProductCatalogProvider } from "@/components/marketplace/product-catalog-context";
import { officialProductsForClient } from "@/lib/gestao-conteudo/published";

/**
 * Portão do Marketplace (lista e detalhe), decidido NO SERVIDOR.
 * Alunas reais veem só produtos oficiais aprovados; demo/prévia veem o catálogo completo.
 * Salvos e “Meus produtos” vivem em memória enquanto a aluna navega no app.
 */
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<PageLoading />}>
      <Gate>{children}</Gate>
    </Suspense>
  );
}

async function Gate({ children }: { children: React.ReactNode }) {
  const access = await marketplaceAccess();
  if (!access) return <FeaturePlaceholder featureId="marketplace" />;
  // Oficiais efetivos (base + publicado na Gestão, D192), decididos aqui.
  const official = await officialProductsForClient();
  return (
    <ProductCatalogProvider official={official}>
      <ProductListsProvider scope={access.scope} studioAvailable={access.studioAvailable} studioOfficialOnly={access.studioOfficialOnly} numiOffer={access.numiOffer}>
        {children}
      </ProductListsProvider>
    </ProductCatalogProvider>
  );
}
