"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";
import type { ProductScope } from "@/lib/products";
import type { NumiOffer } from "@/config/numi-desconto";

/**
 * Salvos e “Meus produtos” para alunas REAIS (fora da demo), em MEMÓRIA da sessão do app.
 * Não há persistência real ainda (CLAUDE.md, proibição 4: nada de localStorage) — a tela avisa
 * que as listas somem ao recarregar. Na demo/prévia, o estado vem do DemoProvider.
 * O escopo (o que a aluna pode ver) e o acesso ao Estúdio são decididos NO SERVIDOR.
 */
interface ProductListsValue {
  scope: ProductScope;
  studioAvailable: boolean;
  studioOfficialOnly: boolean;
  /** Link NUMI com desconto da turma (decidido no servidor, D204). */
  numiOffer: NumiOffer;
  saved: string[];
  mine: string[];
  toggleSave: (id: string) => void;
  setPromote: (id: string, on: boolean) => void;
}

const ProductListsContext = createContext<ProductListsValue | null>(null);

export function ProductListsProvider({ scope, studioAvailable, studioOfficialOnly, numiOffer, children }: { scope: ProductScope; studioAvailable: boolean; studioOfficialOnly: boolean; numiOffer: NumiOffer; children: React.ReactNode }) {
  const [saved, setSaved] = useState<string[]>([]);
  const [mine, setMine] = useState<string[]>([]);
  const toggleSave = useCallback((id: string) => setSaved((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id])), []);
  const setPromote = useCallback((id: string, on: boolean) => setMine((l) => (on ? (l.includes(id) ? l : [...l, id]) : l.filter((x) => x !== id))), []);
  const value = useMemo(() => ({ scope, studioAvailable, studioOfficialOnly, numiOffer, saved, mine, toggleSave, setPromote }), [scope, studioAvailable, studioOfficialOnly, numiOffer, saved, mine, toggleSave, setPromote]);
  return <ProductListsContext.Provider value={value}>{children}</ProductListsContext.Provider>;
}

export function useProductLists(): ProductListsValue {
  const ctx = useContext(ProductListsContext);
  if (!ctx) throw new Error("useProductLists deve ser usado dentro de <ProductListsProvider> (layout do Marketplace).");
  return ctx;
}
