"use client";

import { CalendarRange, Pencil, TrendingUp } from "lucide-react";
import type { PlacedBlock } from "@/lib/plano-scale/types";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { RelatedLinks } from "./guided-steps";
import { usePlanUi } from "./plan-context";
import { Panel } from "./workbench";

/* ----------------------------- B26 Roteiro de 30 dias ----------------------------- */

/**
 * As 4 semanas da meta escolhida na pergunta 21 (texto oficial da p. 16, vindo do motor).
 * Orientação: todas as semanas ficam visíveis desde o início; nenhuma se “conclui” com o tempo.
 * O único estado mostrado é o REAL dos blocos ligados (concluídos pelo motor).
 */
export function ThirtyDayBlock({ block }: { block: PlacedBlock }) {
  const { editAnswers, input, preview } = usePlanUi();
  const item = block.items.find((i) => i.weeks);
  if (!item?.weeks) return null;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl bg-blush px-3 py-2.5">
        <p className="min-w-0 text-sm text-fg">
          <span className="block text-xs text-muted">Sua meta para os próximos 30 dias</span>
          <span className="font-semibold">{item.goal}</span>
        </p>
        <Button size="sm" variant="ghost" onClick={editAnswers}>
          <Pencil aria-hidden className="size-4" />
          Trocar meta
        </Button>
      </div>

      <ol aria-label="Roteiro em 4 semanas" className="relative space-y-0">
        {item.weeks.map((w, k) => (
          <li key={w.number} className="relative flex gap-3 pb-5 last:pb-0">
            {k < item.weeks!.length - 1 ? <span aria-hidden className="absolute top-8 bottom-0 left-[0.9375rem] w-px bg-line-strong" /> : null}
            <span aria-hidden className="relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full border border-brand bg-paper text-sm font-semibold text-brand">
              {w.number}
            </span>
            <div className="min-w-0 flex-1 space-y-2 pt-0.5">
              <h3 className="text-xs font-semibold tracking-wide text-subtle uppercase">{`Semana ${w.number}`}</h3>
              <p className="text-[0.95rem] leading-snug font-medium text-fg">{w.text}</p>
              {w.related.length ? (
                <>
                  <RelatedLinks related={w.related} returnTo={block.blockId} />
                  {w.relatedDone > 0 ? (
                    <p className="text-xs text-muted">{`${w.relatedDone} de ${w.related.length} ${w.related.length === 1 ? "bloco ligado concluído" : "blocos ligados concluídos"}`}</p>
                  ) : null}
                </>
              ) : null}
            </div>
          </li>
        ))}
      </ol>

      <p className="flex items-start gap-2 rounded-xl bg-surface px-3 py-2 text-xs text-muted">
        <CalendarRange aria-hidden className="mt-0.5 size-4 shrink-0" />
        É uma orientação para 30 dias, não uma promessa de vendas ou seguidores. Você vê todas as semanas desde já e segue no seu ritmo: nenhuma semana se conclui sozinha com o tempo.
      </p>
      {preview && input.meta30Dias === "chegar_2_mil_seguidores" ? <p className="text-[0.7rem] text-subtle">A orientação sobre lives ainda será validada pela equipe antes da produção.</p> : null}
    </div>
  );
}

/* ----------------------------------- B27 Seu nível ----------------------------------- */

/**
 * Nível METODOLÓGICO pela faixa da pergunta 9 (tabela da p. 16). Não é XP, matrícula, assinatura
 * nem permissão: “Escala” não libera o produto MVF SCALE. Só aparece no plano dela.
 */
export function LevelBlock({ block }: { block: PlacedBlock }) {
  const { editAnswers } = usePlanUi();
  const levels = block.items.find((i) => i.levels)?.levels;
  if (!levels) return null;
  const current = levels.find((l) => l.current);
  return (
    <div className="space-y-4">
      {current ? (
        <div className="mvf-on-wine rounded-2xl bg-wine-deep px-4 py-3.5 text-on-wine">
          <p className="text-xs text-on-wine-muted">Seu nível no método</p>
          <p className="font-serif text-xl font-semibold">{current.label}</p>
          <p className="mt-1 text-sm">
            <span className="text-on-wine-muted">Foco: </span>
            {current.focus}
          </p>
        </div>
      ) : null}

      <Panel title="Os 5 níveis do método" icon={<TrendingUp aria-hidden className="size-4 text-brand" />}>
        <ol className="space-y-1.5">
          {levels.map((l, k) => (
            <li
              key={l.id}
              aria-current={l.current ? "step" : undefined}
              className={cn("flex items-start gap-3 rounded-xl px-2.5 py-2", l.current ? "bg-blush ring-1 ring-brand" : "")}
            >
              <span
                aria-hidden
                className={cn("mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold", l.current ? "bg-brand text-paper" : "border border-line-strong text-subtle")}
              >
                {k + 1}
              </span>
              <span className="min-w-0 text-sm">
                <span className="block font-semibold text-fg">
                  {l.label}
                  {l.current ? <span className="sr-only"> (seu nível)</span> : null}
                </span>
                <span className="block text-xs text-muted">{`${l.commission} · ${l.focus}`}</span>
              </span>
            </li>
          ))}
        </ol>
      </Panel>

      <div className="space-y-2 text-xs text-muted">
        <p>Pela faixa de comissão mensal que você informou na triagem. O app não verifica a sua comissão.</p>
        <p>É o nível do método, só no seu plano: não é nível de XP, não muda o seu acesso e não aparece na Tribo nem no Ranking.</p>
      </div>
      <Button size="sm" variant="secondary" onClick={editAnswers}>
        <Pencil aria-hidden className="size-4" />
        Atualizar minha faixa de comissão
      </Button>
    </div>
  );
}
