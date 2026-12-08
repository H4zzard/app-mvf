"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { BookOpen, Check, ChevronDown, Clock, ImageOff, Lock, RotateCcw, Sparkles, Undo2 } from "lucide-react";
import type { ItemView, PlacedBlock, ScalePlan, TaskState } from "@/lib/plano-scale/types";
import { Button, ButtonLink } from "@/components/ui/button";
import { ProgressBar } from "@/components/ui/progress-bar";
import { cn } from "@/lib/cn";
import { planOf, reopenTriage, updateProgress, useScaleSession } from "./scale-session";

/**
 * Visualização de DESENVOLVIMENTO do plano MVF SCALE (Etapa 02): mapa por etapas, próxima ação,
 * estados, progresso, “Já fiz” / “Fazer depois” e editar respostas. Componentes genéricos: os
 * especializados (seletor de bio, multiplicação, conferência certo × errado…) são das Etapas 03–05.
 */
export function ScalePlanView() {
  const { record } = useScaleSession();
  const router = useRouter();
  const plan = useMemo(() => (record ? planOf(record) : null), [record]);
  const [error, setError] = useState<string | null>(null);

  if (!plan) {
    return (
      <div className="mx-auto max-w-xl space-y-4 py-10 text-center">
        <h1 className="font-serif text-2xl font-semibold text-fg">Nenhum plano nesta sessão</h1>
        <p className="text-sm text-muted">O plano de teste vive só na memória desta aba. Responda a triagem para montar um.</p>
        <ButtonLink href="/primeiro-acesso">Responder a triagem</ButtonLink>
      </div>
    );
  }

  const act = async (action: Parameters<typeof updateProgress>[0]) => {
    setError(await updateProgress(action));
  };
  const editAnswers = () => {
    if (reopenTriage()) router.push("/primeiro-acesso");
  };

  const pct = plan.progress.total ? (plan.progress.done / plan.progress.total) * 100 : 0;

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 pb-6">
      <header className="space-y-1.5 pt-2">
        <h1 className="font-serif text-2xl font-semibold text-fg sm:text-3xl">Seu plano de ação</h1>
        <p className="text-xs text-subtle">Ambiente de desenvolvimento · plano MVF SCALE em memória (some ao recarregar a página).</p>
      </header>

      <NextActionCard plan={plan} onAct={act} />
      {error ? (
        <p role="alert" className="text-sm font-medium text-brand">
          {error}
        </p>
      ) : null}

      <section aria-label="Progresso" className="space-y-2 rounded-2xl border border-line bg-card p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
          <span className="font-semibold text-fg">{`${plan.progress.done} de ${plan.progress.total} ${plan.progress.total === 1 ? "tarefa" : "tarefas"}`}</span>
          <span className="text-muted">{`${plan.progress.postponed} adiadas · ${plan.progress.locked} bloqueadas`}</span>
        </div>
        <ProgressBar value={pct} label={`Tarefas concluídas: ${plan.progress.done} de ${plan.progress.total}`} size="sm" />
        <dl className="grid gap-2 pt-2 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs text-muted">TikTok Shop (regra do método)</dt>
            <dd className="font-medium text-fg">
              {plan.shop.unlocked
                ? `Liberado${plan.shop.via === "marco" ? " (você marcou 1.000 seguidores)" : plan.shop.via === "seguidores" ? " (seguidores informados)" : " (conta de afiliada informada)"}`
                : "Libera com 1.000 seguidores"}
            </dd>
            <dd className="text-xs text-muted">O app não verifica a sua conta no TikTok.</dd>
          </div>
          <div>
            <dt className="text-xs text-muted">Seu nível</dt>
            <dd className="font-medium text-fg">{`${plan.level.label} · ${plan.level.focus}`}</dd>
          </div>
        </dl>
      </section>

      <ol className="space-y-5">
        {plan.stages.map((s) => (
          <li key={s.number}>
            <section aria-labelledby={`etapa-${s.number}`} className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <h2 id={`etapa-${s.number}`} className="text-lg font-semibold text-fg">{`Etapa ${s.number}. ${s.title}`}</h2>
                {s.locked ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-blush px-2.5 py-0.5 text-xs font-medium text-fg">
                    <Lock aria-hidden className="size-3" />
                    {s.lockReason}
                  </span>
                ) : null}
              </div>
              {s.intro ? <p className="text-sm text-muted">{s.intro}</p> : null}
              <div className="space-y-2.5">
                {s.blocks.map((b) => (
                  <BlockCard key={`${b.blockId}-${b.placement}`} block={b} stage={s.number} nextTaskId={plan.nextAction.kind === "tarefa" ? plan.nextAction.taskId : null} onAct={act} />
                ))}
              </div>
            </section>
          </li>
        ))}
      </ol>

      {plan.history.length || plan.inactiveRecords.length ? (
        <section aria-labelledby="historico" className="space-y-1.5 rounded-2xl border border-dashed border-line-strong p-4 text-sm">
          <h2 id="historico" className="font-semibold text-fg">
            Histórico
          </h2>
          {plan.history.map((h) => (
            <p key={h.blockId} className="text-muted">{`${h.blockId} · ${h.title}: concluído`}</p>
          ))}
          {plan.inactiveRecords.length ? <p className="text-muted">{plan.inactiveRecords.length === 1 ? "1 registro de tarefa que não se aplica mais (guardado)." : `${plan.inactiveRecords.length} registros de tarefas que não se aplicam mais (guardados).`}</p> : null}
        </section>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={editAnswers}>
          Editar respostas
        </Button>
      </div>
    </div>
  );
}

function NextActionCard({ plan, onAct }: { plan: ScalePlan; onAct: (a: Parameters<typeof updateProgress>[0]) => void }) {
  const n = plan.nextAction;
  const now = () => new Date().toISOString();
  return (
    <section aria-labelledby="proxima-acao" className="mvf-on-wine space-y-3 rounded-2xl bg-wine-deep p-5 text-on-wine">
      <h2 id="proxima-acao" className="text-xs font-semibold uppercase tracking-wide text-on-wine-muted">
        Próxima ação
      </h2>
      {n.kind === "tarefa" ? (
        <>
          <p className="text-[0.7rem] text-on-wine-muted">{`Etapa ${n.stage} · ${n.blockId}`}</p>
          <p className="text-base font-semibold leading-snug">{plan.tasks[n.taskId].text}</p>
          <div className="grid grid-cols-1 gap-2 min-[380px]:grid-cols-2">
            <Button variant="inverse" onClick={() => onAct({ type: "concluir", taskId: n.taskId, at: now() })}>
              <Check aria-hidden className="size-4" />
              {plan.tasks[n.taskId].milestone === "mil_seguidores" ? "Cheguei a 1.000 seguidores" : "Já fiz"}
            </Button>
            <Button variant="onWine" onClick={() => onAct({ type: "adiar", taskId: n.taskId, at: now() })}>
              <Clock aria-hidden className="size-4" />
              Fazer depois
            </Button>
          </div>
        </>
      ) : n.kind === "retomar_adiadas" ? (
        <>
          <p className="text-base font-semibold">{`Você deixou ${n.taskIds.length} ${n.taskIds.length === 1 ? "tarefa" : "tarefas"} para depois.`}</p>
          <Button variant="inverse" onClick={() => onAct({ type: "reabrir", taskId: n.taskIds[0], at: now() })}>
            <RotateCcw aria-hidden className="size-4" />
            Retomar a primeira
          </Button>
        </>
      ) : n.kind === "aguardando" ? (
        <p className="text-base font-semibold">{n.reason}</p>
      ) : (
        <p className="text-base font-semibold">Todas as tarefas aplicáveis estão concluídas.</p>
      )}
    </section>
  );
}

const STATE_LABEL: Record<TaskState, string> = {
  disponivel: "Disponível",
  adiada: "Adiada",
  bloqueada: "Bloqueada",
  concluida: "Concluída",
  aguardando_resultado: "Aguardando resultado",
};

function BlockCard({
  block,
  stage,
  nextTaskId,
  onAct,
}: {
  block: PlacedBlock;
  stage: number;
  nextTaskId: string | null;
  onAct: (a: Parameters<typeof updateProgress>[0]) => void;
}) {
  const hasNext = block.items.some((i) => i.taskId === nextTaskId);
  const [open, setOpen] = useState(hasNext && !block.collapsed);
  const tasks = block.items.filter((i) => i.taskId);
  const done = tasks.filter((t) => t.state === "concluida").length;
  const panelId = `bloco-${block.blockId}-${stage}`;
  return (
    <article className={cn("overflow-hidden rounded-2xl border bg-card", block.highlighted ? "border-brand" : "border-line")}>
      <button type="button" aria-expanded={open} aria-controls={panelId} onClick={() => setOpen((o) => !o)} className="flex min-h-14 w-full items-start gap-3 px-4 py-3 text-left hover:bg-blush">
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-semibold text-subtle">{block.blockId}</span>
            {block.highlighted ? <Tag>Em destaque</Tag> : null}
            {block.placement === "antecipado" ? <Tag>Antes do primeiro vídeo de venda</Tag> : null}
            {block.placement === "tambem_aqui" ? <Tag>{`Também na Etapa ${block.homeStage}`}</Tag> : null}
            {block.collapsed ? <Tag>Recolhido</Tag> : null}
            {block.complete ? <Tag>Concluído</Tag> : null}
          </span>
          <span className="mt-0.5 block font-semibold text-fg">{block.title}</span>
          {tasks.length ? <span className="block text-xs text-muted">{`${done} de ${tasks.length} ${tasks.length === 1 ? "tarefa" : "tarefas"}`}</span> : <span className="block text-xs text-muted">Leitura</span>}
        </span>
        <ChevronDown aria-hidden className={cn("mt-1 size-5 shrink-0 text-subtle transition-transform", open && "rotate-180")} />
      </button>
      {open ? (
        <div id={panelId} className="space-y-3 border-t border-line px-4 py-4">
          {block.pendingInfo ? <Note>{block.pendingInfo}</Note> : null}
          {block.editorial === "aguarda_aprovacao_operacional" ? <Note>Conteúdo aguardando aprovação da equipe antes da publicação.</Note> : null}
          {block.locked ? <Note>{`Bloqueado: ${block.lockReason}. Você pode ler o conteúdo, mas só conclui depois de liberar.`}</Note> : null}
          {groupItems(block.items).map((g) => (
            <div key={g.key} className="space-y-2">
              {g.group ? <h3 className="text-sm font-semibold text-fg">{g.group}</h3> : null}
              {g.items.map((it) => (
                <Item key={it.key} item={it} onAct={onAct} />
              ))}
            </div>
          ))}
        </div>
      ) : null}
    </article>
  );
}

function groupItems(items: ItemView[]) {
  const out: { key: string; group?: string; items: ItemView[] }[] = [];
  for (const it of items) {
    const last = out.at(-1);
    if (last && last.group === it.group) last.items.push(it);
    else out.push({ key: `${it.group ?? ""}-${it.key}`, group: it.group, items: [it] });
  }
  return out;
}

function Item({ item, onAct }: { item: ItemView; onAct: (a: Parameters<typeof updateProgress>[0]) => void }) {
  const now = () => new Date().toISOString();
  if (item.taskId && item.state) {
    const id = item.taskId;
    return (
      <div className="rounded-xl border border-line p-3">
        <p className={cn("text-sm leading-relaxed", item.state === "concluida" ? "text-muted" : "text-fg")}>{item.text}</p>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium", item.state === "concluida" ? "bg-brand text-paper" : "bg-blush text-fg")}>{STATE_LABEL[item.state]}</span>
          {item.reason ? <span className="text-xs text-muted">{item.reason}</span> : null}
          {item.printPending ? <span className="text-xs text-subtle">Print pendente de cadastro</span> : null}
        </div>
        {item.state === "disponivel" || item.state === "adiada" ? (
          <div className="mt-2 flex flex-wrap gap-2">
            <Button size="sm" onClick={() => onAct({ type: "concluir", taskId: id, at: now() })}>
              <Check aria-hidden className="size-4" />
              {item.milestone === "mil_seguidores" ? "Cheguei a 1.000 seguidores" : "Já fiz"}
            </Button>
            {item.state === "disponivel" ? (
              <Button size="sm" variant="secondary" onClick={() => onAct({ type: "adiar", taskId: id, at: now() })}>
                <Clock aria-hidden className="size-4" />
                Fazer depois
              </Button>
            ) : null}
          </div>
        ) : null}
        {item.state === "concluida" ? (
          <Button size="sm" variant="ghost" className="mt-1 -ml-2" onClick={() => onAct({ type: "reabrir", taskId: id, at: now() })}>
            <Undo2 aria-hidden className="size-4" />
            Desfazer
          </Button>
        ) : null}
      </div>
    );
  }
  switch (item.kind) {
    case "alternativas":
    case "checklist":
      return (
        <div className="space-y-1.5">
          <p className="text-sm text-fg">{item.text}</p>
          <ul className={cn("space-y-1 text-sm text-fg", item.kind === "checklist" ? "list-decimal pl-5" : "")}>
            {item.options?.map((o) => (
              <li key={o} className={cn(item.kind === "alternativas" && "rounded-lg bg-surface px-3 py-2 break-words")}>
                {o}
              </li>
            ))}
          </ul>
          {item.kind === "alternativas" ? <p className="text-xs text-muted">São opções: escolha uma.</p> : null}
        </div>
      );
    case "tabela":
      return (
        <div className="space-y-1.5">
          <p className="text-sm font-medium text-fg">{item.text}</p>
          <div className="max-w-full overflow-x-auto rounded-xl border border-line">
            <table className="w-full min-w-[28rem] text-left text-xs">
              <thead className="bg-surface text-fg">
                <tr>
                  {item.table?.columns.map((c) => (
                    <th key={c} scope="col" className="px-2.5 py-2 font-semibold">
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line text-fg">
                {item.table?.rows.map((r) => (
                  <tr key={r.join("|")}>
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
        </div>
      );
    case "aula":
      return (
        <p className="flex items-start gap-2 text-sm text-fg">
          <BookOpen aria-hidden className="mt-0.5 size-4 shrink-0 text-subtle" />
          <span>
            {`Aula: ${item.lesson?.title ?? item.text}`}
            <span className="block text-xs text-muted">Ainda não cadastrada no catálogo do app.</span>
          </span>
        </p>
      );
    case "referencia_visual":
      return (
        <p className="flex items-start gap-2 text-sm text-muted">
          <ImageOff aria-hidden className="mt-0.5 size-4 shrink-0" />
          {`${item.text} Imagem pendente de cadastro.`}
        </p>
      );
    case "ferramenta_futura":
      return (
        <p className="flex items-start gap-2 rounded-xl border border-dashed border-line-strong p-3 text-sm text-muted">
          <Sparkles aria-hidden className="mt-0.5 size-4 shrink-0" />
          {`Em breve: ${item.futureTool?.name ?? item.text}`}
        </p>
      );
    default:
      return <p className="text-sm leading-relaxed text-fg">{item.text}</p>;
  }
}

function Tag({ children }: { children: React.ReactNode }) {
  return <span className="rounded-full bg-blush px-2 py-0.5 text-[0.7rem] font-medium text-fg">{children}</span>;
}

function Note({ children }: { children: React.ReactNode }) {
  return <p className="rounded-xl bg-surface px-3 py-2 text-xs text-muted">{children}</p>;
}

