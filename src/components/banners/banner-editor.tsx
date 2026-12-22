"use client";

import { useId, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Check, ExternalLink, ImageUp, Loader2, MonitorSmartphone, Smartphone, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  ALT_MAX,
  BANNER_MAX_BYTES,
  BANNER_PLACEMENTS,
  BANNER_SLOTS,
  BANNER_SPECS,
  checkBannerImage,
  isBannerMime,
  isExternalHref,
  LINK_MAX,
  PLACEMENT_LABEL,
  safeBannerHref,
  type BannerConfig,
  type BannerPlacement,
  type BannerSlide,
  type BannerVariant,
} from "@/lib/banners/rules";
import {
  bannerAttachImageAction,
  bannerMoveAction,
  bannerRemoveMobileAction,
  bannerSaveSlideAction,
  bannerUploadUrlAction,
  type BannerActionResult,
} from "@/app/(gestao)/gestao/banners/actions";
import { fmtDateTime } from "@/components/gestao/fmt";
import { cn } from "@/lib/cn";

const inputClass =
  "mt-1 block min-h-11 w-full rounded-lg border border-line-strong bg-card px-3 text-sm text-fg focus-visible:outline-2 focus-visible:outline-brand";

/**
 * Editor dos 4 banners (D199). Cada slide salva sozinho; a revisão é única (outra aba salvou → aviso de conflito).
 * A imagem vai direto ao Storage por URL assinada e o servidor confere tipo, tamanho e medidas antes de usar.
 */
export function BannerEditor({ initial, imageBase }: { initial: BannerConfig; imageBase: string }) {
  const [config, setConfig] = useState(initial);
  const [moves, setMoves] = useState(0);
  const [moveError, setMoveError] = useState<string | null>(null);
  const url = (key: string) => imageBase + key;
  const count = (p: BannerPlacement) => config.slides.filter((s) => s.active && s.desktop && s.placements.includes(p)).length;

  async function move(i: number, dir: -1 | 1) {
    setMoveError(null);
    const r = await bannerMoveAction(i + 1, dir, config.revision);
    if (r.ok) {
      setConfig(r.value);
      setMoves((m) => m + 1);
    } else setMoveError(r.message);
  }

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-line bg-surface p-4 text-sm text-fg">
        <p className="font-semibold">Agora no app das alunas</p>
        <p className="mt-1 text-muted">
          Início: <strong className="text-fg">{count("inicio")}</strong> {count("inicio") === 1 ? "slide ligado" : "slides ligados"} · Aulas:{" "}
          <strong className="text-fg">{count("aulas")}</strong> {count("aulas") === 1 ? "slide ligado" : "slides ligados"}
          {config.updatedAt ? ` · última alteração em ${fmtDateTime(config.updatedAt)}` : ""}
        </p>
        <ul className="mt-3 list-disc space-y-1 pl-5 text-muted">
          <li>Os slides passam sozinhos a cada 6 segundos, na ordem abaixo (1 → 4). Com um slide só, ele fica fixo.</li>
          <li>Slide desligado, sem imagem ou fora do período não aparece. Nenhum slide ligado = o topo fica sem banner.</li>
          <li>Prefira poucas palavras e letras grandes na arte: no celular o banner fica pequeno.</li>
        </ul>
      </section>
      {moveError ? (
        <p role="alert" className="text-sm font-semibold text-accent">
          {moveError}
        </p>
      ) : null}
      <div className="grid gap-5 xl:grid-cols-2">
        {config.slides.map((slide, i) => (
          <SlideCard
            key={`${i}-${moves}`}
            index={i}
            slide={slide}
            revision={config.revision}
            url={url}
            onSaved={setConfig}
            onMove={(dir) => move(i, dir)}
          />
        ))}
      </div>
    </div>
  );
}

interface FormState {
  active: boolean;
  placements: BannerPlacement[];
  alt: string;
  clickable: boolean;
  link: string;
  startsOn: string;
  endsOn: string;
}

const formOf = (s: BannerSlide): FormState => ({
  active: s.active,
  placements: s.placements,
  alt: s.alt,
  clickable: s.clickable,
  link: s.link ?? "",
  startsOn: s.startsOn ?? "",
  endsOn: s.endsOn ?? "",
});

function SlideCard({
  index,
  slide,
  revision,
  url,
  onSaved,
  onMove,
}: {
  index: number;
  slide: BannerSlide;
  revision: number;
  url: (key: string) => string;
  onSaved: (c: BannerConfig) => void;
  onMove: (dir: -1 | 1) => void;
}) {
  const id = useId();
  const position = index + 1;
  const [saved, setSaved] = useState<FormState>(() => formOf(slide));
  const [form, setForm] = useState<FormState>(saved);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ kind: "ok" | "erro"; text: string; errors?: string[] } | null>(null);
  const dirty = JSON.stringify(form) !== JSON.stringify(saved);
  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => {
    setForm((f) => ({ ...f, [k]: v }));
    setStatus(null);
  };
  const linkPreview = form.clickable ? safeBannerHref(form.link) : null;
  const live = slide.active && slide.desktop;

  function handle(r: BannerActionResult, okText: string) {
    if (r.ok) {
      onSaved(r.value);
      setStatus({ kind: "ok", text: okText });
      return true;
    }
    setStatus({ kind: "erro", text: r.message, errors: r.errors });
    return false;
  }

  async function submit() {
    setBusy(true);
    const r = await bannerSaveSlideAction(position, form, revision);
    setBusy(false);
    if (r.ok) setSaved(formOf(r.value.slides[index]));
    handle(r, r.ok && r.value.slides[index].active ? "Salvo. As alunas veem em até 1 minuto." : "Salvo. Este slide está desligado: as alunas não veem.");
  }

  return (
    <Card className="min-w-0 space-y-4 p-4 sm:p-5" data-mvf-unsaved={dirty ? "" : undefined}>
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="font-serif text-lg font-semibold text-fg">Slide {position}</h2>
        <span
          className={cn(
            "rounded-full px-2.5 py-0.5 text-xs font-semibold",
            live ? "bg-brand text-paper" : "border border-line bg-surface text-muted",
          )}
        >
          {live ? "Ligado" : slide.desktop ? "Desligado" : "Sem imagem"}
        </span>
        <div className="ml-auto flex gap-1">
          <button
            type="button"
            onClick={() => onMove(-1)}
            disabled={index === 0 || dirty}
            aria-label={`Subir o slide ${position}`}
            title={dirty ? "Salve antes de mudar a ordem" : "Subir"}
            className="grid size-10 place-items-center rounded-lg border border-line text-muted hover:bg-blush hover:text-fg disabled:opacity-40"
          >
            <ArrowUp aria-hidden className="size-4" />
          </button>
          <button
            type="button"
            onClick={() => onMove(1)}
            disabled={index === BANNER_SLOTS - 1 || dirty}
            aria-label={`Descer o slide ${position}`}
            title={dirty ? "Salve antes de mudar a ordem" : "Descer"}
            className="grid size-10 place-items-center rounded-lg border border-line text-muted hover:bg-blush hover:text-fg disabled:opacity-40"
          >
            <ArrowDown aria-hidden className="size-4" />
          </button>
        </div>
      </div>

      <ImageSlot
        position={position}
        variant="desktop"
        image={slide.desktop}
        revision={revision}
        url={url}
        onDone={(r) => handle(r, "Imagem enviada e conferida.")}
      />
      <ImageSlot
        position={position}
        variant="mobile"
        image={slide.mobile}
        revision={revision}
        url={url}
        onDone={(r) => handle(r, "Versão de celular atualizada.")}
      />

      <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-line bg-surface px-3 text-sm font-medium text-fg">
        <input type="checkbox" checked={form.active} onChange={(e) => set("active", e.target.checked)} className="size-5 shrink-0 accent-brand" />
        Mostrar para as alunas
      </label>

      <fieldset>
        <legend className="text-sm font-medium text-fg">Onde aparece</legend>
        <div className="mt-1 flex flex-wrap gap-x-5">
          {BANNER_PLACEMENTS.map((p) => (
            <label key={p} className="flex min-h-11 cursor-pointer items-center gap-2 text-sm text-fg">
              <input
                type="checkbox"
                checked={form.placements.includes(p)}
                onChange={(e) => set("placements", e.target.checked ? [...form.placements, p] : form.placements.filter((x) => x !== p))}
                className="size-5 accent-brand"
              />
              {PLACEMENT_LABEL[p]}
            </label>
          ))}
        </div>
      </fieldset>

      <label className="block text-sm" htmlFor={`${id}-alt`}>
        <span className="font-medium text-fg">Descrição da imagem (obrigatória para ligar)</span>
        <input
          id={`${id}-alt`}
          value={form.alt}
          maxLength={ALT_MAX}
          onChange={(e) => set("alt", e.target.value)}
          placeholder="Ex.: Live de quinta, 20h: como escolher o primeiro produto"
          className={inputClass}
        />
        <span className="mt-1 block text-xs text-muted">Lida para quem usa leitor de tela. Escreva o que a arte diz.</span>
      </label>

      <div className="space-y-2">
        <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-medium text-fg">
          <input type="checkbox" checked={form.clickable} onChange={(e) => set("clickable", e.target.checked)} className="size-5 shrink-0 accent-brand" />
          Banner clicável
        </label>
        {form.clickable ? (
          <label className="block text-sm" htmlFor={`${id}-link`}>
            <span className="font-medium text-fg">Link</span>
            <input
              id={`${id}-link`}
              value={form.link}
              maxLength={LINK_MAX}
              inputMode="url"
              onChange={(e) => set("link", e.target.value)}
              placeholder="https://… ou um caminho do app, como /aulas"
              className={inputClass}
            />
            <span className="mt-1 flex items-center gap-1 text-xs text-muted">
              {linkPreview ? (
                isExternalHref(linkPreview) ? (
                  <>
                    <ExternalLink aria-hidden className="size-3.5" /> Site externo: abre em nova aba.
                  </>
                ) : (
                  "Página do app: abre na mesma tela."
                )
              ) : form.link.trim() ? (
                <span className="font-semibold text-accent">Link inválido: use https://… ou um caminho que comece com /.</span>
              ) : (
                "Ex.: /aulas, /marketplace, /lives ou https://instagram.com/…"
              )}
            </span>
          </label>
        ) : null}
      </div>

      <fieldset>
        <legend className="text-sm font-medium text-fg">Período (opcional)</legend>
        <div className="mt-1 grid gap-3 sm:grid-cols-2">
          <label className="block text-xs text-muted" htmlFor={`${id}-start`}>
            Mostrar a partir de
            <input id={`${id}-start`} type="date" value={form.startsOn} onChange={(e) => set("startsOn", e.target.value)} className={inputClass} />
          </label>
          <label className="block text-xs text-muted" htmlFor={`${id}-end`}>
            Mostrar até (inclusive)
            <input id={`${id}-end`} type="date" value={form.endsOn} onChange={(e) => set("endsOn", e.target.value)} className={inputClass} />
          </label>
        </div>
        <p className="mt-1 text-xs text-muted">Horário de Brasília. Em branco = sem data. Útil para avisos de live ou campanhas.</p>
      </fieldset>

      {status ? (
        <div role={status.kind === "erro" ? "alert" : "status"} className={cn("text-sm", status.kind === "erro" ? "font-semibold text-accent" : "text-fg")}>
          <p className="flex items-center gap-1.5">
            {status.kind === "ok" ? <Check aria-hidden className="size-4 text-accent" /> : null}
            {status.text}
          </p>
          {status.errors?.length ? (
            <ul className="mt-1 list-disc pl-5 font-normal">
              {status.errors.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <Button onClick={submit} disabled={!dirty || busy}>
          {busy ? <Loader2 aria-hidden className="size-4 animate-spin" /> : null}
          {busy ? "Salvando…" : "Salvar slide"}
        </Button>
        {dirty ? (
          <Button variant="ghost" onClick={() => (setForm(saved), setStatus(null))} disabled={busy}>
            Desfazer
          </Button>
        ) : null}
      </div>
    </Card>
  );
}

function ImageSlot({
  position,
  variant,
  image,
  revision,
  url,
  onDone,
}: {
  position: number;
  variant: BannerVariant;
  image: BannerSlide["desktop"];
  revision: number;
  url: (key: string) => string;
  onDone: (r: BannerActionResult) => boolean;
}) {
  const spec = BANNER_SPECS[variant];
  const inputRef = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const inputId = useId();
  const Icon = variant === "desktop" ? MonitorSmartphone : Smartphone;

  async function pick(file: File | undefined) {
    if (!file) return;
    setError(null);
    try {
      if (!isBannerMime(file.type)) throw new Error("Formato não aceito. Envie JPG, PNG ou WebP.");
      if (file.size > BANNER_MAX_BYTES) throw new Error("A imagem passa de 3 MB. Exporte de novo com mais compressão (JPG ou WebP).");
      setStep("Conferindo a medida…");
      const bmp = await createImageBitmap(file);
      const problem = checkBannerImage(variant, file.size, { mime: file.type, width: bmp.width, height: bmp.height });
      bmp.close();
      if (problem) throw new Error(problem);
      setStep("Enviando…");
      const signed = await bannerUploadUrlAction(position, variant, file.type, file.size);
      if (!signed.ok) throw new Error(signed.message);
      const body = new FormData();
      body.append("cacheControl", "31536000");
      body.append("", file);
      const put = await fetch(signed.value.signedUrl, { method: "PUT", body, headers: { "x-upsert": "false" } });
      if (!put.ok) throw new Error("O envio não foi concluído. Confira a internet e tente de novo.");
      setStep("Conferindo no servidor…");
      const r = await bannerAttachImageAction(position, variant, signed.value.key, revision);
      onDone(r);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não conseguimos enviar a imagem. Tente de novo.");
    } finally {
      setStep(null);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  async function removeMobile() {
    setStep("Removendo…");
    onDone(await bannerRemoveMobileAction(position, revision));
    setStep(null);
  }

  return (
    <div className="space-y-2">
      <p className="flex items-center gap-2 text-sm font-medium text-fg">
        <Icon aria-hidden className="size-4 text-accent" />
        {spec.label}
      </p>
      {image ? (
        <div className="overflow-hidden rounded-2xl border border-line bg-surface" style={{ aspectRatio: `${spec.ratio} / 1` }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- prévia da imagem do Storage, já conferida no servidor */}
          <img src={url(image.key)} alt="" className="size-full object-cover" />
        </div>
      ) : null}
      <label
        htmlFor={inputId}
        className={cn(
          "flex cursor-pointer flex-col items-center gap-1 rounded-2xl border-2 border-dashed border-line-strong bg-card px-4 py-4 text-center hover:border-brand hover:bg-blush/40 focus-within:outline-2 focus-within:outline-brand",
          step && "pointer-events-none opacity-70",
        )}
      >
        {step ? <Loader2 aria-hidden className="size-5 animate-spin text-accent" /> : <ImageUp aria-hidden className="size-5 text-accent" />}
        <span className="text-sm font-semibold text-accent">{step ?? (image ? "Trocar imagem" : "Enviar imagem")}</span>
        <span className="text-xs text-fg">
          Medida ideal: <strong>{spec.width} × {spec.height} px</strong> (proporção {spec.ratioLabel})
        </span>
        <span className="text-xs text-muted">
          JPG, PNG ou WebP · até 3 MB · mínimo {spec.minWidth} px de largura
          {variant === "desktop" ? " · deixe textos e rostos a ~80 px das bordas (cantos arredondados)" : " · usada só quando TODOS os slides ligados têm a sua (o banner não muda de altura); senão o celular mostra a imagem principal"}
        </span>
        <input
          ref={inputRef}
          id={inputId}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          disabled={!!step}
          onChange={(e) => pick(e.target.files?.[0])}
        />
      </label>
      {image ? (
        <p className="flex flex-wrap items-center gap-x-3 text-xs text-muted">
          Atual: {image.width} × {image.height} px
          {variant === "mobile" ? (
            <button type="button" onClick={removeMobile} disabled={!!step} className="inline-flex min-h-10 items-center gap-1 font-semibold text-accent hover:underline">
              <Trash2 aria-hidden className="size-3.5" /> Remover versão de celular
            </button>
          ) : null}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="text-sm font-semibold text-accent">
          {error}
        </p>
      ) : null}
    </div>
  );
}
