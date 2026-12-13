"use client";

/**
 * Catálogo de produtos EFETIVO (D192): oficiais = base do repositório + publicado na Gestão, decidido NO
 * SERVIDOR e repassado aqui; demonstrativos continuam os de `src/demo` (só aparecem na demo/prévia, pelo escopo).
 * Sem provedor (demo local, testes), vale o catálogo do repositório.
 */
import { createContext, useContext, useMemo } from "react";
import { createProductCatalog, INCLUDE_DEMO_PRODUCTS, productCatalog, type ProductCatalog, type ProductScope } from "@/lib/products";
import { isApprovedOfficial } from "@/lib/products/display";
import { DEMO_PRODUCTS } from "@/demo/products";
import type { Product } from "@/lib/products/types";

const Ctx = createContext<ProductCatalog>(productCatalog);

/**
 * `scope="publicado"` (aluna real fora da prévia, decidido no servidor): só oficiais APROVADOS, sem demonstrativos —
 * usado pelo Estúdio IA (D193), para nunca oferecer produto de exemplo ou ficha não aprovada a uma aluna real.
 */
export function ProductCatalogProvider({ official, scope = "completo", children }: { official: Product[] | null; scope?: ProductScope; children: React.ReactNode }) {
  const value = useMemo(() => {
    if (scope === "publicado") return createProductCatalog((official ?? productCatalog.official()).filter(isApprovedOfficial), null);
    return official ? createProductCatalog(official, INCLUDE_DEMO_PRODUCTS ? DEMO_PRODUCTS : null) : productCatalog;
  }, [official, scope]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useProductCatalog = () => useContext(Ctx);
