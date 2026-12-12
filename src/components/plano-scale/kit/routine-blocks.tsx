"use client";

import { CalendarDays, Layers, MessageCircle, Moon, Sun, Table2 } from "lucide-react";
import type { PlacedBlock } from "@/lib/plano-scale/types";
import { PER_DAY_OPTIONS, describeCombination, multiply, type Combination, type MultiplicationResult } from "@/lib/plano-scale/multiplication";
import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";
import { cn } from "@/lib/cn";
import { ContentShortcuts, useStudioHandoff } from "./content-blocks";
import { GuidedSteps, RelatedLinks } from "./guided-steps";
import { LessonRefCard } from "./lesson-ref";
import { nowIso, usePlanUi } from "./plan-context";
import { EmptyNote, Panel, TaskCard } from "./workbench";

const itemOf = (b: PlacedBlock, key: string) => b.items.find((i) => i.key === key);

/** Rótulos das respostas 18 e 19 (fonte canônica: a triagem). */
const HOURS_TEXT: Record<string, string> = { de_1_a_2h: "1 a 2 horas", "3h": "3 horas", de_4_a_6h: "4 a 6 horas", mais_de_6h: "mais de 6 horas" };
const DAY_TEXT: Record<string, string> = { segunda: "segunda-feira", terca: "terça-feira", quarta: "quarta-feira", quinta: "quinta-feira", sexta: "sexta-feira", sabado: "sábado", domingo: "domingo" };

/* ------------------------------------ B23 30-30-30 ------------------------------------ */

export function RoutineBlock({ block }: { block: PlacedBlock }) {
  const { input, editAnswers, aiProfile } = usePlanUi();
  const studio = useStudioHandoff("Seu plano · Método 30-30-30 (B23)");
  const morning = block.items.filter((i) => i.taskId?.includes("-manha-"));
  const weekly = block.items.filter((i) => i.taskId?.includes("-semana-"));
  const night = itemOf(block, "noite");
  const lesson = itemOf(block, "aula")?.lesson;
  return (
    <div className="space-y-4">
      <Panel title="De manhã · 30 minutos de aquecimento" icon={<Sun aria-hidden className="size-4 text-accent" />}>
        {morning.map((t, k) => (
          <TaskCard key={t.taskId} item={t} label={`${k + 1} de ${morning.length}`} returnTo={block.blockId} />
        ))}
        <p className="text-xs text-muted">Você faz isso no TikTok. O app não curte, não comenta e não assiste por você.</p>
      </Panel>

      <Panel title={`Uma vez por semana · toda ${DAY_TEXT[input.diaProducao]}`} icon={<CalendarDays aria-hidden className="size-4 text-accent" />}>
        <dl className="grid gap-2 rounded-xl bg-surface px-3 py-2.5 text-sm min-[400px]:grid-cols-2">
          <div>
            <dt className="text-xs text-muted">Dia de produção (pergunta 19)</dt>
            <dd className="font-semibold text-fg">{DAY_TEXT[input.diaProducao]}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted">Tempo por semana (pergunta 18)</dt>
            <dd className="font-semibold text-fg">{HOURS_TEXT[input.horasSemana]}</dd>
          </div>
        </dl>
        <Button size="sm" variant="ghost" className="-ml-2 self-start" onClick={editAnswers}>
          Mudar dia ou horas nas minhas respostas
        </Button>
        {weekly.map((t, k) => (
          <TaskCard key={t.taskId} item={t} label={`${k + 1} de ${weekly.length}`} returnTo={block.blockId} />
        ))}
        <p className="text-xs text-muted">Modele o gancho do seu jeito. Não copie nem baixe vídeos de outras pessoas.</p>
        <ContentShortcuts block={block} studio={studio} />
      </Panel>

      {night ? (
        <Panel title="À noite · 30 minutos" icon={<Moon aria-hidden className="size-4 text-accent" />}>
          <p className="text-[0.95rem] text-fg">{night.text}</p>
          <RelatedLinks related={night.related} returnTo={block.blockId} />
        </Panel>
      ) : null}

      <MultiplicationTool block={block} aiProfile={aiProfile} />
      {lesson ? <LessonRefCard lesson={lesson} returnAnchor={`bloco-${block.blockId}`} /> : null}
    </div>
  );
}

/* ------------------------------ Calculadora de multiplicação ------------------------------ */

export function MultiplicationTool({ block, aiProfile }: { block: PlacedBlock; aiProfile: boolean }) {
  const { workspace, updateWorkspace, input } = usePlanUi();
  const perDay = workspace.multiplication.perDay;
  const result = perDay ? multiply(perDay) : null;
  const method = itemOf(block, "multiplicacao");
  const math = itemOf(block, "multiplicacao-conta");
  const full = itemOf(block, "bloco-completo");
  const table = itemOf(block, "tabela");
  const verb = aiProfile ? "gerando" : "gravando";

  return (
    <section aria-labelledby="multiplicacao-titulo" id="multiplicacao" className="scroll-mt-4 space-y-4 rounded-2xl border border-brand/40 bg-card p-3.5 sm:p-5">
      <div className="space-y-1">
        <h3 id="multiplicacao-titulo" className="flex items-center gap-2 font-semibold text-fg">
          <Layers aria-hidden className="size-5 text-accent" />
          Multiplicação de vídeos
        </h3>
        {method ? <p className="text-sm text-muted">{method.text}</p> : null}
      </div>

      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold text-fg">Quantos vídeos você quer postar por dia?</legend>
        <div role="radiogroup" aria-label="Vídeos por dia" className="grid grid-cols-4 gap-2">
          {PER_DAY_OPTIONS.map((n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={perDay === n}
              onClick={() => void updateWorkspace({ type: "set-per-day", perDay: n, at: nowIso() })}
              className={cn(
                "flex min-h-12 flex-col items-center justify-center rounded-xl border text-base font-semibold transition-colors",
                perDay === n ? "border-brand bg-brand text-paper" : "border-line-strong bg-card text-fg hover:bg-blush",
              )}
            >
              {n}
              <span className="sr-only">{n === 1 ? " vídeo por dia" : " vídeos por dia"}</span>
            </button>
          ))}
        </div>
        <p className="text-xs text-muted">{`Você disse que pode produzir ${HOURS_TEXT[input.horasSemana]} por semana. A escolha é sua: o app não limita a meta pelas horas.`}</p>
      </fieldset>

      {result ? (
        <div className="space-y-4" aria-live="polite">
          <dl className="grid grid-cols-2 gap-2 min-[560px]:grid-cols-4">
            <Stat label="Por dia" value={result.perDay} />
            <Stat label="Meta da semana" value={result.weeklyGoal} />
            <Stat label="Vídeos prontos" value={result.totalProduced} strong />
            <Stat label="Reserva" value={result.reserve} />
          </dl>
          <p className="rounded-xl bg-surface px-3 py-2.5 text-sm text-fg">
            <span className="font-semibold">Como montar: </span>
            {result.formula}
          </p>

          <ProductionBar result={result} />

          {result.blocks > 0 ? (
            <div className="space-y-2">
              <p className="text-sm font-semibold text-fg">{`${result.blocks} blocos completos de ${result.unit.total} vídeos`}</p>
              <BlocksRow count={result.blocks} />
              <p className="text-xs text-muted">Cada bloco pode ser um produto diferente ou o mesmo produto com ganchos novos. Começando agora, um produto só já serve.</p>
              <p className="text-sm font-medium text-fg">Um bloco completo:</p>
            </div>
          ) : null}
          <CombinationDiagram unit={result.unit} verb={verb} />
          {result.blocks > 0 ? (
            <p className="text-xs text-muted">{`Na semana: ${result.totals.hooks} ganchos e ${result.totals.developments} desenvolvimentos (${result.totals.segments} trechos), ${result.totals.free} livres e ${result.totals.broll} B-roll.`}</p>
          ) : null}
        </div>
      ) : (
        <EmptyNote>Escolha uma meta para ver a conta, o desenho das combinações e a reserva.</EmptyNote>
      )}

      <div className="space-y-2">
        <p className="text-sm font-semibold text-fg">{aiProfile ? "Como fazer no perfil 100% IA" : "Como gravar"}</p>
        {aiProfile ? (
          <p className="text-sm text-fg">No lugar de gravar, gere e organize os vídeos no dia de produção.</p>
        ) : method?.options ? (
          <ol className="list-decimal space-y-1 pl-5 text-sm text-fg">
            {method.options.map((o) => (
              <li key={o}>{o}</li>
            ))}
          </ol>
        ) : null}
        {math ? <p className="text-sm text-muted">{math.text}</p> : null}
        {full ? <p className="text-sm text-muted">{full.text}</p> : null}
      </div>

      {table?.table ? (
        <details className="group rounded-xl border border-line">
          <summary className="flex min-h-11 cursor-pointer items-center gap-2 px-3 text-sm font-semibold text-accent">
            <Table2 aria-hidden className="size-4" />
            Ver a tabela completa do método
          </summary>
          <div className="max-w-full overflow-x-auto border-t border-line">
            <table className="w-full min-w-[24rem] text-left text-xs">
              <thead className="bg-surface text-fg">
                <tr>
                  {table.table.columns.map((c) => (
                    <th key={c} scope="col" className="px-2.5 py-2 font-semibold">
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line text-fg">
                {table.table.rows.map((r) => (
                  <tr key={r[0]} className={cn(String(perDay) === r[0] && "bg-blush font-semibold")}>
                    {r.map((cell, k) => (
                      <td key={k} className="px-2.5 py-2 align-top">
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      ) : null}
      <p className="text-xs text-muted">Escolher uma meta é planejamento: não marca tarefa, não conta vídeos gravados e não dá XP.</p>
    </section>
  );
}

function Stat({ label, value, strong }: { label: string; value: number; strong?: boolean }) {
  return (
    <div className={cn("rounded-xl border px-3 py-2", strong ? "border-brand bg-blush" : "border-line bg-card")}>
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="text-xl font-semibold text-fg tabular-nums">{value}</dd>
    </div>
  );
}

/** Hachura da reserva (padrão, não só cor), com o token da marca. */
const STRIPES: React.CSSProperties = { backgroundImage: "repeating-linear-gradient(135deg, var(--color-brand) 0 2px, transparent 2px 6px)", opacity: 0.55 };

/** Barra de PLANEJAMENTO: meta da semana + reserva = vídeos prontos. Não é progresso de gravação. */
function ProductionBar({ result }: { result: MultiplicationResult }) {
  const goalPct = (result.weeklyGoal / result.totalProduced) * 100;
  return (
    <figure className="space-y-1.5">
      <div aria-hidden className="flex h-5 w-full overflow-hidden rounded-full border border-line-strong bg-canvas">
        <div className="h-full bg-brand" style={{ width: `${goalPct}%` }} />
        {result.reserve > 0 ? <div className="h-full flex-1" style={STRIPES} /> : null}
      </div>
      <figcaption className="flex flex-wrap justify-between gap-x-3 gap-y-0.5 text-xs text-fg">
        <span className="flex items-center gap-1.5">
          <span aria-hidden className="inline-block size-3 rounded-sm bg-brand" />
          {`Meta da semana: ${result.weeklyGoal}`}
        </span>
        <span className="flex items-center gap-1.5">
          <span aria-hidden className="inline-block size-3 rounded-sm border border-line-strong" style={STRIPES} />
          {result.reserve > 0 ? `Reserva para imprevistos: ${result.reserve}` : "Sem reserva nesta meta"}
        </span>
        <span className="w-full text-muted">{`Total planejado: ${result.totalProduced} vídeos prontos. É um cálculo, não conta o que já foi gravado.`}</span>
      </figcaption>
    </figure>
  );
}

function BlocksRow({ count }: { count: number }) {
  return (
    <ol aria-label={`${count} blocos`} className="flex flex-wrap gap-1.5">
      {Array.from({ length: count }, (_, k) => (
        <li key={k} className="grid size-8 place-items-center rounded-lg border border-brand/60 bg-blush text-xs font-semibold text-fg">
          {k + 1}
        </li>
      ))}
    </ol>
  );
}

/**
 * Desenho das combinações: ganchos (G) à esquerda, desenvolvimentos (D) à direita, uma linha por
 * vídeo. No máximo 8 x 4 = 32 linhas (a maior combinação do PDF); metas grandes desenham UM bloco.
 * Letras + legenda em texto: não depende só da cor.
 */
function CombinationDiagram({ unit, verb }: { unit: Combination; verb: "gravando" | "gerando" }) {
  const rows = Math.max(unit.hooks, unit.developments);
  const gap = 34;
  const h = rows * gap + 16;
  const y = (i: number, n: number) => 8 + gap / 2 + i * gap + ((rows - n) * gap) / 2;
  const L = 46;
  const R = 254;
  return (
    <figure className="space-y-2">
      <div className="rounded-xl border border-line bg-card p-2">
        <svg viewBox={`0 0 300 ${h}`} className="mx-auto block h-auto w-full max-w-sm" aria-hidden focusable="false">
          {Array.from({ length: unit.hooks }, (_, i) =>
            Array.from({ length: unit.developments }, (_, j) => (
              <line key={`${i}-${j}`} x1={L + 14} y1={y(i, unit.hooks)} x2={R - 14} y2={y(j, unit.developments)} className="stroke-brand" strokeOpacity={0.35} strokeWidth={1.25} />
            )),
          )}
          {Array.from({ length: unit.hooks }, (_, i) => (
            <g key={`g${i}`}>
              <circle cx={L} cy={y(i, unit.hooks)} r={14} className="fill-brand" />
              <text x={L} y={y(i, unit.hooks)} dy="0.35em" textAnchor="middle" className="fill-paper text-[11px] font-semibold">{`G${i + 1}`}</text>
            </g>
          ))}
          {Array.from({ length: unit.developments }, (_, j) => (
            <g key={`d${j}`}>
              <rect x={R - 14} y={y(j, unit.developments) - 14} width={28} height={28} rx={6} className="fill-paper stroke-brand" strokeWidth={1.5} />
              <text x={R} y={y(j, unit.developments)} dy="0.35em" textAnchor="middle" className="fill-brand text-[11px] font-semibold">{`D${j + 1}`}</text>
            </g>
          ))}
        </svg>
        <div className="mt-1 flex flex-col gap-0.5 px-1 text-[0.7rem] text-muted min-[420px]:flex-row min-[420px]:justify-between">
          <span>G = gancho</span>
          <span>D = desenvolvimento (com a chamada)</span>
        </div>
      </div>
      <figcaption className="text-sm text-fg">{describeCombination(unit, verb)}</figcaption>
    </figure>
  );
}

/* ---------------------------- B24 Comentários que vendem ---------------------------- */

export function CommentsBlock({ block, focusTaskId }: { block: PlacedBlock; focusTaskId: string | null }) {
  const hooks = itemOf(block, "ganchos");
  return (
    <GuidedSteps
      key={focusTaskId ?? "inicio"}
      block={block}
      focusTaskId={focusTaskId}
      extra={
        hooks?.options ? (
          <Panel title={hooks.text} icon={<MessageCircle aria-hidden className="size-4 text-accent" />}>
            <ul className="space-y-2">
              {hooks.options.map((h) => {
                const clean = h.replace(/^"|"$/g, "");
                return (
                  <li key={h} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-card px-3 py-2">
                    <span className="min-w-0 flex-1 text-sm break-words text-fg">{`“${clean}”`}</span>
                    <CopyButton text={clean} label="Copiar" variant="secondary" className="min-h-10" />
                  </li>
                );
              })}
            </ul>
            <p className="text-xs text-muted">Use o gancho só quando ele for verdade para você. Copiar não marca nenhum passo.</p>
          </Panel>
        ) : null
      }
    />
  );
}
