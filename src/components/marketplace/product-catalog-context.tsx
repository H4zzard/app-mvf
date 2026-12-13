"use client";

/**
 * Catálogo de produtos EFETIVO (D192): oficiais = base do repositório + publicado na Gestão, decidido NO
 * SERVIDOR e repassado aqui; demonstrativos continuam os de `src/demo` (só aparecem na demo/prévia, pelo escopo).
 * Sem provedor (demo local, testes), vale o catálogo do repositório.
 */
import { createContext, useContext, useMemo } from "react";
import { createProductCatalog, INCLUDE_DEMO_PRODUCTS, productCatalog, type ProductCatalog } from "@/lib/products";
import { DEMO_PRODUCTS } from "@/demo/products";
import type { Product } from "@/lib/products/types";

const Ctx = createContext<ProductCatalog>(productCatalog);

export function ProductCatalogProvider({ official, children }: { official: Product[] | null; children: React.ReactNode }) {
  const value = useMemo(() => (official ? createProductCatalog(official, INCLUDE_DEMO_PRODUCTS ? DEMO_PRODUCTS : null) : productCatalog), [official]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useProductCatalog = () => useContext(Ctx);
