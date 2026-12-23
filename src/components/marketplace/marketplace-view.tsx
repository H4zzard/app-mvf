"use client";

import { useLayoutEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ChevronRight, Info, Lightbulb, SearchX, SlidersHorizontal, Sparkles, Wallet } from "lucide-react";
import { PostIqOfferDialog } from "@/components/postiq/postiq-offer-dialog";
import { usePlan } from "@/components/plan/plan-provider";
import { ChipGroup, SearchField } from "@/components/ui/chips";
import { Badge, DemoBadge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { Segmented } from "@/components/ui/segmented";
import { isVisibleIn } from "@/lib/products";
import { useProductCatalog } from "./product-catalog-context";
import { AVAILABILITY_LABEL, CATEGORY_LABEL, COLLECTION_LABEL, byDisplayOrder, isNumiOffer, originLabel, sectionSourceNote } from "@/lib/products/display";
import { DEFAULT_PRODUCT_FILTERS, activeProductFilterCount, filterProductList, type ProductFilters, type ProductList } from "@/lib/products/filters";
import { recommendProducts } from "@/lib/products/recommend";
import type { Availability, Product, ProductCategory, ProductOrigin } from "@/lib/products/types";
import { cn } from "@/lib/cn";
import { MyProducts } from "./my-products";
import { ProductCard, ProductVisual } from "./product-ui";
import { useProductActions } from "./use-product-actions";
import { NumiFeaturedCard, numiDiscountLabel } from "./numi-offer";

/**
 * Produtos (Marketplace). Alunas reais: só oficiais APROVADOS (decidido no servidor, no layout).
 * Demo/prévia: também os demonstrativos, sempre rotulados. Produtos NUMI no topo com o desconto da turma (D204).
 * Sem comissão, desconto ou promessa de ganho; preço e avaliações só com dado informado pela equipe.
 */
export function MarketplaceView() {
  const productCatalog = useProductCatalog();
  const { profile } = usePlan();
  const { saved, mine, toggleSave, scope, persistsNote, numiOffer } = useProductActions();
  const full = scope === "completo";
  const all = useMemo(() => productCatalog.all().filter((p) => isVisibleIn(p, scope)), [productCatalog, scope]);
  const [tab, setTab] = useState<ProductList>("todos");
  const [f, setF] = useState<Omit<ProductFilters, "list" | "saved" | "mine">>({
    query: DEFAULT_PRODUCT_FILTERS.query,
    category: "todas",
    origin: "todas",
    availability: "todas",
  });
  const [showFilters, setShowFilters] = useState(false);
  // “Ver mais produtos” → pop-up da PostIQ (D198). Tela escondida por <Activity>: fecha ao sair.
  const [offer, setOffer] = useState(false);
  useLayoutEffect(() => () => setOffer(false), []);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));
  const filters: ProductFilters = { ...f, list: tab, saved, mine };
  const activeCount = activeProductFilterCount(filters);
  const browsing = tab === "todos" && !f.query.trim() && activeCount === 0;
  const results = byDisplayOrder(filterProductList(all, filters));
  const recs = useMemo(() => (full ? recommendProducts(all, profile) : []), [all, full, profile]);
  const selected = productCatalog.collection("selecionados").filter((p) => isVisibleIn(p, scope));
  const news = full ? productCatalog.news() : [];
  // Produtos NUMI (D204): seção no topo do Explorar para todas, com o link de desconto da turma (servidor).
  const numi = byDisplayOrder(productCatalog.numi().filter((p) => isNumiOffer(p) && !p.collections?.length));
  const demo = full ? productCatalog.demo() : [];
  const categories = [...new Set(all.map((p) => p.category).filter((c): c is ProductCategory => c !== null))];
  const sourceNote = sectionSourceNote(selected);
  const clear = () => setF({ query: "", category: "todas", origin: "todas", availability: "todas" });

  const grid = (items: Product[], eagerFirst = 0) => (
    <ul className="grid grid-cols-2 gap-x-3 gap-y-4 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
      {items.map((p, i) => (
        <li key={p.id} className="min-w-0">
          <ProductCard product={p} saved={saved.includes(p.id)} onToggleSave={() => toggleSave(p.id)} eager={i < eagerFirst} />
        </li>
      ))}
    </ul>
  );

  return (
    <div className="min-w-0 max-w-full space-y-5">
      <PageHeader
        title="Produtos"
        description="Descubra produtos para explorar nas suas próximas estratégias de conteúdo."
        actions={
          full ? (
            <ButtonLink href="/minhas-vendas" variant="secondary">
              <Wallet aria-hidden className="size-4" />
              Minhas vendas
            </ButtonLink>
          ) : undefined
        }
      />

      <Segmented
        label="Seções de Produtos"
        value={tab}
        onChange={setTab}
        options={[
          { value: "todos", label: "Explorar" },
          { value: "salvos", label: "Salvos", count: saved.length },
          { value: "meus", label: "Meus produtos", short: "Meus", count: mine.length },
        ]}
      />

      {tab === "meus" ? (
        <MyProducts onExplore={() => setTab("todos")} />
      ) : (
        <>
          <div className="space-y-3">
            <div className="flex gap-2">
              <div className="min-w-0 flex-1">
                <SearchField value={f.query} onChange={(v) => set("query", v)} placeholder="Buscar produto" label="Buscar produtos" />
              </div>
              {full ? (
                <Button
                  variant="secondary"
                  className="shrink-0 px-3.5"
                  onClick={() => setShowFilters((v) => !v)}
                  aria-expanded={showFilters}
                  aria-controls="filtros-produtos"
                  aria-label={`Filtros${activeCount ? ` (${activeCount} ativos)` : ""}`}
                >
                  <SlidersHorizontal aria-hidden className="size-4" />
                  <span className="hidden min-[380px]:inline">Filtros</span>
                  {activeCount ? <span className="grid size-5 place-items-center rounded-full bg-brand text-[0.7rem] text-paper">{activeCount}</span> : null}
                </Button>
              ) : null}
            </div>
            {categories.length ? (
              <ChipGroup
                label="Categorias"
                value={f.category}
                onChange={(v) => set("category", v)}
                options={[{ value: "todas" as const, label: "Todas" }, ...categories.map((c) => ({ value: c as ProductCategory | "todas", label: CATEGORY_LABEL[c] }))]}
              />
            ) : null}
            {full && showFilters ? (
              <div id="filtros-produtos" className="space-y-3 rounded-2xl border border-line bg-card p-3.5">
                <div>
                  <p className="mb-2 text-xs font-semibold text-fg">Origem</p>
                  <ChipGroup
                    label="Origem"
                    wrap
                    value={f.origin}
                    onChange={(v) => set("origin", v)}
                    options={[
                      { value: "todas" as ProductOrigin | "todas", label: "Todas" },
                      { value: "oficial", label: "Oficiais" },
                      { value: "demonstrativo", label: "Demonstrativos" },
                    ]}
                  />
                </div>
                <div>
                  <p className="mb-2 text-xs font-semibold text-fg">Disponibilidade</p>
                  <ChipGroup
                    label="Disponibilidade"
                    wrap
                    value={f.availability}
                    onChange={(v) => set("availability", v)}
                    options={[
                      { value: "todas" as Availability | "todas", label: "Todas" },
                      ...(Object.keys(AVAILABILITY_LABEL) as Availability[]).map((a) => ({ value: a as Availability | "todas", label: a === "a_confirmar" ? "A confirmar" : AVAILABILITY_LABEL[a] })),
                    ]}
                  />
                </div>
                {activeCount ? (
                  <Button variant="ghost" size="sm" onClick={clear}>
                    Limpar filtros
                  </Button>
                ) : null}
              </div>
            ) : null}
          </div>

          {browsing ? (
            <div className="space-y-7">
              {numi.length ? (
                <section aria-labelledby="mk-numi" className="space-y-3">
                  <div>
                    <h2 id="mk-numi" className="font-serif text-xl font-semibold text-fg">
                      Produtos NUMI
                    </h2>
                    <p className="text-sm text-muted">Compre na loja oficial NUMI com {numiDiscountLabel(numiOffer)}.</p>
                  </div>
                  <ul className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                    {numi.map((p, i) => (
                      <li key={p.id} className="min-w-0">
                        <NumiFeaturedCard product={p} offer={numiOffer} eager={i === 0} />
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}

              {selected.length ? (
                <section aria-labelledby="mk-selecionados" className="space-y-3">
                  <div>
                    <h2 id="mk-selecionados" className="font-serif text-xl font-semibold text-fg">
                      {COLLECTION_LABEL.selecionados.title}
                    </h2>
                    {sourceNote ? <p className="text-xs text-muted">{sourceNote}</p> : null}
                  </div>
                  {grid(selected, 4)}
                  <div className="flex flex-col items-center gap-1.5 pt-2 text-center">
                    <Button onClick={() => setOffer(true)} aria-haspopup="dialog">
                      <Sparkles aria-hidden className="size-4" />
                      Ver mais produtos
                    </Button>
                    <p className="text-xs text-muted">Mais produtos para divulgar na PostIQ, a nossa IA de vídeos.</p>
                  </div>
                </section>
              ) : (
                <EmptyState icon={Info} title="Catálogo em preparação" description="Os produtos aparecem aqui assim que a equipe cadastrar." />
              )}

              {full ? <Recommendations recs={recs} hasProfile={Boolean(profile)} /> : null}

              {news.length ? (
                <section aria-labelledby="mk-novidades" className="space-y-3">
                  <h2 id="mk-novidades" className="font-serif text-xl font-semibold text-fg">
                    Novidades
                  </h2>
                  <Rail items={news.map((p) => ({ product: p, note: p.shortDescription }))} />
                </section>
              ) : null}

              {demo.length ? (
                <section aria-labelledby="mk-demo" className="space-y-3">
                  <div>
                    <h2 id="mk-demo" className="flex flex-wrap items-center gap-2 font-serif text-xl font-semibold text-fg">
                      Para treinar
                    </h2>
                    <p className="text-sm text-muted">Produtos de exemplo, sem marca real, para praticar o caminho até o Estúdio IA.</p>
                  </div>
                  {grid(demo)}
                </section>
              ) : null}
            </div>
          ) : results.length ? (
            <section aria-label="Resultados" className="space-y-3">
              <p className="text-sm text-muted" aria-live="polite">
                {results.length === 1 ? "1 produto" : `${results.length} produtos`}
                {tab === "salvos" ? ` salvos · ${persistsNote.charAt(0).toLowerCase()}${persistsNote.slice(1)}` : ""}
              </p>
              {grid(results, 4)}
            </section>
          ) : (
            <EmptyState
              icon={SearchX}
              title={tab === "salvos" && saved.length === 0 ? "Você ainda não salvou produtos" : "Nenhum produto encontrado"}
              description={tab === "salvos" && saved.length === 0 ? "Toque no coração de um produto para guardar aqui." : "Tente outra busca, categoria ou filtro."}
              action={
                <Button
                  variant="secondary"
                  onClick={() => {
                    clear();
                    setTab("todos");
                  }}
                >
                  Ver todos
                </Button>
              }
            />
          )}
        </>
      )}
      {offer ? <PostIqOfferDialog trigger="mais-produtos" onClose={() => setOffer(false)} /> : null}
    </div>
  );
}

function Recommendations({ recs, hasProfile }: { recs: ReturnType<typeof recommendProducts>; hasProfile: boolean }) {
  if (!hasProfile) {
    return (
      <Link href="/onboarding" className="flex items-center gap-3 rounded-2xl border border-line bg-card p-4 shadow-card transition-colors hover:border-brand/30">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-blush text-accent">
          <Lightbulb aria-hidden className="size-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-fg">Quer sugestões para o seu jeito de gravar?</span>
          <span className="block text-xs text-muted">Responda o onboarding e recomendamos produtos e formatos.</span>
        </span>
        <ChevronRight aria-hidden className="size-4 shrink-0 text-muted" />
      </Link>
    );
  }
  if (!recs.length) return null;
  return (
    <section aria-labelledby="mk-recomendados" className="space-y-3">
      <div>
        <h2 id="mk-recomendados" className="font-serif text-xl font-semibold text-fg">
          Recomendados para você
        </h2>
        <p className="text-sm text-muted">Pelo seu jeito de gravar e pelo seu momento. Não é previsão de vendas.</p>
      </div>
      <Rail items={recs.map((r) => ({ product: r.product, note: r.reasons[0], idea: r.idea }))} />
    </section>
  );
}

/** Trilho horizontal (rola no celular, quebra em grade no desktop). */
function Rail({ items }: { items: { product: Product; note?: string; idea?: string }[] }) {
  return (
    <ul className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-4 [&::-webkit-scrollbar]:hidden">
      {items.map(({ product: p, note, idea }) => (
        <li key={p.id} className="w-[15.5rem] shrink-0 snap-start sm:w-auto">
          <Link href={`/marketplace/${p.id}`} className="flex h-full gap-3 rounded-2xl border border-line bg-card p-3 shadow-card transition-colors hover:border-brand/30">
            <ProductVisual product={p} className="size-16 shrink-0 rounded-xl" sizes="64px" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold text-fg">{p.name}</span>
              <span className="mt-0.5 flex flex-wrap gap-1">
                {p.origin === "demonstrativo" ? <DemoBadge label="Demonstrativo" /> : <Badge tone="brand">{originLabel(p).label}</Badge>}
              </span>
              {note ? <span className="mt-1 line-clamp-2 block text-xs text-muted">{note}</span> : null}
              {idea ? <span className={cn("mt-1 block text-xs font-medium text-accent")}>{idea}</span> : null}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
