"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Check, RotateCcw } from "lucide-react";
import type { TriagemSubmission } from "@/lib/triagem/contract";
import { stableHash } from "@/lib/plano-scale/engine";
import { GENERATION_ERROR, GENERATION_MIN_MS, GENERATION_STEPS, generationView, type GenerationOutcome } from "@/lib/plano-scale/generation";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { generationFinishedFor, runGeneration, type DevSimulation } from "./scale-session";

/**
 * Tela “Gerando seu plano de ação…” (PDF p. 18–19): tela cheia, sem menu e sem voltar.
 * 6 s de animação; uma etapa a cada 1,5 s; montagem e gravação REAIS ao mesmo tempo.
 * Se demorar, para em 95%; 100% e “Ver meu plano” só com o plano salvo. Erro: “Tentar de novo”,
 * sem perder respostas (geração idempotente). Ao reabrir com o plano já salvo, não anima de novo.
 */
export function GeneratingScreen({ submission, allowSimulation }: { submission: TriagemSubmission; allowSimulation: boolean }) {
  const router = useRouter();
  const [elapsed, setElapsed] = useState(0);
  const [outcome, setOutcome] = useState<GenerationOutcome>("pendente");
  const [attempt, setAttempt] = useState(0);
  const started = useRef(0);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    // A geração é assíncrona: o estado só muda quando ela responde (e nunca depois de desmontar).
    let cancelled = false;
    const id = stableHash(submission.planInput);
    void generationFinishedFor(id).then(async (alreadySaved) => {
      if (cancelled) return;
      // Já salvo para estas respostas (ex.: voltou depois de fechar): abre direto, sem animação.
      if (alreadySaved) {
        setElapsed(GENERATION_MIN_MS);
        setOutcome("ok");
        return;
      }
      started.current = performance.now();
      // Simulação só na primeira tentativa: “Tentar de novo” usa o caminho normal.
      const simulation: DevSimulation = allowSimulation && attempt === 0 ? readSimulation() : null;
      const result = await runGeneration(submission, simulation);
      if (!cancelled) setOutcome(result.ok ? "ok" : "erro");
    });
    return () => {
      cancelled = true;
    };
  }, [submission, allowSimulation, attempt]);

  const retry = () => {
    setElapsed(0);
    setOutcome("pendente");
    setAttempt((n) => n + 1);
  };

  useEffect(() => {
    if (outcome === "erro") return;
    const v = generationView(elapsed, outcome);
    if (v.phase === "pronto") return;
    const t = window.setTimeout(() => setElapsed(performance.now() - started.current), 100);
    return () => window.clearTimeout(t);
  }, [outcome, elapsed]);

  const view = generationView(elapsed, outcome);

  useEffect(() => {
    if (view.phase !== "gerando") headingRef.current?.focus({ preventScroll: true });
  }, [view.phase]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-canvas px-6 py-10">
      <div className="w-full max-w-sm text-center">
        {view.phase === "erro" ? (
          <div className="space-y-5">
            <AlertCircle aria-hidden className="mx-auto size-12 text-accent" strokeWidth={1.5} />
            <h1 ref={headingRef} tabIndex={-1} style={{ outline: "none" }} className="font-serif text-2xl font-semibold text-fg">
              {GENERATION_ERROR}
            </h1>
            <p className="text-sm text-muted">Suas respostas continuam salvas nesta tela.</p>
            <Button size="lg" className="w-full" onClick={retry}>
              <RotateCcw aria-hidden className="size-4" />
              Tentar de novo
            </Button>
          </div>
        ) : (
          <div className="space-y-7">
            <Ring percent={view.percent} spinning={view.phase === "gerando"} />
            <h1 ref={headingRef} tabIndex={-1} style={{ outline: "none" }} className="font-serif text-2xl font-semibold text-fg">
              {view.phase === "pronto" ? "Seu plano está pronto" : "Gerando seu plano de ação…"}
            </h1>
            <ol className="space-y-2.5 text-left">
              {GENERATION_STEPS.map((label, i) => {
                const ok = i < view.stepsDone;
                return (
                  <li key={label} className={cn("flex items-center gap-3 text-[0.95rem] transition-colors", ok ? "text-fg" : "text-subtle")}>
                    <span
                      aria-hidden
                      className={cn("grid size-6 shrink-0 place-items-center rounded-full border-2 transition-colors", ok ? "border-brand bg-brand text-paper" : "border-line-strong")}
                    >
                      {ok ? <Check className="size-3.5" strokeWidth={3} /> : null}
                    </span>
                    <span>
                      {label}
                      <span className="sr-only">{ok ? ": feito" : ": em andamento"}</span>
                    </span>
                  </li>
                );
              })}
            </ol>
            <p aria-live="polite" className="sr-only">
              {view.phase === "pronto" ? "Seu plano está pronto." : `${view.percent}%. ${GENERATION_STEPS[Math.min(view.stepsDone, 3)]}.`}
            </p>
            {view.phase === "pronto" ? (
              <Button size="lg" className="w-full" onClick={() => router.push("/meu-plano/scale")}>
                Ver meu plano
              </Button>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}

/** Círculo com porcentagem; o giro respeita `prefers-reduced-motion`. */
function Ring({ percent, spinning }: { percent: number; spinning: boolean }) {
  const r = 52;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative mx-auto size-36">
      <svg viewBox="0 0 120 120" className="size-full -rotate-90" aria-hidden>
        <circle cx="60" cy="60" r={r} fill="none" strokeWidth="8" className="stroke-blush-strong" />
        <circle
          cx="60"
          cy="60"
          r={r}
          fill="none"
          strokeWidth="8"
          strokeLinecap="round"
          className="stroke-brand transition-[stroke-dashoffset] duration-200"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - percent / 100)}
        />
      </svg>
      {spinning ? (
        <span aria-hidden className="absolute inset-2 animate-spin rounded-full border-2 border-transparent border-t-brand/40 motion-reduce:animate-none" />
      ) : null}
      <span
        role="progressbar"
        aria-label="Montando o plano"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        className="absolute inset-0 grid place-items-center font-serif text-3xl font-semibold tabular-nums text-fg"
      >
        {percent}%
      </span>
    </div>
  );
}

/** `?simular=lento|erro` — só considerado quando o servidor libera simulação (desenvolvimento). */
function readSimulation(): DevSimulation {
  const v = new URLSearchParams(window.location.search).get("simular");
  return v === "lento" || v === "erro" ? v : null;
}
