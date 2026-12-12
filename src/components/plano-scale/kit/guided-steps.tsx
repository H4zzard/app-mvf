"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, CircleCheck, CircleHelp, LifeBuoy, Target } from "lucide-react";
import type { ItemView, PlacedBlock, RelatedRef } from "@/lib/plano-scale/types";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { LessonRefCard } from "./lesson-ref";
import { usePlanUi } from "./plan-context";
import { PrintFigure } from "./print-figure";
import { StateTag, TaskActions } from "./task-actions";

/**
 * Tutorial ilustrado (B02, B09, B10, B11, B12…): UM passo por vez — o que fazer, onde tocar
 * (print real), como saber que deu certo, o que fazer se não conseguir. Estados e IDs são do motor.
 */
export function GuidedSteps({ block, focusTaskId, extra }: { block: PlacedBlock; focusTaskId?: string | null; extra?: React.ReactNode }) {
  const steps = block.items.filter((i) => i.taskId);
  const intro = block.items.filter((i) => !i.taskId && i.kind === "explicacao");
  const lessons = block.items.filter((i) => i.kind === "aula" && i.lesson);
  const firstOpen = Math.max(
    0,
    steps.findIndex((s) => s.state === "disponivel" || s.state === "adiada"),
  );
  const focusIdx = focusTaskId ? steps.findIndex((s) => s.taskId === focusTaskId) : -1;
  const [current, setCurrent] = useState(focusIdx >= 0 ? focusIdx : firstOpen);
  const step = steps[Math.min(current, steps.length - 1)];
  if (!step) return null;
  const i = steps.indexOf(step);
  // Depois de concluir/adiar, “Próximo passo” vai para o próximo ainda aberto (não pula para bloqueado).
  const nextOpen = steps.findIndex((s, k) => k > i && (s.state === "disponivel" || s.state === "adiada"));

  return (
    <div className="space-y-4">
      {intro.map((it) => (
        <p key={it.key} className="text-sm leading-relaxed text-muted">
          {it.text}
        </p>
      ))}

      <section aria-labelledby={`passo-${step.taskId}`} className="space-y-3 rounded-2xl border border-line bg-card p-4" id={`tarefa-${step.taskId}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-semibold text-subtle">
            {step.group ? `${step.group} · ` : ""}
            {`Passo ${i + 1} de ${steps.length}`}
          </p>
          {step.state !== "disponivel" ? <StateTag state={step.state!} /> : null}
        </div>
        <h3 id={`passo-${step.taskId}`} className="text-base font-semibold text-fg">
          {step.title ?? step.text}
        </h3>
        {step.title ? <p className="text-[0.95rem] leading-relaxed text-fg">{step.text}</p> : null}
        {step.printPending ? <PrintFigure itemId={step.taskId!} /> : null}
        {step.expected ? (
          <p className="flex items-start gap-2 text-sm text-fg">
            <Target aria-hidden className="mt-0.5 size-4 shrink-0 text-accent" />
            <span>
              <span className="font-semibold">Como saber que deu certo: </span>
              {step.expected}
            </span>
          </p>
        ) : null}
        <RelatedLinks related={step.related} returnTo={block.blockId} />
        {step.support ? <SupportLink /> : null}
        <TaskActions item={step} onResolved={() => (nextOpen > i ? setCurrent(nextOpen) : undefined)} />
      </section>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button size="sm" variant="ghost" disabled={i === 0} onClick={() => setCurrent(i - 1)}>
          <ArrowLeft aria-hidden className="size-4" />
          Passo anterior
        </Button>
        <Button size="sm" variant="secondary" disabled={i === steps.length - 1} onClick={() => setCurrent(nextOpen > i ? nextOpen : i + 1)}>
          Próximo passo
          <ArrowRight aria-hidden className="size-4" />
        </Button>
      </div>

      <StepList steps={steps} current={i} onPick={setCurrent} />

      {extra}

      {lessons.map((l) => (
        <LessonRefCard key={l.key} lesson={l.lesson!} returnAnchor={`bloco-${block.blockId}`} />
      ))}
      <HelpLine hasLesson={lessons.length > 0} />
    </div>
  );
}

function StepList({ steps, current, onPick }: { steps: ItemView[]; current: number; onPick: (i: number) => void }) {
  return (
    <ol className="space-y-1" aria-label="Todos os passos">
      {steps.map((s, k) => (
        <li key={s.taskId}>
          <button
            type="button"
            onClick={() => onPick(k)}
            aria-current={k === current ? "step" : undefined}
            className={cn("flex min-h-10 w-full items-center gap-2.5 rounded-lg px-2 text-left text-sm hover:bg-blush", k === current ? "bg-blush font-semibold text-fg" : "text-fg")}
          >
            <span aria-hidden className={cn("grid size-6 shrink-0 place-items-center rounded-full border text-xs", s.state === "concluida" ? "border-brand bg-brand text-paper" : "border-line-strong text-muted")}>
              {s.state === "concluida" ? <CircleCheck className="size-4" /> : k + 1}
            </span>
            <span className="min-w-0 flex-1 truncate">{s.title ?? s.text}</span>
            <span className="sr-only">{`: ${s.state === "concluida" ? "feito" : s.state === "adiada" ? "para depois" : s.state === "bloqueada" ? "bloqueado" : s.state === "aguardando_resultado" ? "aguardando" : "a fazer"}`}</span>
          </button>
        </li>
      ))}
    </ol>
  );
}

/** Botão de atalho com título longo: quebra a linha em vez de cortar (320 px). */
const WRAP = "h-auto max-w-full py-2 text-left leading-tight whitespace-normal!";

/** Atalhos internos validados pelo motor (só blocos/etapas presentes no plano). */
export function RelatedLinks({ related, returnTo }: { related?: RelatedRef[]; returnTo?: PlacedBlock["blockId"] }) {
  const { openBlock, openStage } = usePlanUi();
  if (!related?.length) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {related.map((r) =>
        r.kind === "bloco" ? (
          <Button key={r.blockId} size="sm" variant="secondary" className={WRAP} onClick={() => openBlock(r.blockId, { returnTo })}>
            {`Ver ${r.blockId} · ${r.title}`}
          </Button>
        ) : (
          <Button key={`etapa-${r.stage}`} size="sm" variant="secondary" className={WRAP} onClick={() => openStage(r.stage)}>
            {`Ver Etapa ${r.stage} · ${r.title}`}
          </Button>
        ),
      )}
    </div>
  );
}

/** Acesso real à Central de Ajuda existente (a Nina aparece lá quando o chat está disponível). */
export function SupportLink() {
  return (
    <Link href="/suporte" className="flex min-h-11 items-center gap-2 rounded-xl border border-brand/60 px-3 text-sm font-semibold text-accent hover:bg-blush">
      <LifeBuoy aria-hidden className="size-4 shrink-0" />
      Abrir a Central de Ajuda do MVF
    </Link>
  );
}

function HelpLine({ hasLesson }: { hasLesson: boolean }) {
  return (
    <p className="flex items-start gap-2 text-xs text-muted">
      <CircleHelp aria-hidden className="mt-0.5 size-4 shrink-0" />
      <span>
        {`Não conseguiu? ${hasLesson ? "Veja a aula de apoio ou " : ""}`}
        <Link href="/suporte" className="font-semibold text-accent underline underline-offset-2">
          fale com o suporte
        </Link>
        . Nunca envie senha, código, CPF ou dados bancários para o app.
      </span>
    </p>
  );
}
