"use client";

import PageLoading from "@/app/(app)/loading";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, BookOpen, ChevronDown, Clock, ImageOff, RotateCcw, Sparkles } from "lucide-react";
import type { BlockId, ItemView, PlacedBlock, ScalePlan } from "@/lib/plano-scale/types";
import { Button, ButtonLink } from "@/components/ui/button";
import { ProgressBar } from "@/components/ui/progress-bar";
import { cn } from "@/lib/cn";
import { workspaceOf } from "@/lib/plano-scale/storage";
import { safePlanHref, type PlanProductRef, type PlanTools } from "@/lib/plano-scale/content-kit";
import { progressPercent, resolvePlanTarget } from "@/lib/plano-scale/home";
import type { StudioProductSeed } from "@/lib/products/studio-bridge";
import { useOptionalDemo } from "@/components/demo/demo-provider";
import {
  clearReturnPoint,
  confirmProtectionStep,
  confirmReviewPart,
  dispatchKit,
  kitOf,
  markOpeningSeen,
  planOf,
  reopenTriage,
  setReturnPoint,
  updateProgress,
  updateWorkspace,
  useScaleSession,
} from "./scale-session";
import { EXTERNAL_RULES_NOTE } from "@/lib/plano-scale/engine";
import { LegacyPlanLink } from "./legacy-plan-link";
import { AccountReview, BioBlock, BlockerCard, GrowthBlock, NameHandleBlock, OpeningHero, PhotoBlock, ShopLockedBanner } from "./kit/blocks";
import { GuidedSteps } from "./kit/guided-steps";
import { LessonRefCard } from "./kit/lesson-ref";
import { PlanUiProvider, nowIso, usePlanUi, type PlanEnv, type PlanUi } from "./kit/plan-context";
import { AiGarmentBlock, ChampionBlock, HomeProductsBlock, SampleBlock } from "./kit/product-blocks";
import { AiProfileBlock, AppearBlock, CategoriesBlock, NumiBlock, VideoStructureBlock } from "./kit/content-blocks";
import { CommentsBlock, RoutineBlock } from "./kit/routine-blocks";
import { LevelBlock, ThirtyDayBlock } from "./kit/goal-blocks";
import { DiagnosisBlock, OptimizeBlock, ProtectionBlock } from "./kit/protection-blocks";
import { TaskActions } from "./kit/task-actions";

/**
 * Plano MVF SCALE (DESENVOLVIMENTO): mapa por etapas, próxima ação e os componentes
 * especializados das Etapas 03 (B00–B12 e B25) e 04 (B13–B24). Tudo o que é regra vem do motor
 * (`plan`); os componentes só mostram e disparam ações canônicas (concluir, adiar, reabrir,
 * conferir) ou guardam escolhas no espaço de trabalho (que nunca conclui tarefa).
 */

const GUIDED: readonly BlockId[] = ["B01", "B02", "B08", "B09", "B10", "B11", "B12"];

interface Focus {
  blockId: BlockId;
  taskId?: string;
  returnTo?: BlockId;
}

export function ScalePlanView({
  tools,
  products,
  studioSeeds,
  viralCategories,
  persisted = false,
}: {
  tools: PlanTools;
  products: PlanProductRef[];
  studioSeeds: Record<string, StudioProductSeed>;
  viralCategories: string[];
  /** Conta real: espera o estado gravado antes de dizer que não há plano. */
  persisted?: boolean;
}) {
  const session = useScaleSession();
  const { record } = session;
  const kit = kitOf(session);
  const router = useRouter();
  const demo = useOptionalDemo();
  const env: PlanEnv = useMemo(
    () => ({ tools: { ...tools, studio: tools.studio && Boolean(demo) }, products, productIds: new Set(products.map((p) => p.id)), studioSeeds, viralCategories }),
    [tools, products, studioSeeds, viralCategories, demo],
  );
  const [nowMs] = useState(() => Date.now());
  const plan = useMemo(() => (record ? planOf(record) : null), [record]);
  const [error, setError] = useState<string | null>(null);
  const [openMap, setOpenMap] = useState<Record<string, boolean>>({});
  const [focus, setFocus] = useState<Focus | null>(null);

  const scrollTo = useCallback((id: string) => {
    requestAnimationFrame(() => {
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      document.getElementById(id)?.scrollIntoView({ block: "start", behavior: reduce ? "auto" : "smooth" });
    });
  }, []);

  // Voltou de outra ferramenta (Marketplace, Virais, Estúdio)? Reabre o bloco de onde saiu.
  const back = record ? session.returnPoint : null;
  const [handledBack, setHandledBack] = useState<typeof back>(null);
  if (back && back !== handledBack) {
    setHandledBack(back);
    setOpenMap((m) => ({ ...m, [`${back.blockId}-principal`]: true }));
  }
  useEffect(() => {
    if (!back) return;
    scrollTo(`bloco-${back.blockId}`);
    clearReturnPoint();
  }, [back, scrollTo]);

  // Chegou por um link do Início (“Continuar minha jornada”): abre a tarefa indicada pelo motor.
  const params = useSearchParams();
  const targetKey = params.get("tarefa") ?? params.get("bloco");
  const [handledTarget, setHandledTarget] = useState<string | null>(null);
  const [scrollTarget, setScrollTarget] = useState<string | null>(null);
  if (plan && targetKey && targetKey !== handledTarget) {
    setHandledTarget(targetKey);
    const t = resolvePlanTarget(plan, { tarefa: params.get("tarefa"), bloco: params.get("bloco") });
    if (t) {
      setOpenMap((m) => ({ ...m, [`${t.blockId}-principal`]: true }));
      setFocus({ blockId: t.blockId, taskId: t.taskId });
      setScrollTarget(t.taskId ? `tarefa-${t.taskId}` : `bloco-${t.blockId}`);
    }
  }
  const journeyId = plan?.journeyId ?? null;
  useEffect(() => {
    if (!scrollTarget || !journeyId) return;
    markOpeningSeen(journeyId);
    const block = scrollTarget.startsWith("bloco-") ? scrollTarget : null;
    requestAnimationFrame(() => scrollTo(document.getElementById(scrollTarget) ? scrollTarget : (block ?? `bloco-${focusBlockOf(scrollTarget)}`)));
  }, [scrollTarget, journeyId, scrollTo]);

  if (persisted && session.backend !== "servidor") return <PageLoading />;
  if (!plan || !record) {
    const real = session.backend === "servidor";
    return (
      <div className="mx-auto max-w-xl space-y-4 py-10 text-center">
        <h1 className="font-serif text-2xl font-semibold text-fg">{real ? "Seu plano ainda não foi montado" : "Nenhum plano nesta sessão"}</h1>
        <p className="text-sm text-muted">
          {real ? "Responda as perguntas do primeiro acesso para montar o seu plano de ação." : "O plano de teste vive só na memória desta aba. Responda a triagem para montar um."}
        </p>
        <ButtonLink href="/primeiro-acesso">Responder a triagem</ButtonLink>
      </div>
    );
  }

  const ui: PlanUi = {
    plan,
    input: record.input,
    kit,
    workspace: workspaceOf(record),
    env,
    aiProfile: record.input.perfil.modo === "ia_100",
    growthStartedAt: record.progress.growthStartedAt,
    preview: session.backend === "memoria",
    nowMs,
    act: async (a) => setError(await updateProgress(a)),
    confirmReview: async (part) => setError(await confirmReviewPart(part, nowIso())),
    confirmProtection: async () => setError(await confirmProtectionStep(nowIso())),
    dispatchKit,
    updateWorkspace: async (a) => {
      const r = await updateWorkspace(a, env.productIds);
      if (r.error) setError(r.error);
      return r;
    },
    canGo: (href) => safePlanHref(href, env.tools, env.productIds),
    goTo: (href, fromBlock, studio) => {
      if (!safePlanHref(href, env.tools, env.productIds)) return;
      if (studio && demo && env.tools.studio) {
        demo.dispatch({
          type: "studio/seed",
          seed: { from: studio.from, target: studio.target, ...(studio.product ? { product: studio.product } : studio.productName ? { productName: studio.productName } : {}), ...(studio.hook ? { hook: studio.hook } : {}) },
        });
      }
      setReturnPoint(fromBlock);
      router.push(href);
    },
    openBlock: (blockId, opts) => {
      setOpenMap((m) => ({ ...m, [`${blockId}-principal`]: true }));
      setFocus({ blockId, taskId: opts?.taskId, returnTo: opts?.returnTo });
      scrollTo(`bloco-${blockId}`);
    },
    openStage: (stage) => scrollTo(`etapa-${stage}`),
    editAnswers: () => {
      if (reopenTriage()) router.push("/primeiro-acesso");
    },
  };

  const showOpening = session.openingSeenFor !== plan.journeyId;
  const pct = progressPercent(plan);
  const nextTaskId = plan.nextAction.kind === "tarefa" ? plan.nextAction.taskId : null;

  return (
    <PlanUiProvider value={ui}>
      <div className="mx-auto w-full max-w-3xl space-y-6 pb-6">
        <header className="space-y-1.5 pt-2">
          <h1 className="font-serif text-2xl font-semibold text-fg sm:text-3xl">Seu plano de ação</h1>
          {ui.preview ? <p className="text-xs text-subtle">Ambiente de desenvolvimento · plano MVF SCALE em memória (some ao recarregar a página).</p> : null}
          <LegacyPlanLink />
        </header>

        {showOpening ? <OpeningHero plan={plan} onStart={() => markOpeningSeen(plan.journeyId)} /> : <NextActionCard plan={plan} />}
        {error ? (
          <p role="alert" className="text-sm font-medium text-brand">
            {error}
          </p>
        ) : null}

        <section aria-label="Progresso" className="space-y-2 rounded-2xl border border-line bg-card p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
            <span className="font-semibold text-fg">{`${plan.progress.done} de ${plan.progress.total} ${plan.progress.total === 1 ? "tarefa" : "tarefas"}`}</span>
            <span className="text-muted">{`${plan.progress.postponed} para depois · ${plan.progress.locked} bloqueadas`}</span>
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

        <ol className="space-y-6">
          {plan.stages.map((s) => (
            <li key={s.number}>
              <section aria-labelledby={`etapa-${s.number}-titulo`} id={`etapa-${s.number}`} className="scroll-mt-4 space-y-2.5">
                <h2 id={`etapa-${s.number}-titulo`} className="text-lg font-semibold text-fg">{`Etapa ${s.number}. ${s.title}`}</h2>
                {s.intro ? <p className="text-sm text-muted">{s.intro}</p> : null}
                {s.number === 4 ? <p className="text-xs text-subtle">É uma orientação do método, não garantia de venda. Você pode trocar de produto quando fizer sentido.</p> : null}
                {s.locked ? <ShopLockedBanner stage={s} /> : null}
                <div className="space-y-2.5">
                  {s.blocks.map((b) => {
                    const key = `${b.blockId}-${b.placement}`;
                    const isNext = b.items.some((i) => i.taskId === nextTaskId);
                    const open = key in openMap ? openMap[key] : isNext && !b.collapsed && !showOpening;
                    return (
                      <BlockCard
                        key={key}
                        block={b}
                        open={open}
                        onToggle={() => setOpenMap((m) => ({ ...m, [key]: !open }))}
                        focus={focus?.blockId === b.blockId && b.placement === "principal" ? focus : null}
                        onBack={(to) => ui.openBlock(to)}
                      />
                    );
                  })}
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
              <p key={h.blockId} className="text-muted">{`${h.blockId} · ${h.title}: ${h.reason === "marco_mil_seguidores" ? "encerrado quando você marcou 1.000 seguidores" : "concluído"}`}</p>
            ))}
            {plan.inactiveRecords.length ? (
              <p className="text-muted">
                {plan.inactiveRecords.length === 1 ? "1 registro de tarefa que não se aplica mais (guardado)." : `${plan.inactiveRecords.length} registros de tarefas que não se aplicam mais (guardados).`}
              </p>
            ) : null}
          </section>
        ) : null}

        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={ui.editAnswers}>
            Editar respostas
          </Button>
        </div>
      </div>
    </PlanUiProvider>
  );
}

/** Bloco de uma âncora `tarefa-t-s-b12-…` (fallback de rolagem quando o passo não está à vista). */
function focusBlockOf(anchor: string): string {
  const m = /^tarefa-t-s-(b\d{2})-/.exec(anchor);
  return m ? m[1].toUpperCase() : "";
}

function NextActionCard({ plan }: { plan: ScalePlan }) {
  const { act, openBlock } = usePlanUi();
  const n = plan.nextAction;
  return (
    <section aria-labelledby="proxima-acao" className="mvf-on-wine space-y-3 rounded-2xl bg-wine-deep p-5 text-on-wine">
      <h2 id="proxima-acao" className="text-xs font-semibold tracking-wide text-on-wine-muted uppercase">
        Próxima ação
      </h2>
      {n.kind === "tarefa" ? (
        <>
          <p className="text-[0.7rem] text-on-wine-muted">{`Etapa ${n.stage} · ${n.blockId}`}</p>
          <p className="text-base leading-snug font-semibold">{plan.tasks[n.taskId].text}</p>
          <div className="grid grid-cols-1 gap-2 min-[380px]:grid-cols-2">
            <Button variant="inverse" onClick={() => openBlock(n.blockId, { taskId: n.taskId })}>
              Abrir tarefa
            </Button>
            <Button variant="onWine" onClick={() => void act({ type: "adiar", taskId: n.taskId, at: nowIso() })}>
              <Clock aria-hidden className="size-4" />
              Fazer depois
            </Button>
          </div>
        </>
      ) : n.kind === "retomar_adiadas" ? (
        <>
          <p className="text-base font-semibold">{`Você deixou ${n.taskIds.length} ${n.taskIds.length === 1 ? "tarefa" : "tarefas"} para depois.`}</p>
          <Button variant="inverse" onClick={() => void act({ type: "reabrir", taskId: n.taskIds[0], at: nowIso() })}>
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

function BlockCard({
  block,
  open,
  onToggle,
  focus,
  onBack,
}: {
  block: PlacedBlock;
  open: boolean;
  onToggle: () => void;
  focus: Focus | null;
  onBack: (to: BlockId) => void;
}) {
  const { editAnswers, preview } = usePlanUi();
  const tasks = block.items.filter((i) => i.taskId);
  const done = tasks.filter((t) => t.state === "concluida").length;
  const anchor = block.placement === "principal" ? `bloco-${block.blockId}` : `bloco-${block.blockId}-${block.placement}`;
  const panelId = `${anchor}-painel`;
  return (
    <article id={anchor} className={cn("scroll-mt-4 overflow-hidden rounded-2xl border bg-card", block.highlighted ? "border-brand" : "border-line")}>
      <button type="button" aria-expanded={open} aria-controls={panelId} onClick={onToggle} className="flex min-h-14 w-full items-start gap-3 px-4 py-3 text-left hover:bg-blush">
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-semibold text-subtle">{block.blockId}</span>
            {block.highlighted ? <Tag>Em destaque</Tag> : null}
            {block.placement === "antecipado" ? <Tag>Antes do primeiro vídeo de venda</Tag> : null}
            {block.placement === "tambem_aqui" ? <Tag>{`Também na Etapa ${block.homeStage}`}</Tag> : null}
            {block.collapsed ? <Tag>Recolhido</Tag> : null}
            {block.complete ? <Tag>Concluído</Tag> : null}
            {preview && block.editorial === "aguarda_aprovacao_operacional" ? <Tag>Aguardando aprovação</Tag> : null}
          </span>
          <span className="mt-0.5 block font-semibold text-fg">{block.title}</span>
          {tasks.length ? <span className="block text-xs text-muted">{`${done} de ${tasks.length} ${tasks.length === 1 ? "tarefa" : "tarefas"}`}</span> : <span className="block text-xs text-muted">Leitura</span>}
        </span>
        <ChevronDown aria-hidden className={cn("mt-1 size-5 shrink-0 text-subtle transition-transform", open && "rotate-180")} />
      </button>
      {open ? (
        <div id={panelId} className="space-y-3 border-t border-line px-4 py-4">
          {focus?.returnTo ? (
            <Button size="sm" variant="ghost" className="-ml-2" onClick={() => onBack(focus.returnTo!)}>
              <ArrowLeft aria-hidden className="size-4" />
              {focus.returnTo === "B03" ? "Voltar à conferência" : `Voltar para ${focus.returnTo}`}
            </Button>
          ) : null}
          {block.pendingInfo ? (
            <div className="space-y-2 rounded-xl bg-surface px-3 py-2.5">
              <p className="text-sm text-fg">{block.pendingInfo}</p>
              <Button size="sm" variant="secondary" onClick={editAnswers}>
                Atualizar minhas respostas
              </Button>
            </div>
          ) : null}
          {preview && block.editorial === "aguarda_aprovacao_operacional" ? (
            <Note>Prévia para a equipe: esta orientação aguarda aprovação operacional e não aparece para alunas. O resto do plano segue normalmente.</Note>
          ) : null}
          {block.locked ? <Note>{`${block.lockReason}. Você pode ler os passos agora; eles só podem ser marcados depois de liberar.`}</Note> : null}
          <BlockBody block={block} focusTaskId={focus?.taskId ?? null} />
          {block.externalReview ? <p className="text-[0.7rem] text-subtle">{preview ? `A validar antes da produção: ${block.externalReview}` : EXTERNAL_RULES_NOTE}</p> : null}
        </div>
      ) : null}
    </article>
  );
}

function BlockBody({ block, focusTaskId }: { block: PlacedBlock; focusTaskId: string | null }) {
  switch (block.blockId) {
    case "B25":
      return <BlockerCard block={block} />;
    case "B03":
      return <AccountReview block={block} />;
    case "B04":
      return <PhotoBlock block={block} />;
    case "B05":
      return <NameHandleBlock block={block} />;
    case "B06":
      return <BioBlock block={block} />;
    case "B07":
      return <GrowthBlock block={block} />;
    case "B13":
      return <ChampionBlock block={block} />;
    case "B14":
      return <HomeProductsBlock block={block} />;
    case "B15":
      return <AiGarmentBlock block={block} />;
    case "B16":
      return <SampleBlock block={block} />;
    case "B17":
      return <CategoriesBlock block={block} />;
    case "B18":
      return <NumiBlock block={block} />;
    case "B19":
      return <VideoStructureBlock block={block} />;
    case "B21":
      return <AppearBlock block={block} />;
    case "B22":
      return <AiProfileBlock block={block} />;
    case "B23":
      return <RoutineBlock block={block} />;
    case "B24":
      return <CommentsBlock block={block} focusTaskId={focusTaskId} />;
    case "B26":
      return <ThirtyDayBlock block={block} />;
    case "B27":
      return <LevelBlock block={block} />;
    case "B28":
      return <ProtectionBlock block={block} />;
    case "B29":
      return <DiagnosisBlock block={block} />;
    case "B30":
      return <OptimizeBlock block={block} />;
    default:
      if (GUIDED.includes(block.blockId)) return <GuidedSteps key={focusTaskId ?? "inicio"} block={block} focusTaskId={focusTaskId} />;
      return <GenericItems block={block} />;
  }
}

/* --------------- Renderer genérico (blocos sem componente especializado) --------------- */

function GenericItems({ block }: { block: PlacedBlock }) {
  return (
    <>
      {groupItems(block.items).map((g) => (
        <div key={g.key} className="space-y-2">
          {g.group ? <h3 className="text-sm font-semibold text-fg">{g.group}</h3> : null}
          {g.items.map((it) => (
            <Item key={it.key} item={it} blockId={block.blockId} />
          ))}
        </div>
      ))}
    </>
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

function Item({ item, blockId }: { item: ItemView; blockId: BlockId }) {
  if (item.taskId && item.state) {
    return (
      <div className="space-y-2 rounded-xl border border-line p-3" id={`tarefa-${item.taskId}`}>
        <p className={cn("text-sm leading-relaxed", item.state === "concluida" ? "text-muted" : "text-fg")}>{item.text}</p>
        {item.printPending ? <p className="text-xs text-subtle">Imagem de apoio em breve.</p> : null}
        <TaskActions item={item} />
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
      return item.lesson ? (
        <LessonRefCard lesson={item.lesson} returnAnchor={`bloco-${blockId}`} />
      ) : (
        <p className="flex items-start gap-2 text-sm text-fg">
          <BookOpen aria-hidden className="mt-0.5 size-4 shrink-0 text-subtle" />
          {item.text}
        </p>
      );
    case "referencia_visual":
      return (
        <p className="flex items-start gap-2 text-sm text-muted">
          <ImageOff aria-hidden className="mt-0.5 size-4 shrink-0" />
          {`${item.text} Imagem de apoio em breve.`}
        </p>
      );
    case "ferramenta_futura":
      return (
        <p className="flex items-start gap-2 rounded-xl border border-dashed border-line-strong p-3 text-sm text-muted">
          <Sparkles aria-hidden className="mt-0.5 size-4 shrink-0" />
          {`Em breve: ${item.futureTool?.name ?? item.text}`}
        </p>
      );
    case "escolha":
      return null;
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
