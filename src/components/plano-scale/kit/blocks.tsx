"use client";

import { ArrowRight, CalendarDays, Check, Lock, PenLine, Sparkles, TrendingUp } from "lucide-react";
import { GROWTH_HIGHLIGHT_DAYS } from "@/lib/plano-scale/catalog";
import { REVIEW_PARTS, REVIEW_TARGET_BLOCK, reviewTaskIds, type ReviewPart } from "@/lib/plano-scale/profile-kit";
import type { PlacedBlock, PlanStageView, ScalePlan } from "@/lib/plano-scale/types";
import { validateHandle } from "@/lib/triagem/account-setup";
import { validateName } from "@/lib/triagem/rules";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { RelatedLinks } from "./guided-steps";
import { usePlanUi } from "./plan-context";
import { BioEditor, CompareRow, NameHandleEditor, PhotoGuide } from "./profile-editors";
import { StateTag, TaskActions } from "./task-actions";

const itemOf = (block: PlacedBlock, key: string) => block.items.find((i) => i.key === key);

/* --------------------------------- B00 Abertura --------------------------------- */

/** Apresentação breve. Leitura: não é tarefa, não dá XP; aparece uma vez por jornada na sessão. */
export function OpeningHero({ plan, onStart }: { plan: ScalePlan; onStart: () => void }) {
  const text = plan.stages.flatMap((s) => s.blocks).find((b) => b.blockId === "B00")?.items[0]?.text;
  if (!text) return null;
  return (
    <section aria-labelledby="abertura" className="mvf-on-wine space-y-4 rounded-2xl bg-wine-deep p-5 text-on-wine sm:p-6">
      <Sparkles aria-hidden className="size-6 text-on-wine-muted" />
      <h2 id="abertura" className="font-serif text-xl leading-snug font-semibold sm:text-2xl">
        {text}
      </h2>
      <Button variant="inverse" onClick={onStart}>
        Começar
        <ArrowRight aria-hidden className="size-4" />
      </Button>
    </section>
  );
}

/* ------------------------------- B25 Maior trava ------------------------------- */

export function BlockerCard({ block }: { block: PlacedBlock }) {
  const it = block.items[0];
  if (!it) return null;
  return (
    <div className="space-y-3">
      <p className="text-[0.95rem] leading-relaxed text-fg">{it.text}</p>
      <RelatedLinks related={it.related} returnTo={block.blockId} />
      <p className="text-xs text-muted">Orientação para ler. Não precisa marcar nada aqui.</p>
    </div>
  );
}

/* ------------------------ B03 Conferir a conta + perfil ------------------------ */

const PART_LABEL: Record<ReviewPart, string> = { foto: "Foto", nome: "Nome", arroba: "@", bio: "Bio" };

export function AccountReview({ block }: { block: PlacedBlock }) {
  const { plan, kit, aiProfile, confirmReview, openBlock } = usePlanUi();
  const checks = block.items.filter((i) => i.taskId);
  const missing = (part: ReviewPart): string | null => {
    if (part === "nome" && validateName(kit?.fields.profileName ?? "") !== null) return "Informe o nome em Ajustar.";
    if (part === "arroba" && validateHandle(kit?.fields.handle ?? "") !== null) return "Informe o @ em Ajustar.";
    return null;
  };
  const current = (part: ReviewPart) =>
    part === "nome" ? kit?.fields.profileName : part === "arroba" ? (kit?.fields.handle ? `@${kit.fields.handle}` : "") : part === "bio" ? kit?.fields.bioText : "";

  return (
    <div className="space-y-5">
      <section aria-label="Confira a conta" className="space-y-2.5">
        <h3 className="text-sm font-semibold text-fg">1. Confira a conta</h3>
        <ol className="space-y-2.5">
          {checks.map((c, k) => (
            <li key={c.taskId} className="space-y-2 rounded-xl border border-line p-3" id={`tarefa-${c.taskId}`}>
              <p className="text-xs font-semibold text-subtle">{`${k + 1} de ${checks.length}${c.title ? ` · ${c.title}` : ""}`}</p>
              <p className="text-[0.95rem] leading-relaxed text-fg">{c.text}</p>
              <TaskActions item={c} />
            </li>
          ))}
        </ol>
      </section>

      <section aria-label="Confira a cara do seu perfil" className="space-y-2.5">
        <h3 className="text-sm font-semibold text-fg">2. Confira a cara do seu perfil</h3>
        <p className="text-sm text-muted">{itemOf(block, "comparar")?.text}</p>
        <ul className="space-y-3">
          {REVIEW_PARTS.map((part) => {
            const ids = reviewTaskIds(part, aiProfile);
            const states = ids.map((id) => plan.tasks[id]?.state);
            const done = states.length > 0 && states.every((s) => s === "concluida");
            const why = missing(part);
            const value = current(part);
            return (
              <li key={part} className="space-y-2 rounded-xl border border-line p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold text-fg">{PART_LABEL[part]}</p>
                  {done ? <StateTag state="concluida" /> : null}
                </div>
                <CompareRow part={part === "foto" && aiProfile ? "foto_ia" : part} />
                {value ? <p className="text-sm break-words text-muted">{`O seu: ${value}`}</p> : null}
                {done ? null : (
                  <div className="grid gap-2 min-[360px]:grid-cols-2">
                    <Button disabled={Boolean(why)} onClick={() => void confirmReview(part)}>
                      <Check aria-hidden className="size-4" />
                      Está certo
                    </Button>
                    <Button variant="secondary" onClick={() => openBlock(REVIEW_TARGET_BLOCK[part], { returnTo: "B03" })}>
                      <PenLine aria-hidden className="size-4" />
                      Ajustar
                    </Button>
                  </div>
                )}
                {!done && why ? <p className="text-xs text-muted">{why}</p> : null}
              </li>
            );
          })}
        </ul>
        <p className="text-xs text-muted">Nome e @ são conferidos separados. O passo “Nome e @” só fica feito com os dois certos.</p>
      </section>
    </div>
  );
}

/* --------------------------------- B04 / B05 / B06 --------------------------------- */

export function PhotoBlock({ block }: { block: PlacedBlock }) {
  const { aiProfile } = usePlanUi();
  return (
    <PhotoGuide
      aiProfile={aiProfile}
      taskSlot={(key) => {
        const it = itemOf(block, key);
        return it ? <TaskActions item={it} /> : null;
      }}
    />
  );
}

export function NameHandleBlock({ block }: { block: PlacedBlock }) {
  const { kit, aiProfile, dispatchKit, plan } = usePlanUi();
  const nome = itemOf(block, aiProfile ? "nome-ia" : "nome-img");
  const arroba = itemOf(block, "arroba");
  if (!kit) return <p className="text-sm text-muted">Responda a triagem nesta sessão para editar o nome e o @.</p>;
  const nameOk = validateName(kit.fields.profileName) === null;
  const handleOk = validateHandle(kit.fields.handle) === null;
  return (
    <NameHandleEditor
      fields={kit.fields}
      aiProfile={aiProfile}
      fallbackName={plan.name}
      onAction={dispatchKit}
      nameSlot={nome ? <ConfirmPart item={nome} label="Nome certo" ready={nameOk} hint="Informe o nome para confirmar." /> : null}
      handleSlot={arroba ? <ConfirmPart item={arroba} label="@ certo" ready={handleOk} hint="Informe o @ para confirmar." /> : null}
    />
  );
}

/** Confirmação de UMA parte (nome ou @). Só com o dado preenchido e válido. */
function ConfirmPart({ item, label, ready, hint }: { item: NonNullable<ReturnType<typeof itemOf>>; label: string; ready: boolean; hint: string }) {
  const { act } = usePlanUi();
  if (item.state !== "disponivel" && item.state !== "adiada") return <TaskActions item={item} />;
  return (
    <div className="space-y-1.5">
      <div className="grid gap-2 min-[360px]:grid-cols-2">
        <Button disabled={!ready} onClick={() => void act({ type: "concluir", taskId: item.taskId!, at: new Date().toISOString() })}>
          <Check aria-hidden className="size-4" />
          {label}
        </Button>
        {item.state === "disponivel" ? (
          <Button variant="secondary" onClick={() => void act({ type: "adiar", taskId: item.taskId!, at: new Date().toISOString() })}>
            Fazer depois
          </Button>
        ) : (
          <StateTag state="adiada" />
        )}
      </div>
      {!ready ? <p className="text-xs text-muted">{hint}</p> : null}
    </div>
  );
}

export function BioBlock({ block }: { block: PlacedBlock }) {
  const { kit, aiProfile, dispatchKit } = usePlanUi();
  const task = itemOf(block, "1");
  if (!kit) return <p className="text-sm text-muted">Responda a triagem nesta sessão para escolher a bio.</p>;
  return (
    <BioEditor
      fields={kit.fields}
      aiProfile={aiProfile}
      onSave={(modelId, text) => dispatchKit({ type: "bio-model", modelId, text })}
      taskSlot={task ? <TaskActions item={task} /> : null}
    />
  );
}

/* ------------------------------- B07 Crescimento ------------------------------- */

export function GrowthBlock({ block }: { block: PlacedBlock }) {
  const { plan, growthStartedAt, nowMs } = usePlanUi();
  const intro = itemOf(block, "intro");
  const aviso = itemOf(block, "aviso");
  const tasks = block.items.filter((i) => i.taskId && !i.milestone);
  const milestone = block.items.find((i) => i.milestone);
  // Dia da meta a partir do início REAL do crescimento (sem contador de seguidores inventado).
  const day = growthStartedAt ? Math.floor((nowMs - Date.parse(growthStartedAt)) / 86_400_000) + 1 : null;
  const followers = { sem_perfil: "sem perfil ainda", de_0_a_999: "de 0 a 999", mais_de_1_mil: "+ de 1 mil", mais_de_2_mil: "+ de 2 mil" }[plan.shop.followersDeclared];

  return (
    <div className="space-y-4">
      <div className="space-y-2 rounded-xl bg-surface p-3">
        <p className="flex items-start gap-2 text-[0.95rem] font-medium text-fg">
          <TrendingUp aria-hidden className="mt-0.5 size-4 shrink-0 text-brand" />
          {intro?.text}
        </p>
        <dl className="grid gap-1 text-sm sm:grid-cols-2">
          <div className="flex items-center gap-1.5">
            <CalendarDays aria-hidden className="size-4 text-subtle" />
            <dt className="text-muted">Meta:</dt>
            <dd className="text-fg">{day ? `dia ${Math.min(day, 99)} de ${GROWTH_HIGHLIGHT_DAYS}` : `${GROWTH_HIGHLIGHT_DAYS} dias`}</dd>
          </div>
          <div className="flex items-center gap-1.5">
            <dt className="text-muted">Seguidores (você informou):</dt>
            <dd className="text-fg">{followers}</dd>
          </div>
        </dl>
        <p className="text-xs text-muted">A meta de 7 dias é um objetivo, não uma garantia. Nada de comprar seguidores ou engajamento.</p>
      </div>

      <ol className="space-y-2.5">
        {tasks.map((t, k) => (
          <li key={t.taskId} id={`tarefa-${t.taskId}`} className="space-y-2 rounded-xl border border-line p-3">
            <p className="text-xs font-semibold text-subtle">{`${k + 1} de ${tasks.length}`}</p>
            <p className="text-[0.95rem] leading-relaxed text-fg">{t.text}</p>
            <RelatedLinks related={t.related} returnTo={block.blockId} />
            <TaskActions item={t} />
          </li>
        ))}
      </ol>

      {aviso ? <p className="rounded-xl bg-surface px-3 py-2 text-sm text-muted">{aviso.text}</p> : null}

      {milestone ? (
        <div className="space-y-2 rounded-xl border-2 border-brand/60 p-3" id={`tarefa-${milestone.taskId}`}>
          <p className="text-[0.95rem] font-semibold text-fg">{milestone.text}</p>
          <TaskActions item={milestone} />
        </div>
      ) : null}
    </div>
  );
}

/* ------------------------------ Etapa 3 bloqueada ------------------------------ */

export function ShopLockedBanner({ stage }: { stage: PlanStageView }) {
  const { plan, openBlock } = usePlanUi();
  const growth = plan.stages.some((s) => s.blocks.some((b) => b.blockId === "B07"));
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-line-strong bg-surface p-4 sm:flex-row sm:items-center">
      <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-full bg-blush text-brand">
        <Lock className="size-5" />
      </span>
      <div className="min-w-0 flex-1 space-y-0.5">
        <p className="font-semibold text-fg">{stage.lockReason}</p>
        <p className="text-sm text-muted">Você pode ler os passos agora e marcar depois de liberar. Produto, conteúdo e rotina continuam abertos.</p>
      </div>
      {growth ? (
        <Button size="sm" variant="secondary" onClick={() => openBlock("B07")} className={cn("shrink-0")}>
          Ir para o crescimento
        </Button>
      ) : null}
    </div>
  );
}
