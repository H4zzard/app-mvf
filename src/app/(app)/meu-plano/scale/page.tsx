import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import PageLoading from "@/app/(app)/loading";
import { ScalePlanView } from "@/components/plano-scale/scale-plan-view";
import { firstAccessGate } from "@/lib/triagem/access";
import { getViewer } from "@/lib/auth/viewer";
import { marketplaceAccess } from "@/lib/products/access";
import { isVisibleIn } from "@/lib/products";
import { effectiveProductCatalog } from "@/lib/gestao-conteudo/published";
import { isApprovedOfficial } from "@/lib/products/display";
import { studioProductSeed, type StudioProductSeed } from "@/lib/products/studio-bridge";
import { createViralCatalog, viralCatalog } from "@/lib/virais";
import { effectiveViralsForViewer } from "@/lib/gestao-conteudo/published";
import type { PlanProductRef, PlanTools } from "@/lib/plano-scale/content-kit";

export const metadata: Metadata = { title: "Plano MVF SCALE (teste)" };

/**
 * Plano MVF SCALE montado pelo motor determinístico (Etapa 02). SÓ no desenvolvimento (mesmo
 * portão do `/primeiro-acesso`); em produção responde 404 e o Meu Plano atual não muda.
 */
export default function ScalePlanPage() {
  return (
    <Suspense fallback={<PageLoading />}>
      <Gate />
    </Suspense>
  );
}

async function Gate() {
  const gate = await firstAccessGate();
  if (!gate) notFound();
  const { tools, products, studioSeeds, viralCategories } = await planToolsFor();
  return <ScalePlanView tools={tools} products={products} studioSeeds={studioSeeds} viralCategories={viralCategories} persisted={gate.persisted} />;
}

/**
 * Atalhos da jornada (Etapa 04) decididos NO SERVIDOR, com as MESMAS regras das telas de destino:
 * Marketplace (`marketplaceAccess`), Estúdio (demo/prévia) e Vídeos Virais (`viralCatalog.visibleTo`).
 * O navegador recebe só o mínimo do produto (nome, marca, categoria, origem) e, se o Estúdio
 * existir, a ficha que o Marketplace já leva ao Estúdio. Nada de preço, comissão ou link comercial.
 */
async function planToolsFor(): Promise<{
  tools: PlanTools;
  products: PlanProductRef[];
  studioSeeds: Record<string, StudioProductSeed>;
  viralCategories: string[];
}> {
  const [access, viewer] = await Promise.all([marketplaceAccess(), getViewer()]);
  const visible = access ? (await effectiveProductCatalog()).all().filter((p) => isVisibleIn(p, access.scope)) : [];
  const products: PlanProductRef[] = visible.map((p) => ({
    id: p.id,
    name: p.name,
    brand: p.brand,
    category: p.category,
    origin: p.origin,
    approvedOfficial: isApprovedOfficial(p),
  }));
  const studio = Boolean(access?.studioAvailable);
  const studioSeeds = studio ? Object.fromEntries(visible.map((p) => [p.id, studioProductSeed(p)])) : {};
  // Mesma regra de visibilidade da biblioteca, sem gerar URLs de mídia (o plano só precisa saber se há vídeos).
  const cards = viewer.kind === "member" ? createViralCatalog(await effectiveViralsForViewer()).visibleTo("member") : viewer.kind === "demo" ? viralCatalog.visibleTo("demo") : [];
  const viralCategories = [...new Set(cards.map((c) => c.category).filter((c): c is string => Boolean(c)))];
  return { tools: { marketplace: Boolean(access), studio, virais: cards.length > 0 }, products, studioSeeds, viralCategories };
}
