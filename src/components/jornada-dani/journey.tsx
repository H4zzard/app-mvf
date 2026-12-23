"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AUTO_ADVANCE_MS, HELLO, nameOf, tipFor, toggleMany, valid, visible, type DaniAnswers } from "@/lib/jornada-dani/quiz";
import { firstWelcomeStep, TEST_MODE, type VideoSlot } from "@/lib/jornada-dani/boas-vindas";
import { hasPrivacyAck, REJECTION_MESSAGE, welcomeDone, type DaniJourneyState } from "@/lib/jornada-dani/registro";
import type { GenStatus } from "@/lib/jornada-dani/geracao";
import { registerBusySource, whileBusy } from "@/lib/app-update/busy";
import {
  acceptDaniNotice,
  generatePlan,
  markVideoEnded,
  savePresentationDraft,
  saveQuizProgress,
  skipPresentationForTest,
  skipWelcomeVideoForTest,
} from "@/app/(app)/jornada/actions";
import { DANI_PRIVACY_NOTICE } from "@/config/jornada-dani";
import { AvisoScreen } from "./aviso-screen";
import { daniEpoch } from "@/components/jornada-dani/epoch";
import { QuizScreen } from "./quiz-screen";
import { GenScreen } from "./gen-screen";
import { WelcomeScreen } from "./welcome-screen";

/**
 * Jornada da Dani: quiz → “Montando o plano” → 3 vídeos → apresentação (spec §2–§5). Tela cheia
 * (sem menu), coluna de 400 px como o celular do protótipo.
 *
 * - `persistido`: cada avanço grava as respostas (servidor, revisão otimista); retomada pelo estado
 *   gravado. O rótulo “Salvo na sua conta” só aparece com a gravação confirmada.
 * - `memoria` (só desenvolvimento): nada é gravado; recarregar recomeça. A geração passa pelo servidor.
 */
export type JourneyMode = "memoria" | "persistido";
type Screen = "aviso" | "quiz" | "gen" | "welcome";

const DEV_LABEL = "Só nesta sessão (desenvolvimento)";

function useToast() {
  const [t, setT] = useState({ text: "", show: false });
  const timer = useRef<number | undefined>(undefined);
  const show = useCallback((text: string) => {
    setT({ text, show: true });
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setT((x) => ({ ...x, show: false })), 2200);
  }, []);
  return [t, show] as const;
}

export function DaniJourney({
  mode,
  initial,
  previewStep,
  simulate,
  test = false,
  skip = false,
}: {
  mode: JourneyMode;
  initial: DaniJourneyState;
  previewStep: number | null;
  simulate: "demora" | "erro" | null;
  /** D196: modo de teste da conta (decidido no servidor). */
  test?: boolean;
  /** D208: atalhos de pular (modo de teste OU liberados para todas), decididos no servidor. */
  skip?: boolean;
}) {
  const router = useRouter();
  const [state, setState] = useState(initial);
  const [ans, setAns] = useState<DaniAnswers>(initial.answers);
  const afterNotice = (s: DaniJourneyState): Screen => (previewStep !== null || s.generation.status === "concluida" ? "welcome" : "quiz");
  const [screen, setScreen] = useState<Screen>(() =>
    previewStep === null && !hasPrivacyAck(initial, DANI_PRIVACY_NOTICE.version) ? "aviso" : afterNotice(initial),
  );
  const [ackBusy, setAckBusy] = useState(false);
  const [qi, setQi] = useState(() => Math.max(0, visible(initial.answers).findIndex((q) => q.id === initial.cursor)));
  const [w, setW] = useState(() => previewStep ?? firstWelcomeStep(initial.videos, skip));
  const [nonce, setNonce] = useState(0);
  const [lastPick, setLastPick] = useState<string | null>(null);
  const [focusMore, setFocusMore] = useState(0);
  const [save, setSave] = useState<"ok" | "salvando" | "erro">("ok");
  const [gen, setGen] = useState<{ status: GenStatus; attempt: number }>({ status: "pendente", attempt: 0 });
  const [draft, setDraft] = useState<string | null>(initial.presentation.draft);
  const [toast, showToast] = useToast();
  const view = useRef<HTMLElement>(null);

  // Valores mais novos para o avanço automático (320 ms) e para o salvamento em fila.
  const latest = useRef({ ans, qi, screen });
  useEffect(() => {
    latest.current = { ans, qi, screen };
  });
  const locked = useRef(false);
  const saveQueue = useRef<Promise<unknown>>(Promise.resolve());

  // Memória: recarregar perde tudo → a atualização do app espera. Persistido: espera gravações.
  useEffect(
    () => registerBusySource("jornada-dani", () => (mode === "memoria" ? Object.keys(latest.current.ans).length > 0 : false)),
    [mode],
  );

  const top = useCallback(() => view.current?.scrollTo({ top: 0 }), []);

  const persist = useCallback(
    (answers: DaniAnswers, cursor: number) => {
      if (mode !== "persistido") return;
      setSave("salvando");
      saveQueue.current = saveQueue.current.then(() =>
        whileBusy("jornada-respostas", async () => {
          const r = await saveQuizProgress(answers, cursor, daniEpoch());
          setSave(r.ok ? "ok" : "erro");
          if (!r.ok) showToast(r.message);
        }),
      );
    },
    [mode, showToast],
  );

  const startGen = useCallback(() => {
    setScreen("gen");
    setGen((g) => ({ status: "pendente", attempt: g.attempt + 1 }));
  }, []);

  // Geração real no servidor (valida tudo e monta a entrada do motor). Só simula demora/erro no dev.
  useEffect(() => {
    if (screen !== "gen" || gen.status !== "pendente") return;
    let alive = true;
    const sim = mode === "memoria" && gen.attempt === 1 ? simulate : null;
    void whileBusy("jornada-geracao", () => generatePlan(latest.current.ans, sim ?? undefined, daniEpoch())).then((r) => {
      if (!alive) return;
      if (r.ok) {
        setState((s) => (mode === "memoria" ? { ...s, generation: r.state.generation, planInput: r.state.planInput, answers: r.state.answers } : r.state));
        setGen((g) => ({ ...g, status: "pronto" }));
      } else {
        setGen((g) => ({ ...g, status: "erro" }));
      }
    });
    return () => {
      alive = false;
    };
  }, [screen, gen.status, gen.attempt, mode, simulate]);

  const nextQ = useCallback(() => {
    const { ans: a, qi: i } = latest.current;
    const list = visible(a);
    const q = list[i];
    if (!q || !valid(q, a)) return;
    const tip = tipFor(q, a);
    if (tip) showToast(tip);
    if (i >= list.length - 1) {
      persist(a, q.id);
      startGen();
      return;
    }
    setQi(i + 1);
    latest.current = { ...latest.current, qi: i + 1 };
    setNonce((n) => n + 1);
    setLastPick(null);
    persist(a, list[i + 1].id);
    top();
  }, [persist, showToast, startGen, top]);

  const onPick = useCallback(
    (value: string, keyboard: boolean) => {
      const { ans: a, qi: i } = latest.current;
      const q = visible(a)[i];
      if (!q) return;
      if (q.type === "many") {
        const r = toggleMany(q, a[q.id], value);
        if (r.toast) {
          showToast(r.toast);
          return;
        }
        const next = { ...a, [q.id]: r.value };
        setAns(next);
        latest.current = { ...latest.current, ans: next };
        setLastPick(keyboard ? value : null);
        setNonce((n) => n + 1);
        return;
      }
      if (locked.current) return;
      const next = { ...a, [q.id]: value };
      setAns(next);
      latest.current = { ...latest.current, ans: next };
      setLastPick(keyboard ? value : null);
      setNonce((n) => n + 1);
      if (q.more === value) {
        setFocusMore((n) => n + 1);
        return;
      }
      locked.current = true;
      window.setTimeout(() => {
        locked.current = false;
        const cur = latest.current;
        if (cur.screen === "quiz" && visible(cur.ans)[cur.qi]?.id === q.id) nextQ();
      }, AUTO_ADVANCE_MS);
    },
    [nextQ, showToast],
  );

  const onInput = useCallback((key: string, value: string) => {
    setAns((a) => {
      const next = { ...a, [key]: value };
      latest.current = { ...latest.current, ans: next };
      return next;
    });
  }, []);

  const onBack = useCallback(() => {
    locked.current = false;
    setQi((i) => Math.max(0, i - 1));
    setNonce((n) => n + 1);
    setLastPick(null);
    top();
  }, [top]);

  /* ----------------------------- aviso de dados ----------------------------- */

  const onAccept = useCallback(() => {
    setAckBusy(true);
    void whileBusy("jornada-aviso", () => acceptDaniNotice(daniEpoch())).then((r) => {
      setAckBusy(false);
      if (!r.ok) {
        showToast(r.message);
        return;
      }
      setState((s) => ({ ...s, privacy: r.state.privacy, revision: mode === "persistido" ? r.state.revision : s.revision }));
      // Plano já montado e boas-vindas concluídas: o mapa é a próxima tela (sem passar de novo pelas boas-vindas).
      if (mode === "persistido" && r.state.generation.status === "concluida" && welcomeDone(r.state, skip)) {
        router.replace("/jornada/plano");
        return;
      }
      setScreen(afterNotice(state));
      top();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, router, showToast, state, top]);

  /* ----------------------------- boas-vindas ----------------------------- */

  const onEnded = useCallback(
    (slot: VideoSlot) => {
      if (mode === "memoria") {
        setState((s) => ({ ...s, videos: { ...s.videos, [slot]: { ...s.videos[slot], watchedAt: new Date().toISOString() } } }));
        return;
      }
      void whileBusy("jornada-video-fim", () => markVideoEnded(slot, daniEpoch())).then((r) => {
        if (r.ok) setState(r.state);
        else showToast(r.message);
      });
    },
    [mode, showToast],
  );

  /** D196: atalhos do modo de teste. O servidor reconfere a autorização e grava o pulo (nunca “assistido”). */
  const onSkipVideo = useCallback(
    async (slot: VideoSlot) => {
      const r = await whileBusy("jornada-teste", () => skipWelcomeVideoForTest(slot, daniEpoch()));
      if (r.ok) setState(r.state);
      else showToast(r.message);
      return r.ok;
    },
    [showToast],
  );
  const onSkipPresentation = useCallback(async () => {
    const r = await whileBusy("jornada-teste", () => skipPresentationForTest(daniEpoch()));
    if (r.ok) setState(r.state);
    else showToast(r.message);
    return r.ok;
  }, [showToast]);

  const draftTimer = useRef<number | undefined>(undefined);
  const onDraft = useCallback(
    (text: string) => {
      setDraft(text);
      if (mode !== "persistido") return;
      window.clearTimeout(draftTimer.current);
      draftTimer.current = window.setTimeout(() => {
        void whileBusy("jornada-apresentacao", () => savePresentationDraft(text, daniEpoch())).then((r) => {
          if (!r.ok) showToast(r.message);
        });
      }, 1000);
    },
    [mode, showToast],
  );

  const savedLabel = mode === "memoria" ? DEV_LABEL : save === "ok" ? HELLO.saved : save === "salvando" ? "Salvando…" : REJECTION_MESSAGE.indisponivel;
  const list = visible(ans);
  const qIndex = Math.min(qi, list.length - 1);

  return (
    <div className="dani fixed inset-0 z-[60] flex justify-center bg-canvas" data-mvf-unsaved={mode === "memoria" && Object.keys(ans).length ? "" : undefined}>
      <div className="relative flex h-full w-full max-w-[400px] flex-col pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
        <main ref={view} className="view overflow-x-hidden overscroll-contain" aria-label="Montar o seu plano">
          {test ? (
            <p role="note" className="small" style={{ margin: "8px 16px 0", fontWeight: 600, color: "var(--accent-text)" }}>
              {TEST_MODE.banner}
            </p>
          ) : null}
          {screen === "aviso" ? (
            <AvisoScreen pending={DANI_PRIVACY_NOTICE.status !== "aprovado"} busy={ackBusy} savedLabel={mode === "memoria" ? DEV_LABEL : ""} onAccept={onAccept} />
          ) : screen === "quiz" ? (
            <QuizScreen
              list={list}
              qi={qIndex}
              ans={ans}
              nonce={nonce}
              lastPick={lastPick}
              savedLabel={savedLabel}
              focusMore={focusMore}
              onInput={onInput}
              onPick={onPick}
              onNext={nextQ}
              onBack={onBack}
            />
          ) : screen === "gen" ? (
            <GenScreen
              key={gen.attempt}
              status={gen.status}
              nome={nameOf(ans)}
              onRetry={startGen}
              onDone={() => {
                setW(firstWelcomeStep(state.videos, skip));
                setScreen("welcome");
                top();
              }}
            />
          ) : (
            <WelcomeScreen
              w={w}
              nome={nameOf(ans)}
              objetivo={typeof ans[6] === "string" ? ans[6] : ""}
              state={state}
              draft={draft}
              onDraft={onDraft}
              onEnded={onEnded}
              onVideoState={setState}
              onToast={showToast}
              test={test && mode === "persistido"}
              skip={skip && mode === "persistido"}
              onSkipVideo={onSkipVideo}
              onSkipPresentation={onSkipPresentation}
              onNext={() => {
                if (w < 3) {
                  setW(w + 1);
                  top();
                } else router.push("/jornada/plano");
              }}
              onBack={() => {
                setW(w - 1);
                top();
              }}
            />
          )}
        </main>
        <div className={toast.show ? "toast show" : "toast"} role="status">
          {toast.text}
        </div>
      </div>
    </div>
  );
}
