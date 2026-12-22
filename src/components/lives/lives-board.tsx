"use client";

import { useEffect, useLayoutEffect, useRef, useState, useTransition } from "react";
import { CalendarClock, Check, ExternalLink, Lock, PlayCircle, Radio, Sparkles, Users, X } from "lucide-react";
import { buttonClasses } from "@/components/ui/button";
import { LiveThumb } from "@/components/lives/live-thumb";
import { cn } from "@/lib/cn";
import { LIVE_STATUS_LABEL, type LiveCard } from "@/lib/lives/rules";
import { confirmedLabel, rsvpOpen, type RsvpView, type Voter } from "@/lib/lives/rsvp";
import { rsvpListAction, rsvpVoteAction } from "@/app/(app)/comunidade/lives-actions";

export interface ScaleOffer {
  /** Link de compra com desconto de aluna (cadastrado por um admin) ou null. */
  url: string | null;
  note: string;
  /** Canal oficial da equipe (quando não há link de compra cadastrado). */
  supportUrl: string | null;
}

/**
 * Lives na Tribo (D202). Todas veem as lives; só a turma MVF SCALE (e a equipe) entra. Para as demais o servidor não
 * mandou link nenhum (`locked`): tocar na live abre o convite do SCALE com desconto de aluna.
 */
export function LivesBoard({
  cards,
  thumbBase,
  offer,
  rsvp,
}: {
  cards: LiveCard[] | null;
  thumbBase: string;
  offer: ScaleOffer;
  /** Votação de presença (D203) das lives agendadas; `null` = votação indisponível (migration não aplicada). */
  rsvp?: Record<string, RsvpView> | null;
}) {
  const [offerOpen, setOfferOpen] = useState(false);
  const [votersOf, setVotersOf] = useState<{ title: string; view: RsvpView } | null>(null);
  // Tela escondida por <Activity>: fecha os pop-ups ao sair.
  useLayoutEffect(
    () => () => {
      setOfferOpen(false);
      setVotersOf(null);
    },
    [],
  );

  if (cards === null)
    return <p className="rounded-2xl border border-line bg-card p-4 text-sm text-muted">Não conseguimos carregar as lives agora. Recarregue a página em instantes.</p>;

  const live = cards.filter((c) => c.status === "ao_vivo");
  const next = cards.filter((c) => c.status === "agendada");
  const past = cards.filter((c) => c.status === "encerrada");
  const locked = cards.some((c) => c.locked);

  return (
    <div className="space-y-6">
      {locked ? (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-surface p-4 text-sm">
          <Lock aria-hidden className="size-5 shrink-0 text-accent" />
          <p className="min-w-0 flex-1 text-fg">
            As lives ao vivo são exclusivas da turma <strong>MVF SCALE</strong>. Você pode ver a agenda; para entrar, conheça o SCALE com desconto de aluna.
          </p>
          <button type="button" onClick={() => setOfferOpen(true)} aria-haspopup="dialog" className={buttonClasses("secondary", "sm")}>
            Conhecer o SCALE
          </button>
        </div>
      ) : null}

      {cards.length === 0 ? (
        <div className="grid place-items-center rounded-2xl border border-line bg-card px-4 py-12 text-center">
          <Radio aria-hidden className="size-8 text-accent" />
          <p className="mt-3 font-semibold text-fg">Nenhuma live marcada agora</p>
          <p className="mt-1 max-w-sm text-sm text-muted">Quando a equipe divulgar a próxima live, ela aparece aqui.</p>
        </div>
      ) : null}

      {[
        { id: "agora", title: "Acontecendo agora", list: live },
        { id: "proximas", title: "Próximas lives", list: next },
        { id: "anteriores", title: "Lives anteriores", list: past },
      ].map((s) =>
        s.list.length ? (
          <section key={s.id} aria-labelledby={`lives-${s.id}`} className="space-y-3">
            <h2 id={`lives-${s.id}`} className="font-serif text-lg font-semibold text-fg">
              {s.title}
            </h2>
            <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {s.list.map((c) => (
                <li key={c.id} className="min-w-0">
                  <LiveItem
                    card={c}
                    thumb={thumbBase + c.thumbKey}
                    onLocked={() => setOfferOpen(true)}
                    rsvp={rsvpOpen(c.status) ? (rsvp?.[c.id] ?? null) : null}
                    onShowVoters={(view) => setVotersOf({ title: c.title, view })}
                  />
                </li>
              ))}
            </ul>
          </section>
        ) : null,
      )}

      {offerOpen ? <ScaleOfferDialog offer={offer} onClose={() => setOfferOpen(false)} /> : null}
      {votersOf ? <VotersDialog title={votersOf.title} view={votersOf.view} onClose={() => setVotersOf(null)} /> : null}
    </div>
  );
}

function LiveItem({
  card,
  thumb,
  onLocked,
  rsvp,
  onShowVoters,
}: {
  card: LiveCard;
  thumb: string;
  onLocked: () => void;
  rsvp: RsvpView | null;
  onShowVoters: (view: RsvpView) => void;
}) {
  const href = card.enterUrl ?? card.replayUrl;
  const action = card.locked
    ? { label: card.status === "ao_vivo" ? "Entrar na live" : card.status === "encerrada" ? "Ver gravação" : "Ver detalhes", icon: Lock }
    : card.enterUrl
      ? { label: card.status === "ao_vivo" ? "Entrar na live" : "Link da live", icon: ExternalLink }
      : card.replayUrl
        ? { label: "Assistir à gravação", icon: PlayCircle }
        : null;
  const inner = (
    <>
      <LiveThumb src={thumb} status={card.status} locked={card.locked} />
      <div className="mt-3 min-w-0 space-y-1.5">
        <p className="text-xs font-semibold uppercase tracking-wide text-accent">{LIVE_STATUS_LABEL[card.status]}</p>
        <h3 className="text-base font-semibold text-fg [overflow-wrap:anywhere]">{card.title}</h3>
        {card.when ? (
          <p className="flex items-start gap-1.5 text-sm text-muted">
            <CalendarClock aria-hidden className="mt-0.5 size-4 shrink-0 text-accent" />
            <span className="[overflow-wrap:anywhere]">{card.when}</span>
          </p>
        ) : null}
        {card.description ? <p className="line-clamp-3 whitespace-pre-line text-sm text-muted [overflow-wrap:anywhere]">{card.description}</p> : null}
      </div>
    </>
  );
  const box = "group block w-full rounded-xl text-left transition-colors focus-visible:outline-2 focus-visible:outline-brand";
  const cta = action ? (
    <span className={cn(buttonClasses(card.status === "ao_vivo" ? "primary" : "secondary", "sm"), "mt-3 w-full")}>
      <action.icon aria-hidden className="size-4" /> {action.label}
    </span>
  ) : (
    <p className="mt-3 text-xs text-muted">{card.status === "encerrada" ? "Gravação ainda não disponível." : "O link aparece aqui quando a equipe divulgar."}</p>
  );

  const main = card.locked ? (
    <button type="button" onClick={onLocked} aria-haspopup="dialog" className={box}>
      {inner}
      {cta}
    </button>
  ) : href ? (
    <a href={href} target="_blank" rel="noopener noreferrer" className={box}>
      {inner}
      {cta}
    </a>
  ) : (
    <div className={box}>
      {inner}
      {cta}
    </div>
  );
  return (
    <article className="flex h-full flex-col rounded-2xl border border-line bg-card p-3 shadow-card hover:border-brand/60">
      {main}
      {rsvp ? <RsvpBlock liveId={card.id} initial={rsvp} onShowVoters={onShowVoters} /> : null}
    </article>
  );
}

const RSVP_ERROR: Record<string, string> = {
  fechada: "A votação desta live já foi encerrada.",
  sem_acesso: "Só a turma MVF SCALE vota.",
  inativa: "A votação ainda está sendo ativada.",
  invalida: "Não foi possível registrar o voto.",
  falha: "Não conseguimos registrar agora. Tente de novo.",
};

/**
 * Votação de presença (D203): só a turma SCALE vota (Vou / Não vou, pode mudar). As demais veem quantas confirmaram e
 * quem (nome + tag), sem votar. O voto só aparece marcado depois que o banco confirma.
 */
function RsvpBlock({ liveId, initial, onShowVoters }: { liveId: string; initial: RsvpView; onShowVoters: (view: RsvpView) => void }) {
  const [view, setView] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function vote(going: boolean) {
    setError(null);
    start(async () => {
      const r = await rsvpVoteAction(liveId, going);
      if (r.ok) setView(r.rsvp);
      else setError(RSVP_ERROR[r.error] ?? RSVP_ERROR.falha);
    });
  }

  function showVoters() {
    setError(null);
    start(async () => {
      const r = await rsvpListAction(liveId);
      if (r.ok) setView(r.rsvp);
      onShowVoters(r.ok ? r.rsvp : view);
    });
  }

  return (
    <div className="mt-3 space-y-2 border-t border-line pt-3">
      {view.canVote ? (
        <fieldset disabled={pending}>
          <legend className="text-sm font-semibold text-fg">Você vai comparecer?</legend>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {[
              { going: true, label: "Vou" },
              { going: false, label: "Não vou" },
            ].map((o) => (
              <button
                key={o.label}
                type="button"
                onClick={() => vote(o.going)}
                aria-pressed={view.mine === o.going}
                className={cn(
                  "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border text-sm font-semibold transition-colors disabled:opacity-60",
                  view.mine === o.going ? "border-brand bg-brand text-paper" : "border-line bg-surface text-fg hover:border-brand/60",
                )}
              >
                {view.mine === o.going ? <Check aria-hidden className="size-4" /> : null}
                {o.label}
              </button>
            ))}
          </div>
        </fieldset>
      ) : !view.staff ? (
        <p className="text-xs text-muted">A votação de presença é da turma MVF SCALE. Você pode ver quem confirmou.</p>
      ) : null}
      <button type="button" onClick={showVoters} disabled={pending} aria-haspopup="dialog" className="inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-accent hover:underline disabled:opacity-60">
        <Users aria-hidden className="size-4" />
        {confirmedLabel(view.goingCount)}
        {view.staff ? ` · ${view.notGoingCount} não ${view.notGoingCount === 1 ? "vai" : "vão"}` : ""} · ver quem vai
      </button>
      {error ? (
        <p role="alert" className="text-xs text-warning">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function VoterList({ voters, empty }: { voters: Voter[]; empty: string }) {
  if (!voters.length) return <p className="text-sm text-muted">{empty}</p>;
  return (
    <ul className="divide-y divide-line">
      {voters.map((v, i) => (
        <li key={`${v.name}-${i}`} className="flex min-h-11 items-center gap-2 py-1.5 text-sm text-fg">
          <span className="min-w-0 [overflow-wrap:anywhere]">{v.name}</span>
          {v.tag ? (
            <span
              className={cn(
                "inline-flex shrink-0 items-center rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ring-1 ring-inset",
                v.tag === "scale" ? "bg-brand text-paper ring-brand" : "bg-blush text-accent ring-brand/25",
              )}
            >
              {v.tag === "scale" ? "SCALE" : "Equipe MVF"}
            </span>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

/** Quem vai (todas veem, com a tag SCALE ao lado do nome). Quem não vai: só a equipe. */
function VotersDialog({ title, view, onClose }: { title: string; view: RsvpView; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby="voters-title"
      onClose={() => {
        if (!ref.current?.open) onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) ref.current?.close();
      }}
      className="mvf-sheet m-auto w-[min(28rem,calc(100vw-1.5rem))] max-w-none rounded-3xl border border-line bg-canvas p-0 text-fg shadow-raised"
    >
      <div className="max-h-[85dvh] overflow-y-auto p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <h2 id="voters-title" className="min-w-0 flex-1 font-serif text-lg font-semibold leading-snug text-fg [overflow-wrap:anywhere]">
            Presença: {title}
          </h2>
          <button type="button" onClick={() => ref.current?.close()} aria-label="Fechar" className="-mr-1 -mt-1 grid size-11 shrink-0 place-items-center rounded-full text-muted hover:bg-blush hover:text-fg">
            <X aria-hidden className="size-5" />
          </button>
        </div>
        <section aria-labelledby="voters-going" className="mt-4">
          <h3 id="voters-going" className="text-sm font-semibold text-fg">
            Vão comparecer ({view.goingCount})
          </h3>
          <div className="mt-1">
            <VoterList voters={view.going} empty="Ninguém confirmou ainda." />
          </div>
        </section>
        {view.notGoing ? (
          <section aria-labelledby="voters-not" className="mt-5">
            <h3 id="voters-not" className="text-sm font-semibold text-fg">
              Não vão ({view.notGoingCount}) <span className="font-normal text-muted">· visível só para a equipe</span>
            </h3>
            <div className="mt-1">
              <VoterList voters={view.notGoing} empty="Ninguém respondeu “Não vou”." />
            </div>
          </section>
        ) : (
          <p className="mt-4 text-xs text-muted">{view.notGoingCount === 1 ? "1 aluna respondeu que não vai." : `${view.notGoingCount} alunas responderam que não vão.`}</p>
        )}
      </div>
    </dialog>
  );
}

/**
 * Convite do SCALE (D202): <dialog> nativo no centro (foco preso, Esc e clique fora fecham). O link de compra com
 * desconto de aluna e o texto da condição vêm da Gestão; sem link, leva ao canal oficial da equipe. Nada inventado.
 */
function ScaleOfferDialog({ offer, onClose }: { offer: ScaleOffer; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby="scale-offer-title"
      aria-describedby="scale-offer-text"
      onClose={() => {
        if (!ref.current?.open) onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) ref.current?.close();
      }}
      className="mvf-sheet m-auto w-[min(30rem,calc(100vw-1.5rem))] max-w-none rounded-3xl border border-line bg-canvas p-0 text-fg shadow-raised"
    >
      <div className="max-h-[88dvh] overflow-y-auto p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-xl bg-brand text-paper">
            <Sparkles className="size-5" />
          </span>
          <h2 id="scale-offer-title" className="min-w-0 flex-1 font-serif text-xl font-semibold leading-snug text-fg">
            Lives exclusivas do MVF SCALE
          </h2>
          <button
            type="button"
            onClick={() => ref.current?.close()}
            aria-label="Fechar"
            className="-mr-1 -mt-1 grid size-11 shrink-0 place-items-center rounded-full text-muted hover:bg-blush hover:text-fg"
          >
            <X aria-hidden className="size-5" />
          </button>
        </div>
        <div id="scale-offer-text" className="mt-3 space-y-2 text-sm text-muted">
          <p>
            As lives ao vivo são para as alunas do acompanhamento <strong className="text-fg">MVF SCALE</strong>. Como aluna MVF, você pode entrar no SCALE com
            desconto de aluna.
          </p>
          {offer.note ? <p className="rounded-xl border border-line bg-surface px-3 py-2.5 text-fg">{offer.note}</p> : null}
        </div>
        <div className="mt-5 flex flex-col gap-2">
          {offer.url ? (
            <a href={offer.url} target="_blank" rel="noopener noreferrer" className={cn(buttonClasses("primary", "md"), "w-full")}>
              Quero o SCALE com desconto de aluna <ExternalLink aria-hidden className="size-4" />
            </a>
          ) : offer.supportUrl ? (
            <a href={offer.supportUrl} target="_blank" rel="noopener noreferrer" className={cn(buttonClasses("primary", "md"), "w-full")}>
              Falar com a equipe sobre o SCALE <ExternalLink aria-hidden className="size-4" />
            </a>
          ) : null}
          <button type="button" onClick={() => ref.current?.close()} className={cn(buttonClasses("ghost", "md"), "w-full")}>
            Agora não
          </button>
        </div>
      </div>
    </dialog>
  );
}
