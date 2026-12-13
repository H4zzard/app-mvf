"use client";

/**
 * Lives OFICIAIS (D192): só o que a equipe publicou na Gestão. Sem exemplo, sem lembrete simulado.
 * Link da transmissão só agendada/ao vivo; gravação só encerrada E autorizada. Horário de Brasília.
 */
import { useSyncExternalStore } from "react";
import { CalendarClock, ExternalLink, PlayCircle } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { buttonClasses } from "@/components/ui/button";
import { KIND_LABEL, PHASE_LABEL, eventDateParts } from "@/lib/events/schedule";
import { liveLinks, livePhase, splitLives, toCommunityEvent, type LivePhase, type OfficialLive } from "@/lib/gestao-conteudo/lives";

const subscribeMinute = (cb: () => void) => {
  const t = setInterval(cb, 30_000);
  return () => clearInterval(t);
};
const minuteNow = () => Math.floor(Date.now() / 30_000) * 30_000;
const useNow = () => useSyncExternalStore(subscribeMinute, minuteNow, () => 0);

const PHASE_TONE: Record<LivePhase, "brand" | "success" | "neutral" | "warning"> = {
  a_confirmar: "neutral",
  agendado: "brand",
  ao_vivo: "success",
  encerrado: "neutral",
  cancelada: "warning",
};
const phaseLabel = (p: LivePhase) => (p === "cancelada" ? "Cancelada" : PHASE_LABEL[p]);

function LiveCard({ live, now }: { live: OfficialLive; now: number }) {
  const phase = livePhase(live, now);
  const date = eventDateParts(toCommunityEvent(live).schedule);
  const links = liveLinks(live, now);
  return (
    <article className="flex h-full min-w-0 flex-col gap-3 rounded-2xl border border-line bg-card p-4 shadow-card">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={PHASE_TONE[phase]}>{phaseLabel(phase)}</Badge>
        <span className="text-xs text-muted">{KIND_LABEL[live.kind]}</span>
      </div>
      <div className="min-w-0">
        <h2 className="text-base font-semibold text-fg [overflow-wrap:anywhere]">{live.title}</h2>
        <p className="mt-0.5 text-sm text-muted">com {live.host}</p>
      </div>
      {date ? (
        <p className="flex items-start gap-2 text-sm text-fg">
          <CalendarClock aria-hidden className="mt-0.5 size-4 shrink-0 text-accent" />
          <span className="[overflow-wrap:anywhere]">{date.long}</span>
        </p>
      ) : null}
      {live.description ? <p className="whitespace-pre-line text-sm text-muted [overflow-wrap:anywhere]">{live.description}</p> : null}
      <div className="mt-auto flex flex-wrap gap-2">
        {links.stream ? (
          <a href={links.stream} target="_blank" rel="noopener noreferrer" className={buttonClasses("primary", "sm")}>
            <ExternalLink aria-hidden className="size-4" /> {phase === "ao_vivo" ? "Entrar agora" : "Link da transmissão"}
          </a>
        ) : null}
        {links.replay ? (
          <a href={links.replay} target="_blank" rel="noopener noreferrer" className={buttonClasses("secondary", "sm")}>
            <PlayCircle aria-hidden className="size-4" /> Assistir à gravação
          </a>
        ) : phase === "encerrado" ? (
          <span className="text-xs text-muted">Gravação ainda não disponível.</span>
        ) : null}
      </div>
    </article>
  );
}

export function OfficialLives({ lives }: { lives: OfficialLive[] }) {
  const now = useNow();
  const { upcoming, past } = splitLives(lives, now || 0);
  return (
    <div className="space-y-6">
      <PageHeader title="Lives e encontros" description="Encontros ao vivo com a equipe MVF. Horários de Brasília." />
      <section aria-labelledby="lives-proximas" className="space-y-3">
        <h2 id="lives-proximas" className="font-serif text-lg font-semibold text-fg">
          Próximas
        </h2>
        {upcoming.length === 0 ? (
          <EmptyState icon={CalendarClock} title="Nenhuma live marcada agora" description="Quando a equipe divulgar a próxima, ela aparece aqui." />
        ) : (
          <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {upcoming.map((l) => (
              <li key={l.id} className="min-w-0">
                <LiveCard live={l} now={now} />
              </li>
            ))}
          </ul>
        )}
      </section>
      {past.length ? (
        <section aria-labelledby="lives-anteriores" className="space-y-3">
          <h2 id="lives-anteriores" className="font-serif text-lg font-semibold text-fg">
            Anteriores
          </h2>
          <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {past.map((l) => (
              <li key={l.id} className="min-w-0">
                <LiveCard live={l} now={now} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
