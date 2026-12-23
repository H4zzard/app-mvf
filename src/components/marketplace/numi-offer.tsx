"use client";

/**
 * Produtos NUMI com desconto da turma (D204). O link vem do servidor (`marketplaceAccess` → `numiOffer`): turma MVF
 * vê a página de aluna (20%), turma SCALE e equipe a de mentorada (25%). Abre a loja oficial em nova aba; nada da
 * aluna é enviado. Sem preço inventado: o preço com desconto aparece na própria loja.
 */
import Link from "next/link";
import { ExternalLink, Tag } from "lucide-react";
import type { NumiOffer } from "@/config/numi-desconto";
import type { Product } from "@/lib/products/types";
import { buttonClasses, ButtonLink } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/cn";
import { ProductVisual } from "./product-ui";

export const numiDiscountLabel = (o: NumiOffer) => `${o.percent}% de desconto ${o.audience}`;

/** Botão de compra com o desconto da turma (abre a loja oficial NUMI em nova aba). */
export function NumiBuyButton({ offer, className }: { offer: NumiOffer; className?: string }) {
  return (
    <a href={offer.url} target="_blank" rel="noopener noreferrer" className={buttonClasses("primary", "md", cn("min-h-11", className))}>
      Comprar com {offer.percent}% off
      <ExternalLink aria-hidden className="size-4 shrink-0" />
      <span className="sr-only">(abre a loja oficial NUMI em nova aba)</span>
    </a>
  );
}

export function DiscountChip({ offer }: { offer: NumiOffer }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-accent/15 px-2.5 py-1 text-xs font-semibold text-accent">
      <Tag aria-hidden className="size-3.5 shrink-0" />
      {numiDiscountLabel(offer)}
    </span>
  );
}

/** Chamada + descrição da NUMI, por turma (D209). */
export function NumiCopy({ offer }: { offer: NumiOffer }) {
  return (
    <div className="space-y-1">
      <p className="text-sm font-semibold text-accent">{offer.headline}</p>
      <p className="text-sm text-muted">{offer.pitch}</p>
    </div>
  );
}

/** Card em destaque da seção “Produtos NUMI” (topo do Explorar). */
export function NumiFeaturedCard({ product, offer, eager }: { product: Product; offer: NumiOffer; eager?: boolean }) {
  const href = `/marketplace/${product.id}`;
  return (
    <article className="grid min-w-0 grid-cols-[7.5rem_minmax(0,1fr)] overflow-hidden rounded-2xl border border-brand/30 bg-card shadow-card sm:grid-cols-[13rem_minmax(0,1fr)]">
      <Link href={href} tabIndex={-1} aria-hidden className="block">
        <ProductVisual product={product} eager={eager} sizes="(max-width: 640px) 120px, 208px" className="h-full min-h-40 w-full sm:min-h-52" />
      </Link>
      <div className="flex min-w-0 flex-col gap-2 p-3 sm:p-4">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge tone="brand">Oficial NUMI</Badge>
        </div>
        <h3 className="font-serif text-lg font-semibold leading-snug text-fg sm:text-xl">
          <Link href={href} className="hover:text-accent">
            {product.name}
          </Link>
        </h3>
        <NumiCopy offer={offer} />
        <div className="mt-auto flex flex-col gap-2 pt-1 sm:flex-row sm:flex-wrap">
          <NumiBuyButton offer={offer} className="w-full sm:w-auto" />
          <ButtonLink href={href} variant="secondary" aria-label={`Ver produto: ${product.name}`} className="min-h-11 w-full sm:w-auto">
            Ver produto
          </ButtonLink>
        </div>
      </div>
    </article>
  );
}
