"use client";

import { useId, useState } from "react";
import { Check, Gauge, NotebookPen, ShieldCheck, Trash2, TriangleAlert } from "lucide-react";
import type { ItemView, PlacedBlock } from "@/lib/plano-scale/types";
import {
  DIAGNOSIS_HYPOTHESIS_NOTE,
  DIAGNOSIS_IDS,
  DIAGNOSIS_LINKS,
  DIAGNOSIS_QUESTION,
  EMPTY_OPTIMIZATION_DRAFT,
  OPTIMIZATION_LIMITS,
  SAMPLE_RULE_INDEX,
  diagnosisRowIndex,
  planBlockRefs,
  protectionReady,
  type DiagnosisId,
  type OptimizationDraft,
} from "@/lib/plano-scale/protecao-ajuste";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { useStudioHandoff } from "./content-blocks";
import { RelatedLinks, SupportLink } from "./guided-steps";
import { LessonRefCard } from "./lesson-ref";
import { nowIso, usePlanUi } from "./plan-context";
import { PrintFigure } from "./print-figure";
import { inputCls } from "./profile-editors";
import { TaskActions } from "./task-actions";
import { EmptyNote, Panel, TaskCard, ToolLink } from "./workbench";

const itemOf = (b: PlacedBlock, key: string) => b.items.find((i) => i.key === key);
const lessonsOf = (b: PlacedBlock) => b.items.filter((i) => i.kind === "aula" && i.lesson);

function Lessons({ block }: { block: PlacedBlock }) {
  const lessons = lessonsOf(block);
  if (!lessons.length) return null;
  return (
    <div className="space-y-2">
      {lessons.map((l) => (
        <LessonRefCard key={l.key} lesson={l.lesson!} returnAnchor={`bloco-${block.blockId}`} />
      ))}
    </div>
  );
}

/* ------------------------------ B28 Para não tomar punição ------------------------------ */

/**
 * Conferência dos 6 cuidados (p. 17). A confirmação canônica só é aceita depois de marcar todos
 * (a regra está na lógica: `confirmProtection`); o 6º aceita “não se aplica agora” para quem não
 * recebeu amostra. Mesmo componente e mesmo estado na posição antecipada e na Etapa 8.
 */
export function ProtectionBlock({ block }: { block: PlacedBlock }) {
  const { workspace, updateWorkspace, confirmProtection } = usePlanUi();
  const ids = useId();
  const rules = itemOf(block, "regras");
  const confirm = itemOf(block, "confirmar");
  const punish = itemOf(block, "punicao");
  const c = workspace.protection;
  const ready = protectionReady(c);
  const checked = c.understood.length + (c.sample ? 1 : 0);
  const done = confirm?.state === "concluida";
  const options = rules?.options ?? [];

  return (
    <div className="space-y-4">
      <Panel title={rules?.text ?? "Antes de publicar vídeos de venda, confira:"} icon={<ShieldCheck aria-hidden className="size-4 text-accent" />}>
        <ul className="space-y-2">
          {options.map((text, k) =>
            k === SAMPLE_RULE_INDEX ? (
              <li key={k} className="space-y-2 rounded-xl border border-line px-3 py-2.5">
                <p className="text-sm text-fg">
                  <span className="mr-1.5 font-semibold text-accent">{k + 1}.</span>
                  {text}
                </p>
                <div role="radiogroup" aria-label={`Cuidado ${k + 1}: ${text}`} className="flex flex-wrap gap-2">
                  <SampleChoice active={c.sample === "entendi"} disabled={done} onClick={() => void updateWorkspace({ type: "protection-sample", value: "entendi", at: nowIso() })}>
                    Entendi
                  </SampleChoice>
                  <SampleChoice active={c.sample === "nao_se_aplica"} disabled={done} onClick={() => void updateWorkspace({ type: "protection-sample", value: "nao_se_aplica", at: nowIso() })}>
                    Não recebi amostra (não se aplica agora)
                  </SampleChoice>
                </div>
                <p className="text-xs text-muted">Vale para amostras gratuitas que você receber, nas condições de cada campanha. Não é um pedido para solicitar amostra.</p>
              </li>
            ) : (
              <li key={k}>
                <label htmlFor={`${ids}-${k}`} className={cn("flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border px-3 py-2.5", c.understood.includes(k) ? "border-brand bg-blush" : "border-line")}>
                  <input
                    id={`${ids}-${k}`}
                    type="checkbox"
                    disabled={done}
                    checked={c.understood.includes(k)}
                    onChange={(e) => void updateWorkspace({ type: "protection-check", index: k, checked: e.target.checked, at: nowIso() })}
                    className="mt-0.5 size-5 shrink-0 accent-brand"
                  />
                  <span className="min-w-0 text-sm text-fg">
                    <span className="mr-1.5 font-semibold text-accent">{k + 1}.</span>
                    {text}
                  </span>
                </label>
              </li>
            ),
          )}
        </ul>
        <p className="text-xs text-muted" aria-live="polite">{`${checked} de ${options.length} cuidados conferidos`}</p>
      </Panel>

      {confirm?.taskId ? (
        <div id={`tarefa-${confirm.taskId}`} className="scroll-mt-4 space-y-2.5 rounded-xl border border-line bg-card p-3">
          <p className={cn("text-[0.95rem] leading-relaxed", done ? "text-muted" : "text-fg")}>{confirm.text}</p>
          {done ? (
            <>
              <p className="text-xs text-muted">Pronto: os vídeos de venda do seu plano estão liberados para marcar quando você publicar.</p>
              <TaskActions item={confirm} />
            </>
          ) : confirm.state === "bloqueada" ? (
            <TaskActions item={confirm} />
          ) : (
            <>
              <Button onClick={() => void confirmProtection()} disabled={!ready} className="w-full sm:w-auto">
                <Check aria-hidden className="size-4" />
                Confirmar a conferência
              </Button>
              {!ready ? <p className="text-xs text-muted">Marque os 6 cuidados para confirmar. Só abrir esta tela não confirma nada.</p> : null}
            </>
          )}
        </div>
      ) : null}

      <p className="rounded-xl bg-surface px-3 py-2 text-xs text-muted">
        Esses cuidados reduzem riscos, mas não garantem que você não vai tomar punição. O app não confere os seus vídeos e não fala pelo TikTok.
      </p>

      {punish ? (
        <Panel title="Em caso de punição" icon={<TriangleAlert aria-hidden className="size-4 text-accent" />}>
          <p className="text-sm leading-relaxed text-fg">{punish.text}</p>
          <p className="text-xs text-muted">
            “Continue postando” vale para o que continua permitido na sua conta: respeite qualquer restrição ou suspensão do TikTok, não tente contornar a decisão e não crie outra conta
            para escapar dela. Pedir revisão não garante a retirada da punição.
          </p>
          <SupportLink />
        </Panel>
      ) : null}
      <Lessons block={block} />
    </div>
  );
}

function SampleChoice({ active, disabled, onClick, children }: { active: boolean; disabled?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "min-h-11 rounded-full border px-3.5 py-2 text-left text-sm font-medium transition-colors disabled:opacity-60",
        active ? "border-brand bg-brand text-paper" : "border-line-strong text-fg hover:bg-blush",
      )}
    >
      {children}
    </button>
  );
}

/* ---------------------------------- B29 Onde está o erro ---------------------------------- */

/**
 * Diagnóstico pela tabela da p. 17. A aluna escolhe a situação (o app não calcula retenção nem
 * CTR: não há limites aprovados para vídeos). A escolha fica no espaço de trabalho — a MESMA nas
 * duas posições do bloco — e nunca conclui tarefa.
 */
export function DiagnosisBlock({ block }: { block: PlacedBlock }) {
  const { workspace, updateWorkspace } = usePlanUi();
  const compare = itemOf(block, "comparar");
  const table = itemOf(block, "diagnostico")?.table;
  const champion = itemOf(block, "campeao");
  const prints = itemOf(block, "prints");
  const current = workspace.diagnosis.situation;
  const row = current && table ? table.rows[diagnosisRowIndex(current)] : null;
  const choose = (s: DiagnosisId | null) => void updateWorkspace({ type: "set-diagnosis", situation: s, at: nowIso() });

  return (
    <div className="space-y-4">
      {compare?.taskId ? (
        <TaskCard item={compare} returnTo={block.blockId}>
          <p className="text-xs text-muted">Use as métricas do próprio TikTok. O app não lê os números da sua conta.</p>
        </TaskCard>
      ) : null}

      {table ? (
        <Panel title={DIAGNOSIS_QUESTION} icon={<Gauge aria-hidden className="size-4 text-accent" />}>
          <div role="radiogroup" aria-label={DIAGNOSIS_QUESTION} className="grid gap-2 sm:grid-cols-2">
            {DIAGNOSIS_IDS.map((id) => {
              const active = current === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => choose(id)}
                  className={cn("min-h-12 rounded-xl border px-3 py-2.5 text-left text-sm font-medium transition-colors", active ? "border-brand bg-brand text-paper" : "border-line text-fg hover:bg-blush")}
                >
                  {table.rows[diagnosisRowIndex(id)][0]}
                </button>
              );
            })}
          </div>

          {current && row ? (
            <div className="space-y-3 rounded-xl bg-blush px-3 py-3" aria-live="polite">
              <dl className="space-y-2 text-sm">
                <div>
                  <dt className="text-xs text-muted">Onde pode estar o problema</dt>
                  <dd className="font-semibold text-fg">{row[1]}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">O que fazer</dt>
                  <dd className="text-fg">{row[2]}</dd>
                </div>
              </dl>
              <p className="text-xs text-muted">{DIAGNOSIS_HYPOTHESIS_NOTE}</p>
              <DiagnosisShortcuts block={block} situation={current} />
              <Button size="sm" variant="ghost" onClick={() => choose(null)}>
                Escolher outra situação
              </Button>
            </div>
          ) : (
            <p className="text-xs text-muted">Escolha o que mais parece com os seus últimos vídeos. Você pode trocar quando quiser.</p>
          )}
          {workspace.diagnosis.history.length > 1 ? (
            <p className="text-xs text-muted">{`Você já registrou ${workspace.diagnosis.history.length} escolhas nesta sessão. A mais recente vale aqui e na outra etapa onde este bloco aparece.`}</p>
          ) : null}
        </Panel>
      ) : null}

      {champion ? <p className="rounded-xl bg-surface px-3 py-2.5 text-sm leading-relaxed text-fg">{champion.text}</p> : null}
      {prints ? (
        <div className="space-y-1.5">
          <p className="text-sm font-medium text-fg">{prints.text}</p>
          <PrintFigure itemId={`ref-s-${block.blockId.toLowerCase()}-${prints.key}`} />
        </div>
      ) : null}
      <Lessons block={block} />
    </div>
  );
}

function DiagnosisShortcuts({ block, situation }: { block: PlacedBlock; situation: DiagnosisId }) {
  const { plan, aiProfile } = usePlanUi();
  const studio = useStudioHandoff("Seu plano · Onde está o erro (B29)");
  const links = DIAGNOSIS_LINKS[situation];
  const refs = planBlockRefs(plan, links.blocks);
  return (
    <div className="space-y-2">
      <RelatedLinks related={refs} returnTo={block.blockId} />
      {links.tools.length ? (
        <div className="flex flex-wrap gap-2">
          {links.tools.includes("virais") ? (
            <ToolLink href="/videos-virais" fromBlock={block.blockId}>
              Ver ganchos nos Vídeos Virais
            </ToolLink>
          ) : null}
          {links.tools.includes("estudio") ? (
            <ToolLink href={aiProfile ? "/estudio-ia/animar" : "/estudio-ia/roteiros"} fromBlock={block.blockId} studio={studio}>
              {aiProfile ? "Abrir o Animador no Estúdio IA" : "Criar um roteiro no Estúdio IA"}
            </ToolLink>
          ) : null}
          {links.tools.includes("marketplace") ? (
            <ToolLink href="/marketplace" fromBlock={block.blockId}>
              Comparar produtos no Marketplace
            </ToolLink>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/* --------------------------- B30 Vender mais com o que deu certo --------------------------- */

/**
 * Os 3 passos oficiais (p. 18) + anotações OPCIONAIS da semana (o que ela mesma informa; nada vem
 * do TikTok). Sem vendas declaradas, os passos ficam “aguardando” pelo motor; só a triagem
 * (perguntas 7 e 9) muda isso.
 */
export function OptimizeBlock({ block }: { block: PlacedBlock }) {
  const { plan, editAnswers, workspace } = usePlanUi();
  const steps = block.items.filter((i) => i.taskId);
  const waiting = steps.some((s) => s.state === "aguardando_resultado");
  const champion = itemOf(block, "campeao");
  const b29Champion = plan.stages.flatMap((s) => s.blocks).find((b) => b.blockId === "B29")?.items.find((i) => i.key === "campeao");
  const b23 = planBlockRefs(plan, ["B23"]);
  const perDay = workspace.multiplication.perDay;

  return (
    <div className="space-y-4">
      {waiting ? (
        <div className="space-y-2.5 rounded-xl bg-blush px-3 py-3">
          <p className="text-sm text-fg">Estes passos usam um vídeo que já vendeu. Você pode ler agora; eles ficam disponíveis quando você tiver a primeira venda.</p>
          <p className="text-xs text-muted">Enquanto isso, siga por aqui:</p>
          <RelatedLinks related={planBlockRefs(plan, ["B13", "B19", "B23", "B29"])} returnTo={block.blockId} />
          <Button size="sm" variant="secondary" onClick={editAnswers}>
            Já vendi: atualizar minhas respostas
          </Button>
          <p className="text-xs text-muted">Atualize a situação da conta de afiliada e a faixa de comissão. Abrir este bloco não muda nada sozinho.</p>
        </div>
      ) : null}

      <ol className="space-y-2.5">
        {steps.map((s, k) => (
          <li key={s.key}>
            <StepCard item={s} label={`Passo ${k + 1}`} />
          </li>
        ))}
      </ol>

      {champion ? <p className="rounded-xl bg-surface px-3 py-2.5 text-sm font-medium text-fg">{champion.text}</p> : null}
      {b29Champion ? <p className="text-xs text-muted">{b29Champion.text}</p> : null}

      {b23.length ? (
        <Panel title="Fazer mais do que vendeu">
          <p className="text-sm text-fg">
            {perDay ? `Sua meta na calculadora: ${perDay} ${perDay === 1 ? "vídeo" : "vídeos"} por dia.` : "Você ainda não escolheu uma meta diária na calculadora."}
          </p>
          <RelatedLinks related={b23} returnTo={block.blockId} />
          <p className="text-xs text-muted">Reposte só conteúdo seu, respeitando direitos de música e imagem e as regras da plataforma. O app não posta nem responde por você.</p>
        </Panel>
      ) : null}

      <OptimizationNotes />
    </div>
  );
}

function StepCard({ item, label }: { item: ItemView; label: string }) {
  return (
    <div id={item.taskId ? `tarefa-${item.taskId}` : undefined} className="scroll-mt-4 space-y-2 rounded-xl border border-line bg-card p-3">
      <p className="text-xs font-semibold text-subtle">{label}</p>
      <p className={cn("text-[0.95rem] leading-relaxed", item.state === "concluida" ? "text-muted" : "text-fg")}>{item.text}</p>
      <TaskActions item={item} />
    </div>
  );
}

/** Rascunho fora do componente: sobrevive à ida e volta para outra ferramenta (como no B13). */
let draftNote: OptimizationDraft = EMPTY_OPTIMIZATION_DRAFT;
const rememberDraft = (d: OptimizationDraft) => {
  draftNote = d;
};

const NOTE_FIELDS: { key: keyof OptimizationDraft; label: string; hint?: string }[] = [
  { key: "product", label: "Produto" },
  { key: "video", label: "Vídeo de referência", hint: "Como você reconhece o vídeo (ex.: gancho ou data em que postou)." },
  { key: "result", label: "Resultado que você observou", hint: "Do jeito que você viu no TikTok. Opcional." },
  { key: "keep", label: "O que vou manter" },
  { key: "change", label: "O que vou mudar na próxima produção" },
];

function OptimizationNotes() {
  const { workspace, updateWorkspace } = usePlanUi();
  const ids = useId();
  const [draft, setDraftState] = useState<OptimizationDraft>(draftNote);
  const [error, setError] = useState<string | null>(null);
  const setDraft = (d: OptimizationDraft) => {
    rememberDraft(d);
    setDraftState(d);
  };

  async function save() {
    setError(null);
    const r = await updateWorkspace({ type: "save-optimization", note: draft, at: nowIso() });
    if (r.error) setError(r.error);
    else setDraft(EMPTY_OPTIMIZATION_DRAFT);
  }

  return (
    <Panel title="Anotações da semana (opcional)" icon={<NotebookPen aria-hidden className="size-4 text-accent" />}>
      <p className="text-xs text-muted">Tudo aqui é o que você escreve: nada vem do TikTok e nenhum número é calculado. Fica só nesta sessão (some ao recarregar a página).</p>
      <div className="grid gap-2.5 sm:grid-cols-2">
        {NOTE_FIELDS.map((f) => (
          <div key={f.key} className={cn("space-y-1", f.key === "keep" || f.key === "change" ? "sm:col-span-2" : "")}>
            <label htmlFor={`${ids}-${f.key}`} className="block text-sm font-medium text-fg">
              {f.label}
            </label>
            <input
              id={`${ids}-${f.key}`}
              type="text"
              autoComplete="off"
              maxLength={OPTIMIZATION_LIMITS[f.key]}
              value={draft[f.key]}
              onChange={(e) => setDraft({ ...draft, [f.key]: e.target.value })}
              aria-describedby={f.hint ? `${ids}-${f.key}-dica` : undefined}
              className={inputCls}
            />
            {f.hint ? (
              <p id={`${ids}-${f.key}-dica`} className="text-xs text-muted">
                {f.hint}
              </p>
            ) : null}
          </div>
        ))}
      </div>
      {error ? (
        <p role="alert" className="text-xs font-medium text-accent">
          {error}
        </p>
      ) : null}
      <Button size="sm" onClick={() => void save()} disabled={!draft.video.trim() && !draft.keep.trim() && !draft.change.trim()}>
        Guardar anotação
      </Button>
      {workspace.optimizations.length ? (
        <ul className="space-y-2">
          {workspace.optimizations.map((n) => (
            <li key={n.id} className="space-y-1 rounded-xl border border-line px-3 py-2.5 text-sm">
              <div className="flex items-start justify-between gap-2">
                <p className="min-w-0 font-semibold text-fg">{n.video || n.product || "Anotação"}</p>
                <Button size="sm" variant="ghost" aria-label={`Apagar a anotação ${n.video || n.product || ""}`.trim()} onClick={() => void updateWorkspace({ type: "remove-optimization", id: n.id, at: nowIso() })}>
                  <Trash2 aria-hidden className="size-4" />
                </Button>
              </div>
              {n.product && n.video ? <p className="text-xs text-muted">{`Produto: ${n.product}`}</p> : null}
              {n.result ? <p className="text-xs text-muted">{`Você observou: ${n.result}`}</p> : null}
              {n.keep ? <p className="text-fg">{`Manter: ${n.keep}`}</p> : null}
              {n.change ? <p className="text-fg">{`Mudar: ${n.change}`}</p> : null}
            </li>
          ))}
        </ul>
      ) : (
        <EmptyNote>Nenhuma anotação ainda.</EmptyNote>
      )}
    </Panel>
  );
}
