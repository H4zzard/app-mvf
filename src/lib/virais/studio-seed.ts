/**
 * Ponte Vídeos Virais → Estúdio IA (botão “Modelar vídeo”). Puro.
 *
 * Leva só o que está CADASTRADO: identificação do vídeo, produto, legenda e roteiro/transcrição
 * autorizados. Nada é analisado do vídeo (o app não analisa mídia). A legenda e o roteiro chegam
 * como REFERÊNCIA exibida; nunca viram fala sozinhos. Preço nunca vai para o Estúdio.
 */
import type { StudioProductSeed } from "../products/studio-bridge.ts";
import type { ViralCard } from "./types.ts";

export interface ViralStudioContext {
  id: string;
  title: string;
  caption: string | null;
  script: { kind: "transcricao" | "roteiro"; text: string } | null;
  productName: string | null;
  /** Produto externo (não cadastrado no Marketplace MVF). */
  externalProduct: boolean;
}

export interface ViralSeed {
  from: string;
  target: "animar" | "roteiros";
  productName?: string;
  product?: StudioProductSeed;
  format?: "avatar" | "maos_produto";
  viral: ViralStudioContext;
}

/** Avatar → Animador; demais formatos (ou não informado) → Roteiros para gravar. */
export function studioTargetFor(card: Pick<ViralCard, "format">): "animar" | "roteiros" {
  return card.format === "avatar_ia" ? "animar" : "roteiros";
}

export function viralStudioSeed(card: ViralCard, marketplaceProduct?: StudioProductSeed): ViralSeed {
  const target = studioTargetFor(card);
  const external = !!card.product && !marketplaceProduct;
  return {
    from: `Vídeo viral · ${card.title}`,
    target,
    ...(marketplaceProduct ? { product: marketplaceProduct } : card.product ? { productName: card.product.name.slice(0, 60) } : {}),
    ...(card.format === "avatar_ia" ? { format: "avatar" as const } : card.format === "maos_produto" ? { format: "maos_produto" as const } : {}),
    viral: {
      id: card.id,
      title: card.title,
      caption: card.caption,
      script: card.script,
      productName: card.product?.name ?? null,
      externalProduct: external,
    },
  };
}

export const studioPathFor = (target: "animar" | "roteiros") => (target === "animar" ? "/estudio-ia/animar" : "/estudio-ia/roteiros");
