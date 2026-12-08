"use client";

import { useEffect, useReducer, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, CheckCircle2, Pencil } from "lucide-react";
import { PLAN_INTRO, PRIVACY_NOTICE, ACCOUNT_SETUP_INTRO, firstAccessVideo } from "@/config/primeiro-acesso";
import {
  blockReason,
  buildFlow,
  initialFirstAccessState,
  questionIdOf,
  reduceFirstAccess,
  stepPosition,
  videoIdOf,
  type FirstAccessState,
} from "@/lib/triagem/flow";
import { BLOCKS, QUESTIONS, blockOf, getField, getQuestion, isAiProfile, type BlockId, type QuestionId } from "@/lib/triagem/questions";
import { answerLabel, applicability, questionScreens, screenErrors, validateField } from "@/lib/triagem/rules";
import { consolidate } from "@/lib/triagem/contract";
import { SETUP_STEPS, stepStatus } from "@/lib/triagem/account-setup";
import { Button, ButtonLink } from "@/components/ui/button";
import { ProgressBar } from "@/components/ui/progress-bar";
import { VideoStep } from "./video-step";
import { TriagemField } from "./triagem-field";
import { AccountSetupStep } from "./account-setup-step";

/**
 * Primeiro acesso + triagem oficial MVF SCALE (Etapa 01).
 * Uma tela por vez, uma ação principal, barra de ação fixa acima do teclado.
 * Estado em MEMÓRIA (some ao recarregar); nada é gravado nesta etapa.
 */
export function FirstAccessFlow({ allowVideoSimulation, suggestedName }: { allowVideoSimulation: boolean; suggestedName: string | null }) {
  const [state, dispatch] = useReducer(reduceFirstAccess, { nome: suggestedName }, initialFirstAccessState);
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

  if (state.cursor === "concluida") {
    return <Done state={state} onReopen={() => dispatch({ type: "reopen" })} headingRef={headingRef} />;
  }

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-6rem)] w-full max-w-xl flex-col">
      <Header state={state} canGoBack={canGoBack} onBack={() => dispatch({ type: "back" })} />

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
          <Screen state={state} dispatch={dispatch} showErrors={showErrors} allowVideoSimulation={allowVideoSimulation} headingRef={headingRef} />
        </div>

        <div className="sticky bottom-0 -mx-4 border-t border-line bg-canvas px-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-3 sm:-mx-6 sm:px-6">
          {(showErrors || videoIdOf(state.cursor) !== null) && reason ? (
            <p role="alert" className="mb-2 text-sm font-medium text-brand">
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
          <button type="button" onClick={onBack} className="-ml-2 grid size-11 place-items-center rounded-full text-brand hover:bg-blush" aria-label="Voltar">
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
  headingRef,
}: {
  state: FirstAccessState;
  dispatch: React.Dispatch<Parameters<typeof reduceFirstAccess>[1]>;
  showErrors: boolean;
  allowVideoSimulation: boolean;
  headingRef: React.RefObject<HTMLHeadingElement | null>;
}) {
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
        <VideoStep video={cfg} status={state.videos[video]} allowSimulation={allowVideoSimulation} onStatus={(s) => dispatch({ type: "video", video, status: s })} />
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
          {PRIVACY_NOTICE.paragraphs.map((p) => (
            <p key={p} className="text-sm leading-relaxed text-muted">
              {p}
            </p>
          ))}
          <p className="text-sm">
            <Link href={PRIVACY_NOTICE.policyHref} className="font-medium text-brand underline underline-offset-2">
              Política de privacidade
            </Link>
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
        <AccountSetupStep setup={state.setup} aiProfile={isAiProfile(state.answers)} onAction={(a) => dispatch({ type: "setup", action: a })} />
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

/**
 * Fim da Etapa 01: respostas validadas e entregues ao CONTRATO do motor. Nada de “plano gerado”:
 * o motor oficial e a tela “Gerando seu plano de ação…” são da Etapa 02.
 */
function Done({ state, onReopen, headingRef }: { state: FirstAccessState; onReopen: () => void; headingRef: React.RefObject<HTMLHeadingElement | null> }) {
  const sub = state.submission;
  return (
    <div className="mx-auto w-full max-w-xl space-y-5 pt-6">
      <CheckCircle2 aria-hidden className="size-10 text-brand" strokeWidth={1.5} />
      <h1 ref={headingRef} tabIndex={-1} style={{ outline: "none" }} className="font-serif text-2xl font-semibold text-fg outline-none">
        Triagem concluída
      </h1>
      <div className="space-y-2 rounded-2xl border border-dashed border-line-strong p-4 text-sm text-muted">
        <p className="font-semibold text-fg">Estado intermediário do desenvolvimento</p>
        <p>As respostas foram validadas e entregues ao contrato do motor do plano. O plano novo ainda não é gerado: isso chega na próxima etapa.</p>
        {sub ? (
          <p className="tabular-nums">{`${Object.keys(sub.consolidation.informed).length} respostas informadas · ${sub.consolidation.notApplicable.length} não se aplicam`}</p>
        ) : null}
        <p>Nada foi gravado: ao recarregar a página, a triagem recomeça.</p>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        <Button variant="secondary" size="lg" onClick={onReopen}>
          Alterar respostas
        </Button>
        <ButtonLink href="/inicio" size="lg">
          Ir para o Início
        </ButtonLink>
      </div>
    </div>
  );
}

