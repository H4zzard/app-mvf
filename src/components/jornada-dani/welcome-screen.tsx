"use client";

import { useEffect, useRef, useState } from "react";
import { DaniIcon } from "@/components/dani/icon";
import { PRESENTATION_CHANNEL, PRESENTATION_PENDING, VIDEO_PENDING, WELCOME_VIDEO_LESSONS } from "@/config/jornada-dani";
import { introText, presentationReady, PRESENTATION_MAX, slotPassed, SKIP_LABELS, SLOTS, TEST_MODE, VIDS, videoTitle, WELCOME, type VideoSlot } from "@/lib/jornada-dani/boas-vindas";
import type { DaniJourneyState } from "@/lib/jornada-dani/registro";
import { setBusy } from "@/lib/app-update/busy";
import { requestWelcomeVideo } from "@/app/(app)/jornada/actions";
import { daniEpoch } from "@/components/jornada-dani/epoch";

/**
 * Boas-vindas obrigatórias + apresentação (spec §5; `renderWelcome`/`player`/`composer`).
 * “Assistido” só pelo término REAL do vídeo (evento `ended` + confirmação do servidor na conta real).
 * Sem “Pular”. Vídeo sem mídia (V1) fica pendente. Sem canal definido, nada é publicado.
 * D196: na conta com o modo de teste ligado pela equipe aparecem “Pular vídeo — modo de teste” e “Continuar — modo
 * de teste”. D208: com `DANI_SKIP_FOR_ALL`, todas têm “Pular vídeo”/“Pular apresentação” (decidido no servidor,
 * `skip`); o servidor registra o pulo à parte (nunca “assistido”/“publicado”).
 */
export interface WelcomeProps {
  w: number;
  nome: string;
  objetivo: string;
  state: DaniJourneyState;
  draft: string | null;
  onDraft: (text: string) => void;
  onEnded: (slot: VideoSlot) => void;
  onVideoState: (s: DaniJourneyState) => void;
  onToast: (m: string) => void;
  onNext: () => void;
  onBack: () => void;
  /** D196: modo de teste da conta (servidor): só muda os textos dos atalhos. */
  test?: boolean;
  /** D196/D208: atalhos de pular liberados (servidor). */
  skip?: boolean;
  onSkipVideo?: (slot: VideoSlot) => Promise<boolean>;
  onSkipPresentation?: () => Promise<boolean>;
}

export function WelcomeScreen(p: WelcomeProps) {
  const { w: i, state } = p;
  const bars = [0, 1, 2, 3].map((n) => <i key={n} className={n <= i ? "on" : ""} />);
  const test = !!p.skip;
  const L = p.test ? TEST_MODE : SKIP_LABELS;
  const watched = i < 3 && !!state.videos[SLOTS[i]]?.watchedAt;
  const skipped = i < 3 && !watched && test && !!state.videos[SLOTS[i]]?.testSkippedAt;
  const seen = i < 3 && slotPassed(state.videos[SLOTS[i]], test);
  const published = !!state.presentation.publishedAt;
  const presSkipped = !published && test && !!state.presentation.testSkippedAt;

  let body: React.ReactNode;
  let foot: React.ReactNode = null;
  if (i < 3) {
    body = (
      <>
        <div className="eyebrow">{WELCOME.videoEyebrow(i)}</div>
        <h1>{videoTitle(i, p.nome)}</h1>
        <Player key={i} i={i} seen={watched} onEnded={p.onEnded} onVideoState={p.onVideoState} onToast={p.onToast} />
        {skipped ? (
          <p className="small muted" role="note">
            {L.skippedVideo}
          </p>
        ) : null}
        {test && !seen && p.onSkipVideo ? <TestSkip label={L.skipVideo} run={() => p.onSkipVideo!(SLOTS[i])} /> : null}
      </>
    );
    foot = (
      <button type="button" className="btn" onClick={p.onNext} disabled={!seen}>
        {seen ? (
          <>
            {i < 2 ? WELCOME.next : WELCOME.toPresentation} <DaniIcon name="chev" size={18} />
          </>
        ) : (
          WELCOME.wait
        )}
      </button>
    );
  } else {
    body = (
      <>
        <div className="eyebrow">{WELCOME.presEyebrow}</div>
        <h1>{WELCOME.presTitle}</h1>
        <p className="muted">{WELCOME.presLead}</p>
        <Composer nome={p.nome} objetivo={p.objetivo} presentation={state.presentation} draft={p.draft} onDraft={p.onDraft} />
        {presSkipped ? (
          <p className="small muted" role="note">
            {L.skippedPresentation}
          </p>
        ) : null}
        {test && !published && !presSkipped && p.onSkipPresentation ? <TestSkip label={L.skipPresentation} run={p.onSkipPresentation} /> : null}
      </>
    );
    foot = published || presSkipped ? (
      <button type="button" className="btn" onClick={p.onNext}>
        {WELCOME.finalButton} <DaniIcon name="chev" size={18} />
      </button>
    ) : null;
  }

  return (
    <div className="quiz">
      <div className="qtop">
        {i ? (
          <button type="button" className="back" onClick={p.onBack}>
            <DaniIcon name="back" size={20} /> Voltar
          </button>
        ) : (
          <span />
        )}
      </div>
      <div className="stories s4">{bars}</div>
      <div className="qbody" key={i}>
        {body}
      </div>
      {foot ? <div className="qfoot">{foot}</div> : null}
    </div>
  );
}

/** D196: atalho do modo de teste (botão secundário, ocupado enquanto o servidor confirma). */
function TestSkip({ label, run }: { label: string; run: () => Promise<boolean> }) {
  const [busy, setBusyState] = useState(false);
  return (
    <div className="yn" style={{ marginTop: 12 }}>
      <button
        type="button"
        disabled={busy}
        aria-busy={busy || undefined}
        onClick={() => {
          setBusyState(true);
          void run().finally(() => setBusyState(false));
        }}
      >
        {busy ? "Registrando…" : label}
      </button>
    </div>
  );
}

/** Player do vídeo obrigatório (também no card V1–V3 do plano, etapa 04). */
export function Player({ i, seen, onEnded, onVideoState, onToast }: { i: number; seen: boolean; onEnded: (slot: VideoSlot) => void; onVideoState: (s: DaniJourneyState) => void; onToast: (m: string) => void }) {
  const slot = SLOTS[i];
  const pending = !WELCOME_VIDEO_LESSONS[slot];
  const [url, setUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [pct, setPct] = useState(0);
  const video = useRef<HTMLVideoElement>(null);
  const maxSeen = useRef(0);

  useEffect(() => () => setBusy("jornada-video", false), []);

  const tap = async () => {
    if (seen || pending || loading) return;
    const v = video.current;
    if (url && v) {
      if (v.paused) void v.play().catch(() => undefined);
      else v.pause();
      return;
    }
    setLoading(true);
    const r = await requestWelcomeVideo(slot, daniEpoch());
    setLoading(false);
    if (!r.ok) {
      onToast(r.message);
      return;
    }
    if (r.state) onVideoState(r.state);
    setUrl(r.url);
  };

  // URL nova: tenta tocar (ainda dentro do gesto do toque). Bloqueado → ela toca de novo.
  useEffect(() => {
    if (url) void video.current?.play().catch(() => undefined);
  }, [url]);

  const sub = seen ? WELCOME.seen : pending ? VIDEO_PENDING : WELCOME.tap;
  const showCover = !url || !playing;
  return (
    <button type="button" className="vid" onClick={tap} disabled={pending && !seen} aria-label={`${VIDS[i][0]}: ${sub}`} aria-busy={loading || undefined}>
      {url && !seen ? (
        <video
          ref={video}
          src={url}
          playsInline
          preload="auto"
          className="absolute inset-0 h-full w-full object-contain"
          onPlay={() => {
            setPlaying(true);
            setBusy("jornada-video", true);
          }}
          onPause={() => {
            setPlaying(false);
            setBusy("jornada-video", false);
          }}
          onSeeking={(e) => {
            // Sem controles de avanço: um salto além do já assistido volta ao ponto.
            const v = e.currentTarget;
            if (v.currentTime > maxSeen.current + 1) v.currentTime = maxSeen.current;
          }}
          onTimeUpdate={(e) => {
            const v = e.currentTarget;
            if (!v.seeking) maxSeen.current = Math.max(maxSeen.current, v.currentTime);
            if (v.duration > 0) setPct((v.currentTime / v.duration) * 100);
          }}
          onEnded={(e) => {
            const v = e.currentTarget;
            setPlaying(false);
            setBusy("jornada-video", false);
            // Término natural (saltos são desfeitos em `onSeeking`); o servidor ainda confere o tempo.
            if (v.duration > 0 && maxSeen.current >= v.duration * 0.9) onEnded(slot);
          }}
        />
      ) : null}
      {showCover ? (
        <>
          <span className="play relative">
            <DaniIcon name={seen ? "check" : "play"} size={28} />
          </span>
          <span className="vt relative">
            <b>{VIDS[i][0]}</b>
            <small>{sub}</small>
          </span>
        </>
      ) : null}
      <span className="vbar">
        <i style={{ width: `${seen ? 100 : pct}%` }} />
      </span>
    </button>
  );
}

/** Apresentação na tribo (também no card PRES do plano, etapa 04). */
export function Composer({ nome, objetivo, presentation, draft, onDraft }: { nome: string; objetivo: string; presentation: DaniJourneyState["presentation"]; draft: string | null; onDraft: (t: string) => void }) {
  const p = presentation;
  if (p.publishedAt && p.publishedText) {
    return (
      <>
        <div className="feed">
          <div className="mine">
            <b>{nome || "Você"}</b>
            <br />
            {p.publishedText.split("\n").map((l, k) => (
              <span key={k}>
                {k ? <br /> : null}
                {l}
              </span>
            ))}
            <small>{WELCOME.publishedNow}</small>
          </div>
        </div>
        <p className="muted small" style={{ marginTop: 8 }}>
          {WELCOME.publishedNote}
        </p>
      </>
    );
  }
  const txt = draft ?? introText(nome, objetivo);
  // Sem canal definido (pendência §13) o botão não publica, mesmo com o texto pronto.
  const ok = presentationReady(txt) && PRESENTATION_CHANNEL !== null;
  return (
    <>
      <div className="hi">
        <b>{WELCOME.exampleLabel}</b>
        <p>{WELCOME.example}</p>
      </div>
      <label className="small muted" htmlFor="msg" style={{ display: "block", margin: "12px 0 4px" }}>
        {WELCOME.composerLabel}
      </label>
      <textarea id="msg" className="edit" style={{ minHeight: 170 }} maxLength={PRESENTATION_MAX} value={txt} onChange={(e) => onDraft(e.target.value)} />
      <button type="button" className="btn" style={{ marginTop: 8 }} disabled={!ok}>
        {WELCOME.publish}
      </button>
      {PRESENTATION_CHANNEL === null ? (
        <p className="muted small" style={{ marginTop: 8 }} role="note">
          {PRESENTATION_PENDING}
        </p>
      ) : null}
    </>
  );
}
