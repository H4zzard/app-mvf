"use client";

import { useLayoutEffect, useState } from "react";
import { Check, Clock, Lock, Undo2 } from "lucide-react";
import type { ItemView } from "@/lib/plano-scale/types";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { MilestoneConfirm } from "./milestone-confirm";
import { nowIso, usePlanUi } from "./plan-context";

export const STATE_LABEL = {
  disponivel: "Disponível",
  adiada: "Para depois",
  bloqueada: "Bloqueada",
  concluida: "Feito",
  aguardando_resultado: "Aguardando",
} as const;

export function StateTag({ state }: { state: NonNullable<ItemView["state"]> }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium", state === "concluida" ? "bg-brand text-paper" : "bg-blush text-fg")}>
      {state === "concluida" ? <Check aria-hidden className="size-3" /> : state === "bloqueada" ? <Lock aria-hidden className="size-3" /> : null}
      {STATE_LABEL[state]}
    </span>
  );
}

/**
 * Botões de uma tarefa do motor: “Já fiz” conclui SÓ ela; “Fazer depois” adia sem concluir e sem
 * XP; “Desfazer” reabre. Bloqueada/aguardando: mostra o motivo e não oferece conclusão.
 * Marco de 1.000 seguidores pede confirmação. Passo de análise (B09) = “Fui aprovada”.
 */
export function TaskActions({ item, className, onResolved }: { item: ItemView; className?: string; onResolved?: () => void }) {
  const { act } = usePlanUi();
  const [confirming, setConfirming] = useState(false);
  // Telas escondidas por <Activity> ficam no DOM: fecha o painel ao sair.
  useLayoutEffect(() => () => setConfirming(false), []);
  if (!item.taskId || !item.state) return null;
  const id = item.taskId;
  const state = item.state;
  const run = async (type: "concluir" | "adiar") => {
    await act({ type, taskId: id, at: nowIso() });
    onResolved?.();
  };

  if (state === "concluida") {
    return (
      <div className={cn("flex flex-wrap items-center gap-2", className)}>
        <StateTag state={state} />
        <Button size="sm" variant="ghost" onClick={() => void act({ type: "reabrir", taskId: id, at: nowIso() })}>
          <Undo2 aria-hidden className="size-4" />
          Desfazer
        </Button>
      </div>
    );
  }
  if (state === "bloqueada" || state === "aguardando_resultado") {
    return (
      <p className={cn("flex items-start gap-2 text-sm text-muted", className)}>
        <StateTag state={state} />
        <span className="min-w-0">{item.reason}</span>
      </p>
    );
  }
  const doneLabel = item.milestone === "mil_seguidores" ? "Cheguei a 1.000 seguidores" : item.approvalStep ? "Fui aprovada" : "Já fiz";
  return (
    <div className={cn("space-y-2", className)}>
      {state === "adiada" ? <StateTag state={state} /> : null}
      <div className="grid gap-2 min-[360px]:grid-cols-2">
        <Button onClick={() => (item.milestone ? setConfirming(true) : void run("concluir"))}>
          <Check aria-hidden className="size-4" />
          {doneLabel}
        </Button>
        {state === "disponivel" ? (
          <Button variant="secondary" onClick={() => void run("adiar")}>
            <Clock aria-hidden className="size-4" />
            {item.approvalStep ? "Ainda em análise" : "Fazer depois"}
          </Button>
        ) : null}
      </div>
      {confirming ? (
        <MilestoneConfirm
          onClose={() => setConfirming(false)}
          onConfirm={() => {
            setConfirming(false);
            void run("concluir");
          }}
        />
      ) : null}
    </div>
  );
}
