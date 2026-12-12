"use client";

import { useEffect, useRef } from "react";
import { DaniIcon } from "@/components/dani/icon";
import { DANI_ICONS } from "@/lib/design/dani-icons";
import { BACK, BLOCKS, CONTINUE, HELLO, MAXLEN, needsButton, peekName, segments, valid, type DaniAnswers, type DaniQuestion } from "@/lib/jornada-dani/quiz";

/**
 * Perguntas (spec §3; `renderQuiz`/`renderHello`/`paintPeek` do protótipo). Só desenho e eventos:
 * as regras vêm de `src/lib/jornada-dani/quiz.ts`. `nonce` recria o corpo a cada toque, como o
 * protótipo (que redesenha a tela inteira e reinicia a animação `rise`).
 */
export interface QuizScreenProps {
  list: readonly DaniQuestion[];
  qi: number;
  ans: DaniAnswers;
  nonce: number;
  savedLabel: string;
  focusMore: number;
  /** Última opção tocada: o foco volta para ela depois do redesenho (teclado). */
  lastPick: string | null;
  onInput: (key: string, value: string) => void;
  /** `keyboard`: acionada por teclado (o foco volta para a opção depois do redesenho). */
  onPick: (value: string, keyboard: boolean) => void;
  onNext: () => void;
  onBack: () => void;
}

const str = (v: DaniAnswers[string]) => (typeof v === "string" ? v : "");

function Segs({ list, qi }: { list: readonly DaniQuestion[]; qi: number }) {
  return (
    <div className="qsegs" aria-label="Progresso">
      {segments(list, qi).map((w, i) => (
        <i key={i}>
          <b style={{ width: `${w}%` }} />
        </i>
      ))}
    </div>
  );
}

function NextButton({ enabled, onNext }: { enabled: boolean; onNext: () => void }) {
  return (
    <button className="btn" type="button" onClick={onNext} disabled={!enabled}>
      {CONTINUE} <DaniIcon name="chev" size={18} />
    </button>
  );
}

const enterAdvances = (onNext: () => void) => (e: React.KeyboardEvent<HTMLInputElement>) => {
  if (e.key === "Enter") {
    e.preventDefault();
    onNext();
  }
};

export function QuizScreen(p: QuizScreenProps) {
  return p.qi === 0 ? <Hello {...p} /> : <Question {...p} />;
}

function Hello({ list, qi, ans, savedLabel, onInput, onNext }: QuizScreenProps) {
  const q = list[qi];
  const nome = peekName(ans);
  const raw = str(ans[1]);
  const chip = (icon: React.ReactNode, t: string) => (
    <span key={t}>
      <svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true">
        {icon}
      </svg>
      {t}
    </span>
  );
  return (
    <div className="quiz ob">
      <div className="ob-glow" aria-hidden="true" />
      <div className="qtop">
        <div
          className="mk"
          style={{ width: 32, height: 32, borderRadius: 10, background: "var(--brand)", color: "#fff", display: "grid", placeItems: "center", fontSize: 11, fontWeight: 800 }}
        >
          MVF
        </div>
        <span className="small muted">{savedLabel}</span>
      </div>
      <Segs list={list} qi={qi} />
      <div className="ob-hero">
        <div className="ob-orb" aria-hidden="true">
          <i />
          <i />
          <span>MVF</span>
        </div>
        <h1>
          {HELLO.title[0]}
          <em>{HELLO.title[1]}</em>
          {HELLO.title[2]}
        </h1>
        <p className="muted" style={{ fontSize: 16 }}>
          {HELLO.lead}
        </p>
        <div className="ob-facts">
          {chip(<path d="M5 7h14M5 12h14M5 17h9" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" fill="none" />, HELLO.chips[0])}
          {chip(<g dangerouslySetInnerHTML={{ __html: DANI_ICONS.clock }} />, HELLO.chips[1])}
          {chip(<g dangerouslySetInnerHTML={{ __html: DANI_ICONS.pen }} />, HELLO.chips[2])}
        </div>
      </div>
      <div className="ob-q">
        <div className="eyebrow">{HELLO.eyebrow}</div>
        <h2>{HELLO.question}</h2>
        <p className="muted small" style={{ marginTop: 6 }}>
          {q.h}
        </p>
        <input
          className="qin"
          type="text"
          maxLength={MAXLEN.text}
          autoComplete="given-name"
          placeholder={q.ph}
          aria-label={q.ph}
          value={raw}
          onChange={(e) => onInput("1", e.target.value)}
          onKeyDown={enterAdvances(onNext)}
        />
        <div className="ob-help">
          <span />
          <span>{raw.length}/40</span>
        </div>
      </div>
      <div className={nome ? "ob-peek open" : "ob-peek"} aria-live="polite">
        <div className="ob-head">
          <span className="ob-lock">
            <DaniIcon name={nome ? "check" : "lock"} size={18} />
          </span>
          <div>
            <b>{nome ? HELLO.peekOpen.title(nome) : HELLO.peekLocked.title}</b>
            <small>{nome ? HELLO.peekOpen.sub : HELLO.peekLocked.sub}</small>
          </div>
        </div>
        <div className="ob-sk" aria-hidden="true">
          {HELLO.peekItems.map((t) => (
            <div key={t}>{t}</div>
          ))}
        </div>
      </div>
      <div className="qfoot">
        <NextButton enabled={valid(q, ans)} onNext={onNext} />
        <p className="ob-note" style={{ visibility: nome ? "hidden" : "visible" }}>
          {HELLO.note}
        </p>
      </div>
    </div>
  );
}

function Question({ list, qi, ans, nonce, focusMore, lastPick, onInput, onPick, onNext, onBack }: QuizScreenProps) {
  const q = list[qi];
  const v = ans[q.id];
  const heading = useRef<HTMLHeadingElement>(null);
  const more = useRef<HTMLInputElement>(null);
  const body = useRef<HTMLDivElement>(null);

  // Nova pergunta: foco no título (leitores de tela anunciam), sem rolar.
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, [q.id]);
  useEffect(() => {
    if (!lastPick || !body.current) return;
    const btn = [...body.current.querySelectorAll<HTMLButtonElement>("button.opt")].find((b) => b.dataset.v === lastPick);
    if (btn && document.activeElement === document.body) btn.focus({ preventScroll: true });
  }, [nonce, lastPick]);
  // Q15 “Sim”: foco no campo extra (`$('#qin').focus()` do protótipo).
  useEffect(() => {
    if (focusMore) more.current?.focus();
  }, [focusMore]);

  let field: React.ReactNode;
  if (q.type === "text" || q.type === "tel") {
    field = (
      <input
        className="qin"
        type={q.type === "tel" ? "tel" : "text"}
        maxLength={MAXLEN.text}
        placeholder={q.ph}
        aria-label={q.t}
        value={str(v)}
        onChange={(e) => onInput(String(q.id), e.target.value)}
        onKeyDown={enterAdvances(onNext)}
      />
    );
  } else if (q.type === "long") {
    field = <textarea className="qin" maxLength={MAXLEN.long} placeholder={q.ph} aria-label={q.t} value={str(v)} onChange={(e) => onInput(String(q.id), e.target.value)} />;
  } else {
    field = (
      <>
        <div className={q.type === "many" ? "opts many" : "opts"}>
          {q.o!.map((o) => {
            const on = q.type === "many" ? Array.isArray(v) && v.includes(o) : v === o;
            return (
              <button key={o} type="button" data-v={o} className={on ? "opt on" : "opt"} aria-pressed={on} onClick={(e) => onPick(o, e.detail === 0)}>
                <span className="mrk">
                  <DaniIcon name="check" size={14} />
                </span>
                <span>{o}</span>
              </button>
            );
          })}
        </div>
        {q.more && v === q.more ? (
          <input
            ref={more}
            className="qin"
            maxLength={MAXLEN.more}
            placeholder={q.moreph}
            aria-label={q.moreph}
            value={str(ans[`${q.id}x`])}
            onChange={(e) => onInput(`${q.id}x`, e.target.value)}
            onKeyDown={enterAdvances(onNext)}
          />
        ) : null}
      </>
    );
  }

  return (
    <div className="quiz">
      <div className="qtop">
        <button type="button" className="back" onClick={onBack}>
          <DaniIcon name="back" size={20} /> {BACK}
        </button>
        <span className="small muted">{BLOCKS[q.b]}</span>
      </div>
      <Segs list={list} qi={qi} />
      <div className="qbody" key={nonce} ref={body}>
        <div className="eyebrow">{BLOCKS[q.b]}</div>
        <h2 ref={heading} tabIndex={-1} style={{ outline: "none" }}>
          {q.t}
        </h2>
        {q.h ? <p>{q.h}</p> : null}
        {field}
      </div>
      {needsButton(q, ans) ? (
        <div className="qfoot">
          <NextButton enabled={valid(q, ans)} onNext={onNext} />
        </div>
      ) : null}
    </div>
  );
}
