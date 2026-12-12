"use client";

import { useId, useLayoutEffect, useState } from "react";
import { Calculator, CircleCheck, CircleHelp, CircleX, Home, Info, Pencil, ShoppingBag, Shirt, Trash2 } from "lucide-react";
import type { PlacedBlock } from "@/lib/plano-scale/types";
import {
  CONJUNTO_TEXT,
  CRITERION_STATUS_LABEL,
  EMPTY_ANALYSIS_FORM,
  evaluateAnalysis,
  formOf,
  validateAnalysis,
  type AnalysisField,
  type AnalysisForm,
  type CriterionStatus,
  type ProductAnalysis,
  type YesNo,
} from "@/lib/plano-scale/product-analysis";
import { PURCHASE_PREF_LABEL, highlightedSampleOptions, productOptionLabel, type SampleOption } from "@/lib/plano-scale/content-kit";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { nowIso, usePlanUi } from "./plan-context";
import { Chip, inputCls } from "./profile-editors";
import { EmptyNote, Panel, ProductChooser, TaskCard } from "./workbench";

const tasksOf = (b: PlacedBlock) => b.items.filter((i) => i.taskId);
const itemOf = (b: PlacedBlock, key: string) => b.items.find((i) => i.key === key);

/* ------------------------------- B13 Produto campeão ------------------------------- */

/** Títulos curtos dos 6 critérios (apoio do app; o texto oficial aparece inteiro no cartão). */
const B13_LABEL: Record<string, string> = {
  "1": "Ponto de partida",
  "2": "Afinidade",
  "3": "Valor agregado",
  "4": "Métricas dos últimos 7 dias",
  "5": "Loja",
  "6": "Link",
};

export function ChampionBlock({ block }: { block: PlacedBlock }) {
  const tasks = tasksOf(block);
  const [analyzing, setAnalyzing] = useState(false);
  useLayoutEffect(() => () => setAnalyzing(false), []);
  return (
    <div className="space-y-4">
      {block.collapsed ? <EmptyNote>Você disse que já usa os critérios. O bloco fica recolhido, mas nada foi marcado como feito.</EmptyNote> : null}
      <ol className="space-y-2.5">
        {tasks.map((t, k) => (
          <li key={t.taskId}>
            <TaskCard item={t} label={`${k + 1} de ${tasks.length} · ${B13_LABEL[t.key] ?? ""}`} returnTo={block.blockId} />
          </li>
        ))}
      </ol>
      <p className="rounded-xl bg-blush px-3 py-2.5 text-sm font-semibold text-fg">{itemOf(block, "conjunto")?.text}</p>

      <Panel title="Conferir um produto (opcional)" icon={<Calculator aria-hidden className="size-4 text-accent" />}>
        <p className="text-sm text-muted">Anote o que você viu no Kalodata e na loja. O app mostra cada critério separado. Ele não dá nota nem aprova produto: a decisão é sua.</p>
        {analyzing ? <ProductAnalyzer onClose={() => setAnalyzing(false)} /> : <Button size="sm" variant="secondary" onClick={() => setAnalyzing(true)}>Começar uma análise</Button>}
        <SavedAnalyses onEdit={() => setAnalyzing(true)} />
      </Panel>
    </div>
  );
}

/** Análise em edição na sessão (sobrevive a fechar/abrir o painel). */
let draftForm: { form: AnalysisForm; editingId: string | null } = { form: EMPTY_ANALYSIS_FORM, editingId: null };

function ProductAnalyzer({ onClose }: { onClose: () => void }) {
  const { env, workspace, updateWorkspace, aiProfile } = usePlanUi();
  const ids = useId();
  const [form, setFormState] = useState<AnalysisForm>(draftForm.form);
  const [editingId, setEditingId] = useState<string | null>(draftForm.editingId);
  const [errors, setErrors] = useState<Partial<Record<AnalysisField, string>>>({});
  const [checked, setChecked] = useState<Omit<ProductAnalysis, "id"> | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const setForm = (patch: Partial<AnalysisForm>) => {
    setFormState((f) => {
      const next = { ...f, ...patch };
      draftForm = { form: next, editingId };
      return next;
    });
    setChecked(null);
    setMessage(null);
  };

  function check() {
    const r = validateAnalysis(form);
    if (!r.ok) {
      setErrors(r.errors);
      setChecked(null);
      requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-analise="${ids}"] [aria-invalid="true"]`)?.focus());
      return;
    }
    setErrors({});
    setChecked(r.analysis);
  }

  async function save(useAsChosen: boolean) {
    if (!checked) return;
    const r = await updateWorkspace({ type: "save-analysis", analysis: checked, replaceId: editingId ?? undefined, at: nowIso() });
    if (r.error) return setMessage(r.error);
    if (useAsChosen) {
      const pick = checked.productId ? { source: "marketplace" as const, productId: checked.productId, name: checked.name } : { source: "manual" as const, name: checked.name };
      const c = await updateWorkspace({ type: "choose-product", variant: aiProfile ? "ia" : "imagem", pick, analysisId: r.analysisId ?? null, at: nowIso() });
      if (c.error) return setMessage(c.error);
    }
    draftForm = { form: EMPTY_ANALYSIS_FORM, editingId: null };
    setEditingId(r.analysisId ?? null);
    setMessage(useAsChosen ? "Análise guardada e produto escolhido. Nenhuma tarefa foi marcada." : "Análise guardada. Nenhuma tarefa foi marcada.");
  }

  function reset() {
    draftForm = { form: EMPTY_ANALYSIS_FORM, editingId: null };
    setFormState(EMPTY_ANALYSIS_FORM);
    setEditingId(null);
    setErrors({});
    setChecked(null);
    setMessage(null);
    onClose();
  }

  const results = checked ? evaluateAnalysis(checked) : null;
  const full = workspace.analyses.length >= 10 && !editingId;

  return (
    <div data-analise={ids} className="space-y-4">
      <fieldset className="space-y-2.5">
        <legend className="text-sm font-semibold text-fg">Produto</legend>
        {env.products.length ? (
          <div className="space-y-1.5">
            <label htmlFor={`${ids}-ref`} className="block text-sm text-fg">
              Usar um produto do Marketplace como referência (opcional)
            </label>
            <select
              id={`${ids}-ref`}
              value={form.productId ?? ""}
              onChange={(e) => {
                const ref = env.products.find((p) => p.id === e.target.value);
                setForm({ productId: ref?.id ?? null, name: ref ? ref.name.slice(0, 80) : form.name });
              }}
              className={inputCls}
            >
              <option value="">Nenhum (produto de fora)</option>
              {env.products.map((p) => (
                <option key={p.id} value={p.id}>
                  {productOptionLabel(p)}
                </option>
              ))}
            </select>
            {form.productId ? <p className="text-xs text-muted">O Marketplace não tem métricas do Kalodata: preencha o que você conferir.</p> : null}
          </div>
        ) : null}
        <Field id={`${ids}-nome`} label="Nome do produto" error={errors.name}>
          <input id={`${ids}-nome`} type="text" maxLength={80} autoComplete="off" value={form.name} onChange={(e) => setForm({ name: e.target.value })} aria-invalid={errors.name ? true : undefined} className={inputCls} />
        </Field>
      </fieldset>

      <fieldset className="space-y-2.5">
        <legend className="text-sm font-semibold text-fg">Afinidade e valor</legend>
        <YesNoField label="O seu público compraria isso?" value={form.affinity} onChange={(v) => setForm({ affinity: v })} />
        <YesNoField label="Parece mais caro do que custa?" value={form.addedValue} onChange={(v) => setForm({ addedValue: v })} />
      </fieldset>

      <fieldset className="space-y-2.5">
        <legend className="text-sm font-semibold text-fg">Métricas dos últimos 7 dias</legend>
        <p className="text-xs text-muted">Deixe em branco o que você não sabe. Em branco fica “ainda não informado”, nunca zero.</p>
        <div className="grid gap-2.5 min-[420px]:grid-cols-2">
          <Field id={`${ids}-ctr`} label="CTR (%)" error={errors.ctr}>
            <input id={`${ids}-ctr`} inputMode="decimal" autoComplete="off" placeholder="ex.: 4,5" value={form.ctr} onChange={(e) => setForm({ ctr: e.target.value })} aria-invalid={errors.ctr ? true : undefined} className={inputCls} />
          </Field>
          <Field id={`${ids}-criadores`} label="Criadores vendendo" error={errors.creators}>
            <input id={`${ids}-criadores`} inputMode="numeric" autoComplete="off" placeholder="ex.: 1.200" value={form.creators} onChange={(e) => setForm({ creators: e.target.value })} aria-invalid={errors.creators ? true : undefined} className={inputCls} />
          </Field>
        </div>
        <Field id={`${ids}-conv`} label="Conversão (%)" hint="Quem comprou ÷ quem pôs no carrinho. Ou calcule abaixo." error={errors.conversion}>
          <input id={`${ids}-conv`} inputMode="decimal" autoComplete="off" placeholder="ex.: 12" value={form.conversion} onChange={(e) => setForm({ conversion: e.target.value })} aria-invalid={errors.conversion ? true : undefined} className={inputCls} />
        </Field>
        <div className="grid gap-2.5 min-[420px]:grid-cols-2">
          <Field id={`${ids}-compras`} label="Pessoas que compraram" error={errors.purchases}>
            <input id={`${ids}-compras`} inputMode="numeric" autoComplete="off" value={form.purchases} onChange={(e) => setForm({ purchases: e.target.value })} aria-invalid={errors.purchases ? true : undefined} className={inputCls} />
          </Field>
          <Field id={`${ids}-carrinho`} label="Pessoas que puseram no carrinho" error={errors.carts}>
            <input id={`${ids}-carrinho`} inputMode="numeric" autoComplete="off" value={form.carts} onChange={(e) => setForm({ carts: e.target.value })} aria-invalid={errors.carts ? true : undefined} className={inputCls} />
          </Field>
        </div>
      </fieldset>

      <fieldset className="space-y-2.5">
        <legend className="text-sm font-semibold text-fg">Loja e link</legend>
        <div className="grid gap-2.5 min-[420px]:grid-cols-2">
          <Field id={`${ids}-vendas`} label="Vendas da loja (se aparecer)" error={errors.storeSales}>
            <input id={`${ids}-vendas`} inputMode="numeric" autoComplete="off" value={form.storeSales} onChange={(e) => setForm({ storeSales: e.target.value })} aria-invalid={errors.storeSales ? true : undefined} className={inputCls} />
          </Field>
          <YesNoField label="A loja tem avaliações (reviews)?" value={form.hasReviews} onChange={(v) => setForm({ hasReviews: v })} />
        </div>
        <Field id={`${ids}-loja`} label="Observações sobre a loja" error={errors.storeNotes}>
          <textarea id={`${ids}-loja`} maxLength={300} rows={2} value={form.storeNotes} onChange={(e) => setForm({ storeNotes: e.target.value })} className={cn(inputCls, "py-2.5")} />
        </Field>
        <Field id={`${ids}-links`} label="Links que você testou" hint="Ordem do método: o mais barato, depois o anunciado, depois o da loja mais forte." error={errors.linkNotes}>
          <textarea id={`${ids}-links`} maxLength={300} rows={2} value={form.linkNotes} onChange={(e) => setForm({ linkNotes: e.target.value })} className={cn(inputCls, "py-2.5")} />
        </Field>
      </fieldset>

      <div className="grid gap-2 min-[400px]:grid-cols-2">
        <Button onClick={check}>Ver os critérios</Button>
        <Button variant="ghost" onClick={reset}>
          Fechar
        </Button>
      </div>

      {results ? (
        <section aria-label="Critérios do produto" className="space-y-2.5" aria-live="polite">
          <ul className="space-y-2">
            {results.map((r) => (
              <li key={r.id} className="flex items-start gap-2.5 rounded-xl border border-line px-3 py-2.5">
                <StatusIcon status={r.status} />
                <span className="min-w-0 text-sm">
                  <span className="block font-medium text-fg">{r.label}</span>
                  <span className="block text-xs text-muted">{`${CRITERION_STATUS_LABEL[r.status]} · ${r.detail}`}</span>
                </span>
              </li>
            ))}
          </ul>
          <p className="rounded-xl bg-blush px-3 py-2.5 text-sm font-semibold text-fg">{CONJUNTO_TEXT}</p>
          <p className="text-xs text-muted">Isto não é aprovação do produto nem garantia de venda. Você decide.</p>
          <div className="grid gap-2 min-[400px]:grid-cols-2">
            <Button variant="secondary" disabled={full} onClick={() => void save(false)}>
              {editingId ? "Atualizar análise" : "Guardar análise"}
            </Button>
            <Button variant="secondary" disabled={full} onClick={() => void save(true)}>
              Guardar e usar como meu produto
            </Button>
          </div>
          {full ? <p className="text-xs text-muted">Você já guardou 10 análises. Apague uma para guardar outra.</p> : null}
        </section>
      ) : null}
      {message ? (
        <p role="status" className="text-sm font-medium text-fg">
          {message}
        </p>
      ) : null}
    </div>
  );
}

function SavedAnalyses({ onEdit }: { onEdit: () => void }) {
  const { workspace, updateWorkspace } = usePlanUi();
  if (!workspace.analyses.length) return null;
  return (
    <div className="space-y-1.5">
      <p className="text-xs font-semibold text-subtle">Análises guardadas nesta sessão</p>
      <ul className="space-y-1.5">
        {workspace.analyses.map((a) => {
          // Sem contagem de critérios atendidos (não é nota): só o nome, para revisar ou apagar.
          return (
            <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line px-3 py-2">
              <span className="min-w-0 text-sm">
                <span className="block font-medium break-words text-fg">{a.name}</span>
                <span className="block text-xs text-muted">Toque no lápis para rever os critérios.</span>
              </span>
              <span className="flex gap-1">
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label={`Editar análise de ${a.name}`}
                  onClick={() => {
                    draftForm = { form: formOf(a), editingId: a.id };
                    onEdit();
                  }}
                >
                  <Pencil aria-hidden className="size-4" />
                </Button>
                <Button size="sm" variant="ghost" aria-label={`Apagar análise de ${a.name}`} onClick={() => void updateWorkspace({ type: "remove-analysis", id: a.id, at: nowIso() })}>
                  <Trash2 aria-hidden className="size-4" />
                </Button>
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function StatusIcon({ status }: { status: CriterionStatus }) {
  if (status === "atende") return <CircleCheck aria-hidden className="mt-0.5 size-5 shrink-0 text-accent" />;
  if (status === "nao_atende") return <CircleX aria-hidden className="mt-0.5 size-5 shrink-0 text-accent" />;
  return <CircleHelp aria-hidden className="mt-0.5 size-5 shrink-0 text-subtle" />;
}

function Field({ id, label, hint, error, children }: { id: string; label: string; hint?: string; error?: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0 space-y-1">
      <label htmlFor={id} className="block text-sm text-fg">
        {label}
      </label>
      {hint ? <p className="text-xs text-muted">{hint}</p> : null}
      {children}
      {error ? <p className="text-xs font-medium text-accent">{error}</p> : null}
    </div>
  );
}

function YesNoField({ label, value, onChange }: { label: string; value: YesNo; onChange: (v: YesNo) => void }) {
  return (
    <div role="group" aria-label={label} className="min-w-0 space-y-1">
      <p className="text-sm text-fg">{label}</p>
      <div className="flex flex-wrap gap-2">
        <Chip active={value === "sim"} onClick={() => onChange(value === "sim" ? null : "sim")}>
          Sim
        </Chip>
        <Chip active={value === "nao"} onClick={() => onChange(value === "nao" ? null : "nao")}>
          Não
        </Chip>
      </div>
    </div>
  );
}

/* --------------------------- B14 O que você tem em casa --------------------------- */

export function HomeProductsBlock({ block }: { block: PlacedBlock }) {
  const own = itemOf(block, "seus-produtos");
  const none = itemOf(block, "sem-produto");
  const tasks = tasksOf(block);
  const { input } = usePlanUi();
  const quais = input.produtosEmCasa?.tem === "sim" ? input.produtosEmCasa.quais : null;
  return (
    <div className="space-y-4">
      {own && quais ? (
        <Panel title="Os produtos que você tem em casa" icon={<Home aria-hidden className="size-4 text-accent" />}>
          <p className="text-[0.95rem] break-words whitespace-pre-line text-fg">{quais}</p>
          <p className="text-xs text-muted">Do que você contou na triagem.</p>
        </Panel>
      ) : null}
      {none ? (
        <div className="space-y-2 rounded-xl bg-surface px-3 py-2.5">
          <p className="text-sm text-fg">{none.text}</p>
          <TaskLinks related={none.related} from={block.blockId} />
        </div>
      ) : null}
      <ol className="space-y-2.5">
        {tasks.map((t, k) => (
          <li key={t.taskId}>
            <TaskCard item={t} label={`Passo ${k + 1} de ${tasks.length}`} returnTo={block.blockId} />
          </li>
        ))}
      </ol>
      <ProductChooser variant="imagem" fromBlock={block.blockId} title="Produto escolhido para começar" />
    </div>
  );
}

function TaskLinks({ related, from }: { related: PlacedBlock["items"][number]["related"]; from: PlacedBlock["blockId"] }) {
  const { openBlock } = usePlanUi();
  if (!related?.length) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {related.map((r) =>
        r.kind === "bloco" ? (
          <Button key={r.blockId} size="sm" variant="secondary" className="h-auto max-w-full py-2 text-left leading-tight whitespace-normal!" onClick={() => openBlock(r.blockId, { returnTo: from })}>
            {`Ver ${r.blockId} · ${r.title}`}
          </Button>
        ) : null,
      )}
    </div>
  );
}

/* ------------------------------ B15 Perfil 100% IA: roupas ------------------------------ */

export function AiGarmentBlock({ block }: { block: PlacedBlock }) {
  const { workspace, updateWorkspace } = usePlanUi();
  const ids = useId();
  const tasks = tasksOf(block);
  const [refs, setRefs] = useState(workspace.aiGarment.references);
  const [authorized, setAuthorized] = useState(workspace.aiGarment.authorizedImagesOnly);
  const [msg, setMsg] = useState<string | null>(null);
  const dirty = refs.trim() !== workspace.aiGarment.references || authorized !== workspace.aiGarment.authorizedImagesOnly;
  return (
    <div className="space-y-4">
      <ol className="space-y-2.5">
        {tasks.map((t, k) => (
          <li key={t.taskId}>
            <TaskCard item={t} label={`Passo ${k + 1} de ${tasks.length}`} returnTo={block.blockId} />
          </li>
        ))}
      </ol>
      <ProductChooser variant="ia" fromBlock={block.blockId} title="Peça escolhida" />
      <Panel title="Fotos do produto" icon={<Shirt aria-hidden className="size-4 text-accent" />}>
        <label htmlFor={`${ids}-refs`} className="block text-sm text-fg">
          Onde estão as fotos que você vai usar
        </label>
        <textarea
          id={`${ids}-refs`}
          maxLength={300}
          rows={2}
          placeholder="ex.: fotos da página oficial da marca"
          value={refs}
          onChange={(e) => {
            setRefs(e.target.value);
            setMsg(null);
          }}
          className={cn(inputCls, "py-2.5")}
        />
        <label className="flex min-h-11 cursor-pointer items-start gap-2.5 text-sm text-fg">
          <input type="checkbox" className="mt-1 size-4 accent-brand" checked={authorized} onChange={(e) => setAuthorized(e.target.checked)} />
          <span>Vou usar só fotos da marca ou com autorização.</span>
        </label>
        <Button
          size="sm"
          variant="secondary"
          disabled={!dirty}
          onClick={async () => {
            const r = await updateWorkspace({ type: "ai-references", references: refs, authorizedImagesOnly: authorized, at: nowIso() });
            setMsg(r.error ?? "Guardado. Nenhuma tarefa foi marcada.");
          }}
        >
          Guardar
        </Button>
        {msg ? (
          <p role="status" className="text-xs text-muted">
            {msg}
          </p>
        ) : null}
        <p className="flex items-start gap-2 text-xs text-muted">
          <Info aria-hidden className="mt-0.5 size-4 shrink-0" />
          No vídeo, não diga que a personagem usou ou testou o produto de verdade. O app não recebe nem gera imagens.
        </p>
      </Panel>
    </div>
  );
}

/* ------------------------------ B16 Comprar ou amostra ------------------------------ */

/** Cartões da comparação: frases do PDF (p. 11), reorganizadas por conceito. */
const SAMPLE_CARDS: { id: SampleOption; title: string; taskKeys: string[] }[] = [
  { id: "reembolsavel", title: "Amostra reembolsável", taskKeys: ["1", "2"] },
  { id: "gratuita", title: "Amostra gratuita", taskKeys: ["3"] },
  { id: "compra", title: "Comprar o produto", taskKeys: ["4"] },
];

export function SampleBlock({ block }: { block: PlacedBlock }) {
  const { input, preview } = usePlanUi();
  const pref = input.comprarOuAmostra;
  const highlight = highlightedSampleOptions(pref);
  return (
    <div className="space-y-4">
      {pref ? (
        <p className="flex items-center gap-2 text-sm text-fg">
          <ShoppingBag aria-hidden className="size-4 shrink-0 text-accent" />
          <span>
            Na triagem você respondeu: <span className="font-semibold">{PURCHASE_PREF_LABEL[pref]}</span>
          </span>
        </p>
      ) : null}
      {pref === "ainda_nao_sei" ? <EmptyNote>Ainda não decidiu? Compare as três formas abaixo.</EmptyNote> : null}
      <div className="grid gap-2.5 md:grid-cols-3">
        {SAMPLE_CARDS.map((c) => {
          const items = c.taskKeys.map((k) => itemOf(block, k)).filter((i) => i !== undefined);
          const on = highlight.includes(c.id);
          return (
            <section key={c.id} aria-label={c.title} className={cn("min-w-0 space-y-2.5 rounded-2xl border p-3.5", on ? "border-brand bg-blush/50" : "border-line bg-card")}>
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <h3 className="text-sm font-semibold text-fg">{c.title}</h3>
                {on ? <span className="rounded-full bg-brand px-2 py-0.5 text-[0.7rem] font-medium text-paper">Sua preferência</span> : null}
              </div>
              {items.map((t) => (
                <TaskCard key={t.key} item={t} returnTo={block.blockId} />
              ))}
              {c.id === "gratuita" ? <p className="text-xs text-muted">{preview ? "Valor de referência do método, a validar. Não é regra garantida." : "Valor de referência do método. Não é regra garantida."}</p> : null}
            </section>
          );
        })}
      </div>
      <p className="flex items-start gap-2 text-xs text-muted">
        <Info aria-hidden className="mt-0.5 size-4 shrink-0" />
        Aprovação, reembolso e regras dependem das condições reais de cada campanha, da marca e do TikTok Shop. O app não pede, não compra e não garante reembolso.
      </p>
    </div>
  );
}
