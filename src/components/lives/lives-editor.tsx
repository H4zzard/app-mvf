"use client";

import { useId, useRef, useState } from "react";
import { Check, ImageUp, Loader2, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { LiveThumb } from "@/components/lives/live-thumb";
import {
  checkThumb,
  isBannerMime,
  LIVE_DESCRIPTION_MAX,
  LIVE_STATUS_LABEL,
  LIVE_STATUSES,
  LIVE_TITLE_MAX,
  OFFER_NOTE_MAX,
  THUMB_MAX_BYTES,
  THUMB_SPEC,
  URL_MAX,
  type LiveEntry,
  type LiveStatus,
  type LivesConfig,
} from "@/lib/lives/rules";
import {
  liveAttachThumbAction,
  liveCreateAction,
  liveDeleteAction,
  liveOfferSaveAction,
  liveSaveAction,
  liveThumbUploadUrlAction,
  type LivesActionResult,
} from "@/app/(gestao)/gestao/lives/actions";
import { fmtDateTime } from "@/components/gestao/fmt";
import type { RsvpView, Voter } from "@/lib/lives/rsvp";
import { cn } from "@/lib/cn";

const inputClass =
  "mt-1 block min-h-11 w-full rounded-lg border border-line-strong bg-card px-3 text-sm text-fg focus-visible:outline-2 focus-visible:outline-brand";

type Status = { kind: "ok" | "erro"; text: string; errors?: string[] } | null;

function StatusLine({ status }: { status: Status }) {
  if (!status) return null;
  return (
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
  );
}

/**
 * Lives da Tribo (D202). Cada live salva sozinha; a revisão é única (outra aba salvou → aviso de conflito).
 * A miniatura vai direto ao Storage por URL assinada e o servidor confere tipo, tamanho e medidas antes de usar.
 */
export function LivesEditor({
  initial,
  thumbBase,
  canEditOffer,
  rsvp = null,
}: {
  initial: LivesConfig;
  thumbBase: string;
  canEditOffer: boolean;
  /** Votação de presença (D203): resultados completos para a equipe; `null` = votação ainda não ativada no banco. */
  rsvp?: Record<string, RsvpView> | null;
}) {
  const [config, setConfig] = useState(initial);
  const [topStatus, setTopStatus] = useState<Status>(null);
  const [creating, setCreating] = useState(false);
  const live = config.lives.filter((l) => l.visible && l.status === "ao_vivo").length;
  const shown = config.lives.filter((l) => l.visible).length;

  async function create() {
    setCreating(true);
    setTopStatus(null);
    const r = await liveCreateAction(config.revision);
    setCreating(false);
    if (r.ok) {
      setConfig(r.value);
      setTopStatus({ kind: "ok", text: "Live criada no topo da lista. Preencha, envie a thumb e marque “Mostrar para as alunas”." });
    } else setTopStatus({ kind: "erro", text: r.message });
  }

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-line bg-surface p-4 text-sm text-fg">
        <p className="font-semibold">Agora no app das alunas</p>
        <p className="mt-1 text-muted">
          <strong className="text-fg">{shown}</strong> {shown === 1 ? "live visível" : "lives visíveis"} · <strong className="text-fg">{live}</strong> ao vivo
          {config.updatedAt ? ` · última alteração em ${fmtDateTime(config.updatedAt)}` : ""}
        </p>
        <ul className="mt-3 list-disc space-y-1 pl-5 text-muted">
          <li>As lives ficam na Tribo, aba Lives. Todas as alunas veem; só a turma MVF SCALE (e a equipe) consegue entrar.</li>
          <li>Quem não é do SCALE, ao tocar na live, vê o convite para o SCALE com desconto de aluna (link abaixo).</li>
          <li>Marque “Ao vivo agora” quando começar: a thumb ganha o selo AO VIVO piscando e o Início mostra o aviso. Ao terminar, marque “Encerrada” e, se quiser, coloque o link da gravação.</li>
          <li>Enquanto a live está “Agendada”, a turma MVF SCALE vota se vai comparecer. Todas as alunas veem quem confirmou; os resultados completos ficam em cada live abaixo.</li>
          <li>As alterações chegam ao app em até 30 segundos.</li>
        </ul>
      </section>

      {canEditOffer ? <OfferCard config={config} onSaved={setConfig} /> : null}

      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={create} disabled={creating}>
          {creating ? <Loader2 aria-hidden className="size-4 animate-spin" /> : <Plus aria-hidden className="size-4" />}
          Nova live
        </Button>
        <StatusLine status={topStatus} />
      </div>

      {config.lives.length === 0 ? <p className="text-sm text-muted">Nenhuma live cadastrada ainda.</p> : null}
      <div className="grid gap-5 xl:grid-cols-2">
        {config.lives.map((l) => (
          <LiveCardEditor key={l.id} live={l} revision={config.revision} thumbBase={thumbBase} onSaved={setConfig} rsvp={rsvp === null ? undefined : (rsvp[l.id] ?? null)} />
        ))}
      </div>
    </div>
  );
}

function OfferCard({ config, onSaved }: { config: LivesConfig; onSaved: (c: LivesConfig) => void }) {
  const id = useId();
  const [saved, setSaved] = useState({ url: config.offer.url ?? "", note: config.offer.note });
  const [form, setForm] = useState(saved);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<Status>(null);
  const dirty = form.url !== saved.url || form.note !== saved.note;

  async function submit() {
    setBusy(true);
    const r = await liveOfferSaveAction(form, config.revision);
    setBusy(false);
    if (r.ok) {
      onSaved(r.value);
      const next = { url: r.value.offer.url ?? "", note: r.value.offer.note };
      setSaved(next);
      setForm(next);
      setStatus({ kind: "ok", text: "Convite salvo." });
    } else setStatus({ kind: "erro", text: r.message, errors: r.errors });
  }

  return (
    <Card className="space-y-3 p-4 sm:p-5" data-mvf-unsaved={dirty ? "" : undefined}>
      <h2 className="font-serif text-lg font-semibold text-fg">Convite do SCALE (para quem não é da turma)</h2>
      <label className="block text-sm" htmlFor={`${id}-url`}>
        <span className="font-medium text-fg">Link de compra do SCALE com desconto de aluna</span>
        <input id={`${id}-url`} value={form.url} maxLength={URL_MAX} inputMode="url" placeholder="https://pay.kiwify.com.br/…" onChange={(e) => (setForm({ ...form, url: e.target.value }), setStatus(null))} className={inputClass} />
        <span className="mt-1 block text-xs text-muted">Sem link, o botão do convite leva ao WhatsApp oficial da equipe.</span>
      </label>
      <label className="block text-sm" htmlFor={`${id}-note`}>
        <span className="font-medium text-fg">Texto da condição (opcional)</span>
        <input id={`${id}-note`} value={form.note} maxLength={OFFER_NOTE_MAX} placeholder="Ex.: a condição do desconto, exatamente como no checkout" onChange={(e) => (setForm({ ...form, note: e.target.value }), setStatus(null))} className={inputClass} />
        <span className="mt-1 block text-xs text-muted">Aparece no convite. Escreva só o que está valendo no checkout (valor, prazo).</span>
      </label>
      <StatusLine status={status} />
      <Button onClick={submit} disabled={!dirty || busy}>
        {busy ? <Loader2 aria-hidden className="size-4 animate-spin" /> : null}
        {busy ? "Salvando…" : "Salvar convite"}
      </Button>
    </Card>
  );
}

interface FormState {
  visible: boolean;
  status: LiveStatus;
  title: string;
  description: string;
  date: string;
  time: string;
  streamUrl: string;
  replayUrl: string;
}

const formOf = (l: LiveEntry): FormState => ({
  visible: l.visible,
  status: l.status,
  title: l.title,
  description: l.description,
  date: l.date ?? "",
  time: l.time ?? "",
  streamUrl: l.streamUrl ?? "",
  replayUrl: l.replayUrl ?? "",
});

function LiveCardEditor({
  live,
  revision,
  thumbBase,
  onSaved,
  rsvp,
}: {
  live: LiveEntry;
  revision: number;
  thumbBase: string;
  onSaved: (c: LivesConfig) => void;
  /** `undefined` = votação não ativada no banco; `null` = sem leitura para esta live. */
  rsvp?: RsvpView | null;
}) {
  const id = useId();
  const [saved, setSaved] = useState<FormState>(() => formOf(live));
  const [form, setForm] = useState<FormState>(saved);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<Status>(null);
  const dirty = JSON.stringify(form) !== JSON.stringify(saved);
  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => {
    setForm((f) => ({ ...f, [k]: v }));
    setStatus(null);
  };

  function handle(r: LivesActionResult, okText: string) {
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
    const r = await liveSaveAction(live.id, form, revision);
    setBusy(false);
    if (r.ok) {
      const next = r.value.lives.find((l) => l.id === live.id);
      if (next) setSaved(formOf(next));
    }
    handle(r, form.visible ? "Salvo. As alunas veem em até 30 segundos." : "Salvo. Esta live está escondida: as alunas não veem.");
  }

  async function remove() {
    if (!window.confirm(`Apagar a live “${live.title || "sem título"}” da lista? As alunas deixam de ver.`)) return;
    setBusy(true);
    const r = await liveDeleteAction(live.id, revision);
    setBusy(false);
    if (r.ok) onSaved(r.value);
    else setStatus({ kind: "erro", text: r.message });
  }

  return (
    <Card className="min-w-0 space-y-4 p-4 sm:p-5" data-mvf-unsaved={dirty ? "" : undefined}>
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="min-w-0 flex-1 font-serif text-lg font-semibold text-fg [overflow-wrap:anywhere]">{live.title || "Nova live"}</h2>
        <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-semibold", live.visible ? "bg-brand text-paper" : "border border-line bg-surface text-muted")}>
          {live.visible ? LIVE_STATUS_LABEL[live.status] : "Escondida"}
        </span>
      </div>

      <ThumbSlot live={live} revision={revision} thumbBase={thumbBase} previewStatus={form.status} onDone={(r) => handle(r, "Thumb enviada e conferida.")} />

      <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-line bg-surface px-3 text-sm font-medium text-fg">
        <input type="checkbox" checked={form.visible} onChange={(e) => set("visible", e.target.checked)} className="size-5 shrink-0 accent-brand" />
        Mostrar para as alunas
      </label>

      <fieldset>
        <legend className="text-sm font-medium text-fg">Situação</legend>
        <div className="mt-1 flex flex-wrap gap-x-5">
          {LIVE_STATUSES.map((s) => (
            <label key={s} className="flex min-h-11 cursor-pointer items-center gap-2 text-sm text-fg">
              <input type="radio" name={`${id}-status`} checked={form.status === s} onChange={() => set("status", s)} className="size-5 accent-brand" />
              {LIVE_STATUS_LABEL[s]}
            </label>
          ))}
        </div>
      </fieldset>

      <label className="block text-sm" htmlFor={`${id}-title`}>
        <span className="font-medium text-fg">Título</span>
        <input id={`${id}-title`} value={form.title} maxLength={LIVE_TITLE_MAX} onChange={(e) => set("title", e.target.value)} placeholder="Ex.: Como escolher o primeiro produto" className={inputClass} />
      </label>

      <label className="block text-sm" htmlFor={`${id}-desc`}>
        <span className="font-medium text-fg">Descrição (opcional)</span>
        <textarea id={`${id}-desc`} value={form.description} maxLength={LIVE_DESCRIPTION_MAX} rows={3} onChange={(e) => set("description", e.target.value)} className={cn(inputClass, "py-2")} />
      </label>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm" htmlFor={`${id}-date`}>
          <span className="font-medium text-fg">Data (opcional)</span>
          <input id={`${id}-date`} type="date" value={form.date} onChange={(e) => set("date", e.target.value)} className={inputClass} />
        </label>
        <label className="block text-sm" htmlFor={`${id}-time`}>
          <span className="font-medium text-fg">Hora (Brasília)</span>
          <input id={`${id}-time`} type="time" value={form.time} onChange={(e) => set("time", e.target.value)} className={inputClass} />
        </label>
      </div>

      <label className="block text-sm" htmlFor={`${id}-stream`}>
        <span className="font-medium text-fg">Link da live (obrigatório para “Ao vivo agora”)</span>
        <input id={`${id}-stream`} value={form.streamUrl} maxLength={URL_MAX} inputMode="url" onChange={(e) => set("streamUrl", e.target.value)} placeholder="https://…" className={inputClass} />
        <span className="mt-1 block text-xs text-muted">Só a turma MVF SCALE e a equipe recebem este link.</span>
      </label>

      <label className="block text-sm" htmlFor={`${id}-replay`}>
        <span className="font-medium text-fg">Link da gravação (opcional, aparece quando “Encerrada”)</span>
        <input id={`${id}-replay`} value={form.replayUrl} maxLength={URL_MAX} inputMode="url" onChange={(e) => set("replayUrl", e.target.value)} placeholder="https://…" className={inputClass} />
      </label>

      <RsvpResults rsvp={rsvp} />

      <StatusLine status={status} />

      <div className="flex flex-wrap gap-2">
        <Button onClick={submit} disabled={!dirty || busy}>
          {busy ? <Loader2 aria-hidden className="size-4 animate-spin" /> : null}
          {busy ? "Salvando…" : "Salvar live"}
        </Button>
        {dirty ? (
          <Button variant="ghost" onClick={() => (setForm(saved), setStatus(null))} disabled={busy}>
            Desfazer
          </Button>
        ) : null}
        <Button variant="ghost" onClick={remove} disabled={busy} className="ml-auto">
          <Trash2 aria-hidden className="size-4" /> Apagar
        </Button>
      </div>
    </Card>
  );
}

function ThumbSlot({
  live,
  revision,
  thumbBase,
  previewStatus,
  onDone,
}: {
  live: LiveEntry;
  revision: number;
  thumbBase: string;
  previewStatus: LiveStatus;
  onDone: (r: LivesActionResult) => boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const inputId = useId();
  const [step, setStep] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function pick(file: File | undefined) {
    if (!file) return;
    setError(null);
    try {
      if (!isBannerMime(file.type)) throw new Error("Formato não aceito. Envie JPG, PNG ou WebP.");
      if (file.size > THUMB_MAX_BYTES) throw new Error("A imagem passa de 3 MB. Exporte de novo com mais compressão (JPG ou WebP).");
      setStep("Conferindo a medida…");
      const bmp = await createImageBitmap(file);
      const problem = checkThumb(file.size, { mime: file.type, width: bmp.width, height: bmp.height });
      bmp.close();
      if (problem) throw new Error(problem);
      setStep("Enviando…");
      const signed = await liveThumbUploadUrlAction(live.id, file.type, file.size);
      if (!signed.ok) throw new Error(signed.message);
      const body = new FormData();
      body.append("cacheControl", "31536000");
      body.append("", file);
      const put = await fetch(signed.value.signedUrl, { method: "PUT", body, headers: { "x-upsert": "false" } });
      if (!put.ok) throw new Error("O envio não foi concluído. Confira a internet e tente de novo.");
      setStep("Conferindo no servidor…");
      onDone(await liveAttachThumbAction(live.id, signed.value.key, revision));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não conseguimos enviar a imagem. Tente de novo.");
    } finally {
      setStep(null);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div className="space-y-2">
      {live.thumb ? <LiveThumb src={thumbBase + live.thumb.key} status={previewStatus} /> : null}
      <label
        htmlFor={inputId}
        className={cn(
          "flex cursor-pointer flex-col items-center gap-1 rounded-2xl border-2 border-dashed border-line-strong bg-card px-4 py-4 text-center hover:border-brand hover:bg-blush/40 focus-within:outline-2 focus-within:outline-brand",
          step && "pointer-events-none opacity-70",
        )}
      >
        {step ? <Loader2 aria-hidden className="size-5 animate-spin text-accent" /> : <ImageUp aria-hidden className="size-5 text-accent" />}
        <span className="text-sm font-semibold text-accent">{step ?? (live.thumb ? "Trocar thumb" : "Enviar thumb")}</span>
        <span className="text-xs text-fg">
          Medida ideal: <strong>{THUMB_SPEC.width} × {THUMB_SPEC.height} px</strong> (proporção {THUMB_SPEC.ratioLabel})
        </span>
        <span className="text-xs text-muted">JPG, PNG ou WebP · até 3 MB · mínimo {THUMB_SPEC.minWidth} px de largura · o selo AO VIVO cobre o canto superior direito</span>
        <input ref={inputRef} id={inputId} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={!!step} onChange={(e) => pick(e.target.files?.[0])} />
      </label>
      {error ? (
        <p role="alert" className="text-sm font-semibold text-accent">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function Names({ voters }: { voters: Voter[] }) {
  if (!voters.length) return <p className="text-sm text-muted">Ninguém.</p>;
  return (
    <ul className="mt-1 flex flex-wrap gap-1.5">
      {voters.map((v, i) => (
        <li key={`${v.name}-${i}`} className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-card px-2 py-1 text-sm text-fg">
          {v.name}
          {v.tag ? <span className="rounded bg-brand px-1 text-[10px] font-bold uppercase text-paper">{v.tag === "scale" ? "SCALE" : "Equipe"}</span> : null}
        </li>
      ))}
    </ul>
  );
}

/** Resultado da votação de presença para a equipe (D203/D205): quem vai e quem desmarcou, com nomes. */
function RsvpResults({ rsvp }: { rsvp: RsvpView | null | undefined }) {
  if (rsvp === undefined)
    return <p className="rounded-xl border border-line bg-surface px-3 py-2 text-xs text-muted">Votação de presença aguardando a migration 20261223120000 no banco.</p>;
  if (rsvp === null) return null;
  return (
    <details className="rounded-xl border border-line bg-surface px-3 py-2">
      <summary className="min-h-10 cursor-pointer content-center text-sm font-semibold text-fg">
        Presença: {rsvp.goingCount} {rsvp.goingCount === 1 ? "vai" : "vão"}
        {rsvp.notGoingCount ? ` · ${rsvp.notGoingCount} ${rsvp.notGoingCount === 1 ? "desmarcou" : "desmarcaram"}` : ""}
      </summary>
      <div className="space-y-3 pb-2 pt-1">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">Vão comparecer</p>
          <Names voters={rsvp.going} />
        </div>
        {rsvp.notGoing?.length ? (
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">Desmarcaram a presença</p>
            <Names voters={rsvp.notGoing} />
          </div>
        ) : null}
      </div>
    </details>
  );
}
