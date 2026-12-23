"use client";

import { useCallback } from "react";
import { useRouter } from "next/navigation";
import { useOptionalDemo } from "@/components/demo/demo-provider";
import { useOptionalStudioStore } from "@/components/estudio/studio-store";
import type { RecordingStyle } from "@/lib/studio/contracts";
import { studioProductSeed } from "@/lib/products/studio-bridge";
import type { Product } from "@/lib/products/types";
import { isApprovedOfficial } from "@/lib/products/display";
import { useProductLists } from "./product-lists";

/**
 * Ações de produto compartilhadas por cards, detalhe e “Meus produtos”.
 * Demo/prévia: estado em memória do DemoProvider. Alunas reais: memória da sessão (ProductListsProvider).
 * Nada é gravado. O Estúdio IA só abre onde ele existe (decisão do servidor `studioAccess` + estado do Estúdio, D193).
 */
export function useProductActions() {
  const demo = useOptionalDemo();
  const lists = useProductLists();
  const router = useRouter();
  const dispatch = demo?.dispatch;
  const studio = useOptionalStudioStore();
  const studioDispatch = studio?.dispatch;
  const saved = demo ? demo.state.favorites.products : lists.saved;
  const mine = demo ? demo.state.productsPromoting : lists.mine;
  const studioAvailable = Boolean(studio) && lists.studioAvailable;
  const officialOnly = lists.studioOfficialOnly;
  /** Este produto pode ir ao Estúdio? Conta real: só oficial aprovado (produto de exemplo nunca entra). */
  const studioFor = useCallback((p: Product) => studioAvailable && (!officialOnly || isApprovedOfficial(p)), [studioAvailable, officialOnly]);
  const persistsNote = demo ? "Na demonstração, a lista some ao recarregar a página." : "Por enquanto, a lista fica só nesta sessão e some ao recarregar o app.";

  const listToggle = lists.toggleSave;
  const listPromote = lists.setPromote;
  const toggleSave = useCallback((id: string) => (dispatch ? dispatch({ type: "favorite/toggle", kind: "products", id }) : listToggle(id)), [dispatch, listToggle]);
  const setPromote = useCallback((id: string, on: boolean) => (dispatch ? dispatch({ type: "product/promote", id, on }) : listPromote(id, on)), [dispatch, listPromote]);

  /** Abre “Roteiro” com o briefing do produto preenchido. */
  const toRecording = useCallback(
    (p: Product, style?: RecordingStyle) => {
      if (!studioDispatch || !studioFor(p)) return;
      studioDispatch({ type: "studio/seed", seed: { from: p.name, target: "roteiros", product: studioProductSeed(p), ...(style ? { style } : {}) } });
      router.push("/estudio-ia/roteiros");
    },
    [studioDispatch, router, studioFor],
  );

  /** Abre o Animador com nome e características do produto (ficha e fala ficam como estão). */
  const toAnimator = useCallback(
    (p: Product) => {
      if (!studioDispatch || !studioFor(p)) return;
      studioDispatch({ type: "studio/seed", seed: { from: p.name, target: "animar", product: studioProductSeed(p) } });
      router.push("/estudio-ia/animar");
    },
    [studioDispatch, router, studioFor],
  );

  return { saved, mine, toggleSave, setPromote, toRecording, toAnimator, studioAvailable, studioFor, scope: lists.scope, persistsNote, numiOffer: lists.numiOffer };
}
