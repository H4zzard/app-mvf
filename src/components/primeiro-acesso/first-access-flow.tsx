"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, CheckCircle2, Pencil } from "lucide-react";
import { PLAN_INTRO, PRIVACY_CONTACT, PRIVACY_NOTICE, ACCOUNT_SETUP_INTRO, firstAccessVideo, type FirstAccessVideoId, type ResolvedVideoSource } from "@/config/primeiro-acesso";
import {
  blockReason,
  buildFlow,
  initialFirstAccessState,
  questionIdOf,
  stepPosition,
  videoIdOf,
  type FirstAccessAction,
  type FirstAccessState,
} from "@/lib/triagem/flow";
import { BLOCKS, QUESTIONS, blockOf, getField, getQuestion, isAiProfile, type BlockId, type QuestionId } from "@/lib/triagem/questions";
import { answerLabel, applicability, questionScreens, screenErrors, validateField } from "@/lib/triagem/rules";
import { consolidate } from "@/lib/triagem/contract";
import { SETUP_STEPS, stepStatus } from "@/lib/triagem/account-setup";
import { Button } from "@/components/ui/button";
import { GeneratingScreen } from "@/components/plano-scale/generating-screen";
import { dispatchTriage, useScaleSession } from "@/components/plano-scale/scale-session";
import { SyncStatus } from "@/components/plano-scale/sync-status";
import PageLoading from "@/app/(app)/loading";
import { ProgressBar } from "@/components/ui/progress-bar";
import { VideoStep } from "./video-step";
import { TriagemField } from "./triagem-field";
import { AccountSetupStep, setupDoneInPlan } from "./account-setup-step";

/**
 * Primeiro acesso + triagem oficial MVF SCALE (Etapas 01 e 02).
 * Uma tela por vez, uma ação principal, barra de ação fixa acima do teclado. Ao concluir, a tela
 * “Gerando seu plano de ação…” monta e salva o plano (motor determinístico, sem IA).
 * Estado na sessão em MEMÓRIA (`scale-session`): some ao recarregar.
 */
export function FirstAccessFlow({
  allowVideoSimulation,
  suggestedName,
  persisted = false,
  videos,
}: {
  allowVideoSimulation: boolean;
  suggestedName: string | null;
  persisted?: boolean;
  videos: Record<FirstAccessVideoId, ResolvedVideoSource | null>;
}) {
  const session = useScaleSession();
  // Conta real: espera o estado gravado (nunca mostra um formulário vazio como se fosse o dela).
  if (persisted && session.backend !== "servidor") return <PageLoading />;
  return <Flow session={session} allowVideoSimulation={allowVideoSimulation} suggestedName={suggestedName} videos={videos} />;
}

function Flow({
  session,
  allowVideoSimulation,
  suggestedName,
  videos,
}: {
  session: ReturnType<typeof useScaleSession>;
  allowVideoSimulation: boolean;
  suggestedName: string | null;
  videos: Record<FirstAccessVideoId, ResolvedVideoSource | null>;
}) {
  const [fallback] = useState(() => initialFirstAccessState({ nome: suggestedName }));
  const state = session.triage ?? fallback;
  const dispatch = (action: FirstAccessAction) => dispatchTriage(action, state);
  // Erros só aparecem depois de tentar avançar, e só na tela em que isso aconteceu.
  const [errorsFor, setErrorsFor] = useState<string | null>(null);
  const showErrors = errorsFor === state.cursor;
  const headingRef = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);

  // A cada tela: topo da página e foco no título (leitores de tela anunciam a pergunta).
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    window.scrollTo({ top: 0 });
    headingRef.current?.focus({ preventScroll: true });
  }, [state.cursor]);

  const reason = blockReason(state);
  const flow = buildFlow(state.answers);
  const canGoBack = state.cursor !== "concluida" && flow.indexOf(state.cursor) > 0;

  const next = () => {
    if (reason) {
      setErrorsFor(state.cursor);
      return;
    }
    dispatch({ type: "next" });
  };

  if (state.cursor === "concluida" && state.submission) {
    return <GeneratingScreen submission={state.submission} allowSimulation={allowVideoSimulation} />;
  }

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-6rem)] w-full max-w-xl flex-col">
      <Header state={state} canGoBack={canGoBack} onBack={() => dispatch({ type: "back" })} />
      {session.backend === "servidor" ? <SyncStatus sync={session.sync} /> : null}

      <form
        className="flex flex-1 flex-col"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (state.cursor === "revisao") dispatch({ type: "submit", at: new Date().toISOString() });
          else next();
        }}
      >
        <div className="flex-1 pb-6">
          <Screen state={state} dispatch={dispatch} showErrors={showErrors} allowVideoSimulation={allowVideoSimulation} videos={videos} headingRef={headingRef} />
        </div>

        <div className="sticky bottom-0 -mx-4 border-t border-line bg-canvas px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 sm:-mx-6 sm:px-6">
          {(showErrors || videoIdOf(state.cursor) !== null) && reason ? (
            <p role="alert" className="mb-2 text-sm font-medium text-accent">
              {reason}
            </p>
          ) : null}
          {state.cursor === "revisao" ? (
            <ReviewAction state={state} />
          ) : (
            <Button type="submit" size="lg" className="w-full" disabled={videoIdOf(state.cursor) !== null && reason !== null}>
              Continuar
              <ArrowRight aria-hidden className="size-4" />
            </Button>
          )}
        </div>
      </form>
    </div>
  );
}

function Header({ state, canGoBack, onBack }: { state: FirstAccessState; canGoBack: boolean; onBack: () => void }) {
  const pos = stepPosition(state);
  const block = pos.block ? blockOf(pos.block) : null;
  const label =
    state.cursor === "estrutura_conta"
      ? "Estrutura da conta"
      : state.cursor === "revisao"
        ? "Revisão"
        : block
          ? `Bloco ${block.number} de ${BLOCKS.length} · ${block.title}`
          : "Primeiro acesso";
  const answered = questionScreens(state.answers).filter((s) => screenErrors(s, state.answers).length === 0).length;
  const value = pos.total ? (answered / pos.total) * 100 : 0;
  return (
    <div className="mb-5 space-y-2.5 pt-1">
      <div className="flex min-h-11 items-center gap-2">
        {canGoBack ? (
          <button type="button" onClick={onBack} className="-ml-2 grid size-11 place-items-center rounded-full text-accent hover:bg-blush" aria-label="Voltar">
            <ArrowLeft aria-hidden className="size-5" />
          </button>
        ) : null}
        <p className="min-w-0 truncate text-xs font-semibold uppercase tracking-wide text-subtle">{label}</p>
        {pos.index > 0 ? <p className="ml-auto shrink-0 text-xs tabular-nums text-muted">{`${pos.index} de ${pos.total}`}</p> : null}
      </div>
      {questionIdOf(state.cursor) || state.cursor === "estrutura_conta" || state.cursor === "revisao" ? (
        <ProgressBar size="sm" value={value} label={`Perguntas respondidas: ${answered} de ${pos.total}`} />
      ) : null}
    </div>
  );
}

function Screen({
  state,
  dispatch,
  showErrors,
  allowVideoSimulation,
  videos,
  headingRef,
}: {
  state: FirstAccessState;
  dispatch: (action: FirstAccessAction) => void;
  showErrors: boolean;
  allowVideoSimulation: boolean;
  videos: Record<FirstAccessVideoId, ResolvedVideoSource | null>;
  headingRef: React.RefObject<HTMLHeadingElement | null>;
}) {
  const { record } = useScaleSession();
  const heading = (text: string, sub?: string) => (
    <div className="mb-5 space-y-2">
      <h1 ref={headingRef} tabIndex={-1} style={{ outline: "none" }} className="font-serif text-2xl font-semibold leading-tight text-fg outline-none sm:text-[1.75rem]">
        {text}
      </h1>
      {sub ? <p className="text-[0.95rem] leading-relaxed text-muted">{sub}</p> : null}
    </div>
  );

  const video = videoIdOf(state.cursor);
  if (video) {
    const cfg = firstAccessVideo(video);
    return (
      <>
        {heading(cfg.title, cfg.subtitle)}
        <VideoStep video={cfg} source={videos[video]} status={state.videos[video]} allowSimulation={allowVideoSimulation} onStatus={(s) => dispatch({ type: "video", video, status: s })} />
      </>
    );
  }

  if (state.cursor === "intro_plano") {
    return (
      <>
        {heading(PLAN_INTRO.title, PLAN_INTRO.text)}
        <section aria-labelledby="aviso-dados" className="space-y-2 rounded-2xl border border-line bg-surface p-4">
          <h2 id="aviso-dados" className="font-semibold text-fg">
            {PRIVACY_NOTICE.title}
          </h2>
          <p className="text-sm leading-relaxed text-muted">{PRIVACY_NOTICE.intro}</p>
          {PRIVACY_NOTICE.sections.map((s) => (
            <div key={s.title} className="space-y-1 pt-1">
              <h3 className="text-sm font-semibold text-fg">{s.title}</h3>
              {s.paragraphs.map((p) => (
                <p key={p} className="text-sm leading-relaxed text-muted">
                  {p}
                </p>
              ))}
            </div>
          ))}
          <p className="flex flex-wrap gap-x-4 gap-y-1 pt-1 text-sm">
            <Link href={PRIVACY_NOTICE.policyHref} className="inline-flex min-h-11 items-center font-medium text-accent underline underline-offset-2">
              Política de privacidade
            </Link>
            <a href={PRIVACY_CONTACT.href} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center font-medium text-accent underline underline-offset-2">
              Falar sobre os meus dados ({PRIVACY_CONTACT.label})
            </a>
          </p>
          <label className="mt-1 flex min-h-11 cursor-pointer items-center gap-3 text-sm font-medium text-fg">
            <input
              type="checkbox"
              checked={state.consent !== null}
              onChange={(e) => dispatch({ type: "consent", accepted: e.target.checked, at: new Date().toISOString() })}
              className="size-5 shrink-0 accent-brand"
            />
            {PRIVACY_NOTICE.checkboxLabel}
          </label>
          {PRIVACY_NOTICE.status !== "aprovado" ? <p className="text-xs text-subtle">Texto provisório, em validação pela equipe MVF.</p> : null}
        </section>
      </>
    );
  }

  if (state.cursor === "estrutura_conta") {
    return (
      <>
        {heading(ACCOUNT_SETUP_INTRO.title)}
        <AccountSetupStep
          setup={state.setup}
          aiProfile={isAiProfile(state.answers)}
          fallbackName={typeof state.answers.nome === "string" ? state.answers.nome : ""}
          planDone={setupDoneInPlan(record)}
          onAction={(a) => dispatch({ type: "setup", action: a })}
        />
      </>
    );
  }

  if (state.cursor === "revisao") {
    return (
      <>
        {heading("Confira as suas respostas", "Toque em uma resposta para alterar.")}
        <Review state={state} onEdit={(q) => dispatch({ type: "edit", question: q })} />
      </>
    );
  }

  const qid = questionIdOf(state.cursor);
  if (!qid) return null;
  const q = getQuestion(qid);
  const screen = questionScreens(state.answers).find((s) => s.question.id === qid);
  const fields = [q.id, ...(screen?.followUps ?? [])];
  return (
    <div className="space-y-6">
      {fields.map((id, i) => {
        const f = getField(id);
        const labelId = `rotulo-${id}`;
        const error = showErrors ? validateField(id, state.answers) : null;
        return (
          <div key={id} className="space-y-3">
            {i === 0 ? (
              <div className="space-y-2">
                <h1 ref={headingRef} id={labelId} tabIndex={-1} style={{ outline: "none" }} className="font-serif text-2xl font-semibold leading-tight text-fg outline-none sm:text-[1.75rem]">
                  {f.text}
                </h1>
                {f.helper ? <p className="text-[0.95rem] text-muted">{f.helper}</p> : null}
              </div>
            ) : (
              <div className="space-y-1 border-t border-line pt-5">
                <h2 id={labelId} className="text-lg font-semibold text-fg">
                  {f.text}
                </h2>
                {f.helper ? <p className="text-sm text-muted">{f.helper}</p> : null}
              </div>
            )}
            <TriagemField field={f} answers={state.answers} labelledBy={labelId} error={error} onChange={(v) => dispatch({ type: "answer", field: id, value: v })} />
          </div>
        );
      })}
    </div>
  );
}

function Review({ state, onEdit }: { state: FirstAccessState; onEdit: (q: QuestionId) => void }) {
  const c = consolidate(state.answers);
  const pendingFields = new Set(c.pending.map((p) => p.field));
  return (
    <div className="space-y-6">
      {BLOCKS.map((b) => {
        const qs = questionScreens(state.answers).filter((s) => s.question.block === b.id);
        const skipped = getSkipped(state, b.id);
        return (
          <section key={b.id} aria-labelledby={`rev-${b.id}`} className="space-y-2">
            <h2 id={`rev-${b.id}`} className="text-xs font-semibold uppercase tracking-wide text-subtle">
              {`Bloco ${b.number} · ${b.title}`}
            </h2>
            <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-card">
              {qs.map((s) => {
                const ids = [s.question.id, ...s.followUps];
                const pending = ids.some((id) => pendingFields.has(id));
                return (
                  <li key={s.question.id}>
                    <button type="button" onClick={() => onEdit(s.question.id)} className="flex min-h-14 w-full items-start gap-3 px-4 py-3 text-left hover:bg-blush">
                      <span className="min-w-0 flex-1">
                        <span className="block text-xs text-muted">{`${s.question.ref}. ${s.question.text}`}</span>
                        <span className="mt-0.5 block break-words font-medium text-fg">
                          {pending ? "Responder" : ids.map((id) => answerLabel(id, state.answers)).join(" · ")}
                        </span>
                      </span>
                      <Pencil aria-hidden className="mt-1 size-4 shrink-0 text-subtle" />
                      <span className="sr-only">Alterar</span>
                    </button>
                  </li>
                );
              })}
            </ul>
            {skipped.length ? <p className="text-xs text-muted">{`Não se aplica: ${skipped.join("; ")}`}</p> : null}
          </section>
        );
      })}
      <section aria-labelledby="rev-conta" className="space-y-2">
        <h2 id="rev-conta" className="text-xs font-semibold uppercase tracking-wide text-subtle">
          Estrutura da conta
        </h2>
        <ul className="rounded-2xl border border-line bg-card px-4 py-2 text-sm">
          {SETUP_STEPS.map((s) => (
            <li key={s.id} className="flex justify-between gap-3 py-1.5">
              <span className="text-fg">{s.title}</span>
              <span className="text-muted">{setupLabel(stepStatus(state.setup, s.id))}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function getSkipped(state: FirstAccessState, block: BlockId): string[] {
  return QUESTIONS.filter((q) => q.block === block && !applicability(q.id, state.answers).applies).map((q) => `pergunta ${q.ref}`);
}

const setupLabel = (s: string) => (s === "concluido" ? "Feito" : s === "fazer_depois" ? "Fazer depois" : s === "ajustar" ? "Ajustar" : "Pendente");

function ReviewAction({ state }: { state: FirstAccessState }) {
  const pending = consolidate(state.answers).pending.length;
  return (
    <>
      {pending ? <p className="mb-2 text-sm text-muted">{`Faltam ${pending} ${pending === 1 ? "resposta" : "respostas"}. Toque em “Responder”.`}</p> : null}
      <Button type="submit" size="lg" className="w-full" disabled={pending > 0}>
        Concluir triagem
        <CheckCircle2 aria-hidden className="size-4" />
      </Button>
    </>
  );
}
