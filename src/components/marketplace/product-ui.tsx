"use client";

import Image from "next/image";
import Link from "next/link";
import { Heart, ImageOff, Star } from "lucide-react";
import { Badge, DemoBadge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { AVAILABILITY_LABEL, commercialInfo, coverOf, formatRating, originLabel, ratingLabel, visibleRating } from "@/lib/products/display";
import type { Availability, Product, Rating } from "@/lib/products/types";
import { cn } from "@/lib/cn";

/** Foto do produto ou fallback visual (nunca imagem inventada). `contain` = sem cortar o produto. */
export function ProductVisual({
  product,
  className,
  sizes = "(max-width: 640px) 40vw, 280px",
  eager,
  fit = "cover",
}: {
  product: Product;
  className?: string;
  sizes?: string;
  eager?: boolean;
  fit?: "cover" | "contain";
}) {
  const img = coverOf(product);
  return (
    <span className={cn("relative grid place-items-center overflow-hidden text-accent", fit === "contain" ? "bg-paper" : "bg-blush", className)}>
      {img ? (
        <Image
          src={img.src}
          alt={img.alt}
          fill
          sizes={sizes}
          loading={eager ? "eager" : "lazy"}
          className={cn("object-center", fit === "contain" ? "object-contain" : "object-cover")}
        />
      ) : (
        <span className="px-2 text-center">
          <ImageOff aria-hidden className="mx-auto size-7" strokeWidth={1.5} />
          <span className="mt-1 block text-[0.65rem] font-medium leading-tight text-muted">Sem foto cadastrada</span>
        </span>
      )}
    </span>
  );
}

const AVAILABILITY_TONE: Record<Availability, "success" | "warning" | "neutral"> = {
  disponivel: "success",
  em_breve: "neutral",
  indisponivel: "warning",
  a_confirmar: "neutral",
};

export function AvailabilityBadge({ availability }: { availability: Availability }) {
  return <Badge tone={AVAILABILITY_TONE[availability]}>{AVAILABILITY_LABEL[availability]}</Badge>;
}

export function OriginBadge({ product }: { product: Product }) {
  const o = originLabel(product);
  return o.demo ? <DemoBadge label={o.label} /> : <Badge tone="brand">{o.label}</Badge>;
}

export function SaveButton({ product, saved, onToggle, className }: { product: Product; saved: boolean; onToggle: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={saved}
      aria-label={saved ? `Remover ${product.name} dos salvos` : `Salvar ${product.name}`}
      className={cn("grid size-11 shrink-0 place-items-center rounded-full", className)}
    >
      <span className={cn("grid size-8 place-items-center rounded-full bg-card shadow-card ring-1 ring-line", saved ? "text-accent" : "text-muted")}>
        <Heart aria-hidden className={cn("size-4", saved && "fill-brand")} />
      </span>
    </button>
  );
}

/** 5 estrelas em borgonha, cada uma preenchida na proporção da nota (4,9 → a última 90%). */
export function RatingStars({ value, className }: { value: number; className?: string }) {
  return (
    <span aria-hidden className={cn("inline-flex shrink-0 items-center gap-px", className)}>
      {[0, 1, 2, 3, 4].map((i) => {
        const fill = Math.max(0, Math.min(1, value - i));
        return (
          <span key={i} className="relative inline-block size-[0.8rem]">
            <Star className="absolute inset-0 size-full text-accent/30" strokeWidth={1.75} />
            <span className="absolute inset-y-0 left-0 overflow-hidden" style={{ width: `${fill * 100}%` }}>
              <Star className="size-[0.8rem] max-w-none fill-brand text-accent" strokeWidth={1.75} />
            </span>
          </span>
        );
      })}
    </span>
  );
}

/**
 * “★★★★★ 4,9 · 254 avaliações” — avaliações, nunca vendas.
 * `stacked` (card estreito): estrelas e nota numa linha, avaliações na de baixo (estrutura igual em todos os cards).
 */
export function RatingLine({ rating, className, stacked }: { rating: Rating; className?: string; stacked?: boolean }) {
  const count = ratingLabel(rating).split(" · ")[1];
  return (
    <p
      className={cn("text-xs text-muted", stacked ? "flex flex-col gap-0.5" : "flex flex-wrap items-center gap-x-1.5 gap-y-0.5", className)}
      aria-label={`Nota ${formatRating(rating.value)} de 5, ${count}`}
    >
      <span aria-hidden className="inline-flex items-center gap-1">
        <RatingStars value={rating.value} />
        <span className="font-semibold text-fg">{formatRating(rating.value)}</span>
      </span>
      <span aria-hidden className="whitespace-nowrap">
        {stacked ? "" : "· "}
        {count}
      </span>
    </p>
  );
}

/**
 * Preço · comissão · afiliação, com “A confirmar” para tudo que não foi verificado.
 * USO INTERNO (painel da equipe): a interface da aluna não mostra comissão nesta fase.
 */
export function CommercialRow({ product, compact }: { product: Product; compact?: boolean }) {
  const c = commercialInfo(product);
  const items = [
    { k: "Preço", v: c.price },
    { k: "Comissão", v: c.commission },
    { k: "Afiliação", v: c.affiliation },
  ];
  return (
    <dl className={cn("grid gap-1.5", compact ? "grid-cols-1 text-[0.7rem]" : "grid-cols-1 text-xs min-[380px]:grid-cols-3")}>
      {items.map(({ k, v }) => (
        <div key={k} className={cn("flex min-w-0 items-baseline justify-between gap-2", !compact && "min-[380px]:block min-[380px]:rounded-xl min-[380px]:border min-[380px]:border-line min-[380px]:p-2.5")}>
          <dt className="text-muted">{k}</dt>
          <dd className={cn("truncate font-medium", v.confirmed ? "text-fg" : "text-subtle")}>{v.label}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Preço confirmado em destaque; sem dado verificado, “Preço a confirmar” (nunca número fictício). */
export function PriceTag({ product, className }: { product: Product; className?: string }) {
  const price = commercialInfo(product).price;
  return price.confirmed ? (
    <p className={cn("font-bold tabular-nums tracking-tight text-accent", className)}>{price.label}</p>
  ) : (
    <p className="text-xs font-medium text-subtle">Preço a confirmar</p>
  );
}

/**
 * Card de produto (grade do Marketplace): foto 1:1, nome em até 2 linhas, nota e avaliações,
 * preço e “Ver produto”. Sem comissão, desconto ou promessa de ganho.
 */
export function ProductCard({ product, saved, onToggleSave, eager }: { product: Product; saved: boolean; onToggleSave: () => void; eager?: boolean }) {
  const href = `/marketplace/${product.id}`;
  const rating = visibleRating(product);
  const origin = originLabel(product);
  return (
    <article className="flex h-full min-w-0 flex-col overflow-hidden rounded-2xl border border-line bg-card shadow-card">
      <div className="relative">
        <Link href={href} tabIndex={-1} aria-hidden className="block">
          <ProductVisual
            product={product}
            fit="contain"
            eager={eager}
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 240px"
            className="aspect-square w-full rounded-t-2xl"
          />
        </Link>
        <SaveButton product={product} saved={saved} onToggle={onToggleSave} className="absolute right-0.5 top-0.5" />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5 border-t border-line p-2.5 sm:p-3">
        <h3 className="line-clamp-2 min-h-[2lh] text-sm font-semibold leading-snug text-fg" title={product.name}>
          <Link href={href} className="hover:text-accent">
            {product.name}
          </Link>
        </h3>
        {origin.demo ? <DemoBadge label="Demonstrativo" /> : product.approval !== "aprovado" ? <p className="text-xs text-muted">Cadastro em preenchimento</p> : null}
        {rating ? <RatingLine rating={rating} stacked /> : null}
        <div className="mt-auto space-y-2 pt-1">
          <PriceTag product={product} className="text-base sm:text-lg" />
          <ButtonLink href={href} size="sm" aria-label={`Ver produto: ${product.name}`} className="min-h-10 w-full">
            Ver produto
          </ButtonLink>
        </div>
      </div>
    </article>
  );
}
