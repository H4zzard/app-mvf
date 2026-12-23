"use client";

/**
 * Gestão → Notificações (D206). Só admin (a página e a Action conferem no servidor). O navegador manda só o texto,
 * o destino e o público; os aparelhos são lidos e o envio acontece no servidor. Prévia aproximada (cada aparelho
 * mostra do seu jeito). Envio real sempre com confirmação e o número de aparelhos.
 */
import { useState, useTransition } from "react";
import Image from "next/image";
import { CircleCheck, ExternalLink, Send, TriangleAlert } from "lucide-react";
import { sendNotificationAction, type SendResult } from "@/app/(gestao)/gestao/notificacoes/actions";
import { PUSH_APP_TARGETS, PUSH_AUDIENCES, PUSH_BODY_MAX, PUSH_TITLE_MAX, type PushAudience, type PushTargetKind } from "@/lib/notificacoes/rules";
import { cn } from "@/lib/cn";

export interface AdminCampaign {
  id: number;
  title: string;
  body: string;
  url: string | null;
  audience: PushAudience;
  createdAt: string;
  finishedAt: string | null;
  targets: number;
  sent: number;
  failed: number;
  removed: number;
  byName: string;
}

const AUDIENCE_LABEL: Record<PushAudience, string> = { todas: "Todas", mvf: "Turma MVF", scale: "Turma MVF SCALE", equipe: "Só a equipe", teste: "Teste (só meus aparelhos)" };
const TARGETS: { id: PushTargetKind; label: string }[] = [
  { id: "nenhum", label: "Só abrir o app" },
  { id: "aba", label: "Ir para uma aba do app" },
  { id: "caminho", label: "Ir para um caminho do app" },
  { id: "externo", label: "Abrir um link externo" },
];
const input = "min-h-11 w-full rounded-xl border border-line bg-surface px-3 text-sm text-fg placeholder:text-subtle focus:border-brand focus:outline-none";
const devicesLabel = (n: number) => (n === 1 ? "1 aparelho" : `${n} aparelhos`);
const when = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
};

export function NotificationsAdmin({ devices, campaigns }: { devices: Record<PushAudience, number>; campaigns: AdminCampaign[] }) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [targetKind, setTargetKind] = useState<PushTargetKind>("nenhum");
  const [tab, setTab] = useState(PUSH_APP_TARGETS[0].id);
  const [path, setPath] = useState("");
  const [external, setExternal] = useState("");
  const [audience, setAudience] = useState<Exclude<PushAudience, "teste">>("todas");
  const [confirming, setConfirming] = useState(false);
  const [result, setResult] = useState<{ tone: "ok" | "erro"; text: string; errors?: string[] } | null>(null);
  const [pending, start] = useTransition();

  const target = targetKind === "aba" ? tab : targetKind === "caminho" ? path : targetKind === "externo" ? external : "";
  const destination =
    targetKind === "nenhum" ? "Abre o app no Início" : targetKind === "aba" ? `Abre ${PUSH_APP_TARGETS.find((t) => t.id === tab)?.label ?? ""}` : targetKind === "caminho" ? `Abre ${path || "…"}` : `Abre ${external || "…"} (fora do app)`;

  function send(to: PushAudience) {
    setResult(null);
    start(async () => {
      const r: SendResult = await sendNotificationAction({ title, body, targetKind, target, audience: to });
      setConfirming(false);
      if (!r.ok) {
        setResult({ tone: "erro", text: r.message, errors: r.errors });
        return;
      }
      const v = r.value;
      const extra = [v.failed ? `${v.failed} não ${v.failed === 1 ? "chegou" : "chegaram"} ao serviço de push` : "", v.removed ? `${devicesLabel(v.removed)} sem o app foram removidos da lista` : ""].filter(Boolean).join(" · ");
      setResult({
        tone: "ok",
        text: v.targets === 0 ? "Nenhum aparelho nesse público ainda. O disparo ficou registrado no histórico." : `Enviada para ${devicesLabel(v.sent)}${extra ? ` · ${extra}` : ""}.`,
      });
    });
  }

  return (
    <div className="grid min-w-0 gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
      <section aria-label="Nova notificação" className="min-w-0 space-y-4 rounded-2xl border border-line bg-card p-4 shadow-card sm:p-5">
        <label className="block">
          <span className="mb-1 flex justify-between text-sm font-semibold text-fg">
            Título <span className="text-xs font-normal text-muted">{title.length}/{PUSH_TITLE_MAX}</span>
          </span>
          <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={PUSH_TITLE_MAX} placeholder="Ex.: Live hoje às 20h" className={input} />
        </label>
        <label className="block">
          <span className="mb-1 flex justify-between text-sm font-semibold text-fg">
            Mensagem <span className="text-xs font-normal text-muted">{body.length}/{PUSH_BODY_MAX}</span>
          </span>
          <textarea value={body} onChange={(e) => setBody(e.target.value)} maxLength={PUSH_BODY_MAX} rows={3} placeholder="Ex.: Corre para a Tribo, a live já vai começar." className={cn(input, "py-2")} />
        </label>

        <fieldset className="space-y-2">
          <legend className="mb-1 text-sm font-semibold text-fg">Ao tocar na notificação</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {TARGETS.map((t) => (
              <label key={t.id} className={cn("flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border px-3 text-sm", targetKind === t.id ? "border-brand bg-blush text-fg" : "border-line bg-surface text-fg")}>
                <input type="radio" name="push-target" value={t.id} checked={targetKind === t.id} onChange={() => setTargetKind(t.id)} className="accent-[var(--color-brand)]" />
                {t.label}
              </label>
            ))}
          </div>
          {targetKind === "aba" ? (
            <select value={tab} onChange={(e) => setTab(e.target.value)} aria-label="Aba do app" className={input}>
              {PUSH_APP_TARGETS.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          ) : null}
          {targetKind === "caminho" ? <input value={path} onChange={(e) => setPath(e.target.value)} placeholder="/aulas/l-roteiro-que-vende" aria-label="Caminho do app" className={input} /> : null}
          {targetKind === "externo" ? <input value={external} onChange={(e) => setExternal(e.target.value)} placeholder="https://…" inputMode="url" aria-label="Link externo" className={input} /> : null}
        </fieldset>

        <fieldset className="space-y-2">
          <legend className="mb-1 text-sm font-semibold text-fg">Quem recebe</legend>
          {PUSH_AUDIENCES.map((a) => (
            <label key={a.id} className={cn("flex min-h-11 cursor-pointer items-start gap-2 rounded-xl border px-3 py-2 text-sm", audience === a.id ? "border-brand bg-blush" : "border-line bg-surface")}>
              <input type="radio" name="push-audience" value={a.id} checked={audience === a.id} onChange={() => setAudience(a.id)} className="mt-0.5 accent-[var(--color-brand)]" />
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap justify-between gap-x-2 font-semibold text-fg">
                  {a.label} <span className="font-normal text-muted">{devicesLabel(devices[a.id])}</span>
                </span>
                <span className="block text-xs text-muted">{a.hint}</span>
              </span>
            </label>
          ))}
        </fieldset>

        {result ? (
          <div role={result.tone === "erro" ? "alert" : "status"} className={cn("rounded-xl border px-3 py-2 text-sm", result.tone === "ok" ? "border-brand/30 bg-blush text-fg" : "border-warning/40 bg-warning-soft text-fg")}>
            <p className="flex items-start gap-2">
              {result.tone === "ok" ? <CircleCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-accent" /> : <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0 text-warning" />}
              {result.text}
            </p>
            {result.errors?.length ? (
              <ul className="ml-6 mt-1 list-disc text-xs">
                {result.errors.map((e) => (
                  <li key={e}>{e}</li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}

        {confirming ? (
          <div className="space-y-2 rounded-xl border border-brand/40 bg-blush p-3">
            <p className="text-sm font-semibold text-fg">
              Enviar para {AUDIENCE_LABEL[audience]} ({devicesLabel(devices[audience])})? Não dá para desfazer.
            </p>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => send(audience)} disabled={pending} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-brand px-4 text-sm font-semibold text-paper disabled:opacity-60">
                <Send aria-hidden className="size-4" /> {pending ? "Enviando…" : "Confirmar envio"}
              </button>
              <button type="button" onClick={() => setConfirming(false)} disabled={pending} className="inline-flex min-h-11 items-center rounded-xl border border-line bg-surface px-4 text-sm font-semibold text-fg">
                Cancelar
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            <button type="button" onClick={() => send("teste")} disabled={pending} className="inline-flex min-h-11 items-center justify-center rounded-xl border border-line bg-surface px-4 text-sm font-semibold text-fg disabled:opacity-60">
              {pending ? "Enviando…" : `Enviar teste para mim (${devicesLabel(devices.teste)})`}
            </button>
            <button type="button" onClick={() => setConfirming(true)} disabled={pending} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-brand px-4 text-sm font-semibold text-paper disabled:opacity-60">
              <Send aria-hidden className="size-4" /> Enviar para {AUDIENCE_LABEL[audience]}
            </button>
          </div>
        )}
        {devices.teste === 0 ? <p className="text-xs text-muted">Para receber o teste, ative as notificações no seu Perfil, no celular com o app instalado.</p> : null}
      </section>

      <div className="min-w-0 space-y-5">
        <section aria-label="Prévia" className="space-y-2">
          <h2 className="text-sm font-semibold text-fg">Prévia</h2>
          <div className="flex gap-3 rounded-2xl border border-line bg-surface p-3 shadow-card">
            <Image src="/pwa/mvf-icon-192.png" alt="" width={40} height={40} className="size-10 shrink-0 rounded-xl" />
            <div className="min-w-0 flex-1">
              <p className="flex justify-between gap-2 text-xs text-muted">
                <span>MVF</span>
                <span>agora</span>
              </p>
              <p className="truncate text-sm font-semibold text-fg">{title.trim() || "Título da notificação"}</p>
              <p className="line-clamp-3 text-sm text-fg [overflow-wrap:anywhere]">{body.trim() || "A mensagem aparece aqui."}</p>
            </div>
          </div>
          <p className="flex items-center gap-1.5 text-xs text-muted [overflow-wrap:anywhere]">
            {targetKind === "externo" ? <ExternalLink aria-hidden className="size-3.5 shrink-0" /> : null}
            {destination}
          </p>
          <p className="text-xs text-subtle">Cada aparelho mostra do seu jeito. Chega em quem ativou as notificações, mesmo com o app fechado.</p>
        </section>

        <section aria-label="Histórico" className="space-y-2">
          <h2 className="text-sm font-semibold text-fg">Últimos envios</h2>
          {campaigns.length === 0 ? (
            <p className="text-sm text-muted">Nenhuma notificação enviada ainda.</p>
          ) : (
            <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-card">
              {campaigns.map((c) => (
                <li key={c.id} className="space-y-0.5 px-3 py-2.5">
                  <p className="text-sm font-semibold text-fg [overflow-wrap:anywhere]">{c.title}</p>
                  <p className="line-clamp-2 text-xs text-fg [overflow-wrap:anywhere]">{c.body}</p>
                  <p className="text-xs text-muted [overflow-wrap:anywhere]">
                    {when(c.createdAt)} · {AUDIENCE_LABEL[c.audience] ?? c.audience} · {c.finishedAt ? `${c.sent} de ${c.targets} enviadas` : "envio não concluído"}
                    {c.url ? ` · ${c.url}` : ""} · por {c.byName}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
