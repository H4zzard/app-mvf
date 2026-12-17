"use client";

import { useLayoutEffect, useMemo, useState } from "react";
import { Bookmark, SearchX, Sparkles } from "lucide-react";
import { useOptionalDemo } from "@/components/demo/demo-provider";
import { PostIqOfferDialog } from "@/components/postiq/postiq-offer-dialog";
import { Chip } from "@/components/ui/chips";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import type { PostIqTrigger } from "@/config/postiq-oferta";
import { DEFAULT_VIRAL_QUERY, SORT_LABEL, VIRAL_PAGE_SIZE, filterViralCards, viralFilterOptions, type ViralQuery, type ViralSort } from "@/lib/virais/filters";
import type { ViralCard as ViralCardData } from "@/lib/virais/types";
import { cn } from "@/lib/cn";
import { ViralCard } from "./viral-card";
import { ViralPlayer } from "./viral-player";

/**
 * Salvos: usa o favorito da demo quando existe (memória); para alunas sem a demo, memória da aba.
 * Nos dois casos some ao recarregar (não há persistência real ainda) e a tela diz isso.
 */
function useSavedVirals() {
  const demo = useOptionalDemo();
  const [local, setLocal] = useState<string[]>([]);
  if (demo) return { saved: demo.state.favorites.virals, toggle: (id: string) => demo.dispatch({ type: "favorite/toggle", kind: "virals", id }) };
  return { saved: local, toggle: (id: string) => setLocal((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id])) };
}

const selectClass =
  "min-h-10 max-w-full shrink-0 rounded-lg border border-line bg-card py-0 pl-3 pr-8 text-sm font-medium text-fg hover:border-line-strong focus-visible:outline-2 focus-visible:outline-brand";

/**
 * Biblioteca de Vídeos Virais: cards verticais com GMV, legenda, produto e “Modelar vídeo”.
 * D198: “Modelar vídeo” e “Ver mais vídeos” (fim da lista) abrem o pop-up de assinatura da PostIQ; não vão ao Estúdio.
 */
export function ViralLibrary({ cards, demo }: { cards: ViralCardData[]; demo: boolean }) {
  const { saved, toggle } = useSavedVirals();
  const [query, setQuery] = useState<ViralQuery>(DEFAULT_VIRAL_QUERY);
  const [limit, setLimit] = useState(VIRAL_PAGE_SIZE);
  const [openId, setOpenId] = useState<string | null>(null);
  const [offer, setOffer] = useState<PostIqTrigger | null>(null);
  // Tela escondida por <Activity>: fecha o player (e para o vídeo) e o pop-up ao sair.
  useLayoutEffect(
    () => () => {
      setOpenId(null);
      setOffer(null);
    },
    [],
  );

  const options = useMemo(() => viralFilterOptions(cards), [cards]);
  const savedHere = saved.filter((id) => cards.some((c) => c.id === id));
  const visible = filterViralCards([...cards], query, saved);
  const shown = visible.slice(0, limit);
  const open = cards.find((c) => c.id === openId) ?? null;
  const set = <K extends keyof ViralQuery>(k: K, v: ViralQuery[K]) => {
    setQuery((q) => ({ ...q, [k]: v }));
    setLimit(VIRAL_PAGE_SIZE);
  };

  /** Modelar = PostIQ: fecha o player (se aberto) e abre o pop-up de assinatura. */
  function model() {
    setOpenId(null);
    setOffer("modelar");
  }

  return (
    <div className="min-w-0 max-w-full space-y-4">
      <PageHeader title="Vídeos Virais" description="Encontre referências e inspire-se em conteúdos de alta performance." />

      <div
        className="-mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 [&::-webkit-scrollbar]:hidden"
        role="toolbar"
        aria-label="Filtros dos vídeos"
      >
        <Chip active={!query.onlySaved} onClick={() => set("onlySaved", false)}>
          Todos
        </Chip>
        <Chip active={query.onlySaved} onClick={() => set("onlySaved", true)}>
          <Bookmark aria-hidden className="size-4" />
          Salvos
          <span className={cn("text-xs", query.onlySaved ? "text-on-wine-muted" : "text-subtle")}>{savedHere.length}</span>
        </Chip>
        {options.categories.length ? (
          <div className="shrink-0">
            <select aria-label="Nicho" className={selectClass} value={query.category ?? ""} onChange={(e) => set("category", e.target.value || null)}>
              <option value="">Nicho</option>
              {options.categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        ) : null}
        {options.products.length ? (
          <div className="shrink-0">
            <select aria-label="Produto" className={cn(selectClass, "w-36 sm:w-56")} value={query.product ?? ""} onChange={(e) => set("product", e.target.value || null)}>
              <option value="">Produto</option>
              {options.products.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>
        ) : null}
        {options.sorts.length > 1 ? (
          <div className="shrink-0 sm:ml-auto">
            <select aria-label="Ordenar por" className={selectClass} value={query.sort} onChange={(e) => set("sort", e.target.value as ViralSort)}>
              {options.sorts.map((s) => (
                <option key={s} value={s}>
                  {SORT_LABEL[s]}
                </option>
              ))}
            </select>
          </div>
        ) : null}
      </div>

      <p role="status" aria-live="polite" className="text-xs text-muted">
        {visible.length} {visible.length === 1 ? "vídeo" : "vídeos"}
        {query.onlySaved ? `${visible.length === 1 ? " salvo" : " salvos"} · os salvos ficam só nesta sessão` : ""}
        {demo && cards.some((c) => c.status !== "publicado") ? " · demonstração local: inclui vídeos ainda não publicados" : ""}
      </p>

      {visible.length === 0 ? (
        <EmptyState
          icon={query.onlySaved ? Bookmark : SearchX}
          title={query.onlySaved ? "Nenhum vídeo salvo" : "Nenhum vídeo encontrado"}
          description={query.onlySaved ? "Toque no marcador de um vídeo para salvar nesta sessão." : "Ajuste os filtros para ver mais vídeos."}
          action={
            <Button variant="secondary" onClick={() => setQuery(DEFAULT_VIRAL_QUERY)}>
              Ver todos
            </Button>
          }
        />
      ) : (
        <ul className="grid grid-cols-2 gap-x-3 gap-y-4 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
          {shown.map((c) => (
            <ViralCard
              key={c.id}
              card={c}
              saved={saved.includes(c.id)}
              onPlay={() => setOpenId(c.id)}
              onToggleSave={() => toggle(c.id)}
              onModel={model}
              showStatus={demo}
            />
          ))}
        </ul>
      )}

      {visible.length > shown.length ? (
        <div className="flex justify-center">
          <Button variant="secondary" onClick={() => setLimit((l) => l + VIRAL_PAGE_SIZE)}>
            Mostrar mais vídeos
          </Button>
        </div>
      ) : visible.length && !query.onlySaved ? (
        <div className="flex flex-col items-center gap-1.5 pt-1 text-center">
          <Button onClick={() => setOffer("mais-videos")} aria-haspopup="dialog">
            <Sparkles aria-hidden className="size-4" />
            Ver mais vídeos
          </Button>
          <p className="text-xs text-muted">Mais vídeos virais na PostIQ, a nossa IA de vídeos.</p>
        </div>
      ) : null}

      {open ? (
        <ViralPlayer
          key={open.id}
          card={open}
          saved={saved.includes(open.id)}
          onToggleSave={() => toggle(open.id)}
          onModel={model}
          showStatus={demo}
          onClose={() => setOpenId(null)}
        />
      ) : null}

      {offer ? <PostIqOfferDialog trigger={offer} onClose={() => setOffer(null)} /> : null}
    </div>
  );
}
