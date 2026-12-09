"use client";

import Link from "next/link";
import { ArrowRight, CalendarRange, Clapperboard, Moon, Sparkles, Sun, TrendingUp } from "lucide-react";
import { useOptionalDemo } from "@/components/demo/demo-provider";
import { ToolShortcuts } from "@/components/dashboard/quick-access";
import { MemberAreaBanner } from "@/components/dashboard/member-area-banner";
import { AnnouncementsCard } from "@/components/dashboard/dashboard-view";
import { HelpFooter } from "@/components/layout/help-footer";
import { LegacyPlanLink } from "@/components/plano-scale/legacy-plan-link";
import { Card, CardHeader } from "@/components/ui/card";
import { ButtonLink } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { ProgressBar } from "@/components/ui/progress-bar";
import { planOf, useScaleSession } from "@/components/plano-scale/scale-session";
import { workspaceOf } from "@/lib/plano-scale/storage";
import { SCALE_PLAN_PATH, blockHref, scaleHomeSummary, type ScaleHomeSummary } from "@/lib/plano-scale/home";

/**
 * Início com o plano MVF SCALE (Etapa 05; SÓ no desenvolvimento, decidido no servidor e só
 * quando há um plano nesta aba). Mesma página /inicio, mesma hierarquia:
 * 1. próxima ação (do motor) · 2. resumo de execução · 3. aulas e ferramentas · 4. avisos · 5. ajuda.
 * Nada aqui calcula próxima ação ou porcentagem: tudo vem de `scaleHomeSummary(plan)`.
 */
export function ScaleDashboard() {
  const { record, backend } = useScaleSession();
  const modules = useOptionalDemo() !== null;
  if (!record) return null;
  const summary = scaleHomeSummary(planOf(record), record.input, workspaceOf(record));
  return (
    <div className="space-y-6 sm:space-y-8">
      <PageHeader title={`Olá, ${summary.name}`} description="Seu plano MVF SCALE: um passo de cada vez." />
      {backend === "memoria" ? <p className="-mt-3 text-xs text-subtle sm:-mt-5">Ambiente de desenvolvimento · plano em memória (some ao recarregar a página).</p> : null}

      <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-3">
        <ScaleNextAction summary={summary} />
        <ScaleSummaryCard summary={summary} />
        {modules ? <MemberAreaBanner /> : null}
      </div>

      <ToolShortcuts />
      <AnnouncementsCard />
      <LegacyPlanLink />
      <HelpFooter />
    </div>
  );
}

function ScaleNextAction({ summary }: { summary: ScaleHomeSummary }) {
  const n = summary.next;
  const p = summary.progress;
  return (
    <section className="mvf-on-wine rounded-2xl bg-wine-deep text-on-wine shadow-raised lg:col-span-2" aria-labelledby="next-step-title">
      <div className="p-5 sm:p-8">
        <p className="flex items-center gap-2 text-xs font-semibold tracking-[0.14em] text-accent uppercase">
          <Sparkles aria-hidden className="size-4" />
          Sua próxima ação
        </p>
        {n.kind === "tarefa" ? (
          <>
            <p className="mt-3 text-sm text-on-wine-muted">
              Etapa {n.stage} · {n.stageTitle} <span aria-hidden>·</span> {n.blockTitle}
            </p>
            <h2 id="next-step-title" className="mt-1.5 max-w-2xl font-serif text-[1.4rem] leading-tight font-semibold text-on-wine sm:text-[1.8rem]">
              {n.text}
            </h2>
          </>
        ) : (
          <h2 id="next-step-title" className="mt-3 max-w-2xl font-serif text-[1.3rem] leading-tight font-semibold text-on-wine sm:text-[1.6rem]">
            {n.kind === "retomar_adiadas"
              ? `Você deixou ${n.count} ${n.count === 1 ? "tarefa" : "tarefas"} para depois.`
              : n.kind === "aguardando"
                ? n.reason
                : "Todas as tarefas aplicáveis do seu plano estão concluídas."}
          </h2>
        )}
        {n.kind === "aguardando" ? <p className="mt-1.5 text-sm text-on-wine-muted">Você ainda pode ler os blocos e usar as ferramentas enquanto isso.</p> : null}

        <div className="mt-4 max-w-2xl">
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="font-medium text-on-wine">Progresso do plano</span>
            <span className="text-on-wine-muted">
              {p.done} de {p.total} tarefas · <strong className="font-semibold text-on-wine">{p.percent}%</strong>
            </span>
          </div>
          <ProgressBar value={p.percent} label="Progresso do plano MVF SCALE" size="sm" tone="inverse" className="mt-2" />
          {p.postponed || p.locked ? <p className="mt-1.5 text-xs text-on-wine-muted">{`${p.postponed} para depois · ${p.locked} bloqueadas`}</p> : null}
        </div>

        <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:items-center">
          {n.kind === "tarefa" || n.kind === "retomar_adiadas" ? (
            <ButtonLink href={n.href} variant="inverse" size="lg" className="px-5 sm:px-6">
              {n.kind === "tarefa" ? "Continuar minha jornada" : "Retomar a primeira"}
              <ArrowRight aria-hidden className="size-4" />
            </ButtonLink>
          ) : null}
          <ButtonLink href={SCALE_PLAN_PATH} variant={n.kind === "tarefa" || n.kind === "retomar_adiadas" ? "onWine" : "inverse"} size="lg" className="px-4">
            Ver mapa
          </ButtonLink>
        </div>
      </div>
    </section>
  );
}

const ROUTINE_ICON = { manha: Sun, producao: Clapperboard, noite: Moon } as const;

function ScaleSummaryCard({ summary }: { summary: ScaleHomeSummary }) {
  return (
    <Card className="space-y-4 p-4 sm:p-6" aria-labelledby="scale-resumo-title">
      <CardHeader titleId="scale-resumo-title" title="Seu plano em resumo" description="Do que você respondeu na triagem." />

      <dl className="space-y-3 text-sm">
        <SummaryRow icon={<TrendingUp aria-hidden className="size-4" />} term="Seu nível no método" href={blockHref("B27")} linkLabel="Ver os níveis">
          <span className="font-semibold text-fg">{summary.level.label}</span>
          <span className="block text-xs text-muted">{`Foco: ${summary.level.focus}. Não é nível de XP.`}</span>
        </SummaryRow>
        <SummaryRow
          icon={<Clapperboard aria-hidden className="size-4" />}
          term="Sua meta de vídeos"
          href={blockHref("B23")}
          linkLabel={summary.goal ? "Mudar na calculadora" : "Escolher na calculadora"}
        >
          {summary.goal ? (
            <span className="font-semibold text-fg">{`${summary.goal.perDay} por dia · ${summary.goal.weekly} por semana`}</span>
          ) : (
            <span className="text-muted">Você ainda não escolheu.</span>
          )}
        </SummaryRow>
        <SummaryRow icon={<CalendarRange aria-hidden className="size-4" />} term="Roteiro de 30 dias" href={blockHref("B26")} linkLabel="Ver as 4 semanas">
          <span className="font-semibold text-fg">{summary.thirtyDayGoal}</span>
        </SummaryRow>
      </dl>

      {summary.routine.length ? (
        <div className="space-y-2 border-t border-line pt-3">
          <p className="text-sm font-semibold text-fg">Sua rotina</p>
          <ul className="space-y-1.5">
            {summary.routine.map((r) => {
              const Icon = ROUTINE_ICON[r.id];
              return (
                <li key={r.id} className="flex items-start gap-2.5 rounded-lg bg-canvas/70 px-2.5 py-2 text-sm">
                  <Icon aria-hidden className="mt-0.5 size-4 shrink-0 text-brand" />
                  <span className="min-w-0">
                    <span className="block text-xs font-semibold text-subtle">{r.label}</span>
                    <span className="text-fg">{r.text}</span>
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="text-xs text-subtle">É a sua rotina sugerida: o app não marca o dia como feito.</p>
        </div>
      ) : null}
    </Card>
  );
}

function SummaryRow({ icon, term, href, linkLabel, children }: { icon: React.ReactNode; term: string; href: string; linkLabel: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-2.5">
      <span className="mt-0.5 text-brand">{icon}</span>
      <div className="min-w-0 flex-1">
        <dt className="text-xs text-muted">{term}</dt>
        <dd>{children}</dd>
        <dd>
          <Link href={href} className="inline-flex min-h-10 items-center gap-1 text-xs font-semibold text-brand hover:underline">
            {linkLabel}
            <ArrowRight aria-hidden className="size-3.5" />
          </Link>
        </dd>
      </div>
    </div>
  );
}
