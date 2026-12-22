"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { cn } from "@/lib/cn";

export interface CarouselSlide {
  position: number;
  src: string;
  mobileSrc: string | null;
  alt: string;
  href: string | null;
  external: boolean;
}

const INTERVAL_MS = 6000;

/**
 * Carrossel do topo (D199): retângulo de cantos arredondados, proporção 3:1 (2:1 no celular quando TODOS os slides
 * ligados têm versão de celular, para o banner não mudar de altura). Desliza com o dedo (scroll-snap), passa sozinho
 * a cada 6 s com botão de pausa, pausa ao passar o mouse/focar e não anda com “reduzir movimento”.
 */
export function BannerCarousel({ slides, label }: { slides: CarouselSlide[]; label: string }) {
  const track = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [reduced, setReduced] = useState(false);
  const many = slides.length > 1;
  const mobileArt = slides.every((s) => s.mobileSrc);

  const go = useCallback((i: number) => {
    const el = track.current;
    if (!el) return;
    const n = el.children.length;
    const to = ((i % n) + n) % n;
    el.scrollTo({ left: to * el.clientWidth, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, []);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduced(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    if (!many || paused || hovered || reduced) return;
    const t = window.setInterval(() => {
      if (!document.hidden) go(index + 1);
    }, INTERVAL_MS);
    return () => window.clearInterval(t);
  }, [many, paused, hovered, reduced, index, go]);

  function onScroll() {
    const el = track.current;
    if (!el || !el.clientWidth) return;
    const i = Math.round(el.scrollLeft / el.clientWidth);
    if (i !== index) setIndex(i);
  }

  return (
    <section
      aria-roledescription="carrossel"
      aria-label={label}
      className="min-w-0"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocusCapture={() => setHovered(true)}
      onBlurCapture={() => setHovered(false)}
    >
      <div className="relative overflow-hidden rounded-2xl bg-surface shadow-raised ring-1 ring-line sm:rounded-3xl">
        <div
          ref={track}
          onScroll={onScroll}
          className={cn(
            "flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
            mobileArt ? "aspect-[2/1] sm:aspect-[3/1]" : "aspect-[3/1]",
          )}
        >
          {slides.map((s, i) => (
            <div
              key={s.position}
              role="group"
              aria-roledescription="slide"
              aria-label={`${i + 1} de ${slides.length}`}
              inert={many && i !== index}
              className="relative h-full w-full shrink-0 snap-center snap-always"
            >
              <SlideBody slide={s} mobileArt={mobileArt} eager={i === 0} />
            </div>
          ))}
        </div>
        {many ? (
          <>
            <button
              type="button"
              onClick={() => go(index - 1)}
              aria-label="Banner anterior"
              className="absolute left-2 top-1/2 hidden size-10 -translate-y-1/2 place-items-center rounded-full bg-wine-deep/45 text-paper ring-1 ring-paper/25 backdrop-blur transition-colors hover:bg-wine-deep/70 sm:grid"
            >
              <ChevronLeft aria-hidden className="size-5" />
            </button>
            <button
              type="button"
              onClick={() => go(index + 1)}
              aria-label="Próximo banner"
              className="absolute right-2 top-1/2 hidden size-10 -translate-y-1/2 place-items-center rounded-full bg-wine-deep/45 text-paper ring-1 ring-paper/25 backdrop-blur transition-colors hover:bg-wine-deep/70 sm:grid"
            >
              <ChevronRight aria-hidden className="size-5" />
            </button>
          </>
        ) : null}
      </div>
      {many ? (
        <div className="mt-1 flex items-center justify-center">
          {slides.map((s, i) => (
            <button
              key={s.position}
              type="button"
              onClick={() => go(i)}
              aria-label={`Ir para o banner ${i + 1}`}
              aria-current={i === index ? "true" : undefined}
              className="grid size-10 place-items-center"
            >
              <span aria-hidden className={cn("h-2 rounded-full transition-all", i === index ? "w-6 bg-brand" : "w-2 bg-line-strong")} />
            </button>
          ))}
          {!reduced ? (
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              aria-label={paused ? "Retomar a troca automática dos banners" : "Pausar a troca automática dos banners"}
              className="grid size-10 place-items-center text-muted hover:text-fg"
            >
              {paused ? <Play aria-hidden className="size-3.5" /> : <Pause aria-hidden className="size-3.5" />}
            </button>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

function SlideBody({ slide, mobileArt, eager }: { slide: CarouselSlide; mobileArt: boolean; eager: boolean }) {
  const picture = (
    <picture>
      {mobileArt && slide.mobileSrc ? <source media="(max-width: 639px)" srcSet={slide.mobileSrc} /> : null}
      {/* Arte do Storage (nome único por envio), sem o otimizador de imagens. */}
      <img
        src={slide.src}
        alt={slide.alt}
        loading={eager ? "eager" : "lazy"}
        fetchPriority={eager ? "high" : undefined}
        draggable={false}
        className="absolute inset-0 size-full object-cover"
      />
    </picture>
  );
  if (!slide.href) return picture;
  const cls =
    "absolute inset-0 block outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand";
  if (slide.external)
    return (
      <a href={slide.href} target="_blank" rel="noopener noreferrer" className={cls}>
        {picture}
        <span className="sr-only"> (abre em nova aba)</span>
      </a>
    );
  return (
    <Link href={slide.href} className={cls}>
      {picture}
    </Link>
  );
}
