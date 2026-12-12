"use client";

import { useId, useState } from "react";
import { ArrowUpRight, Package, X } from "lucide-react";
import type { BlockId, ItemView } from "@/lib/plano-scale/types";
import { activeProduct, type ProfileVariant } from "@/lib/plano-scale/workspace";
import { productOptionLabel } from "@/lib/plano-scale/content-kit";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { RelatedLinks } from "./guided-steps";
import { nowIso, usePlanUi, type StudioHandoff } from "./plan-context";
import { Chip, inputCls } from "./profile-editors";
import { TaskActions } from "./task-actions";

/** Uma tarefa do motor em cartão compacto (texto oficial + ações canônicas). */
export function TaskCard({ item, label, children, returnTo }: { item: ItemView; label?: string; children?: React.ReactNode; returnTo?: BlockId }) {
  return (
    <div id={item.taskId ? `tarefa-${item.taskId}` : undefined} className="scroll-mt-4 space-y-2.5 rounded-xl border border-line bg-card p-3">
      {label ? <p className="text-xs font-semibold text-subtle">{label}</p> : null}
      <p className={cn("text-[0.95rem] leading-relaxed", item.state === "concluida" ? "text-muted" : "text-fg")}>{item.text}</p>
      {children}
      <RelatedLinks related={item.related} returnTo={returnTo} />
      <TaskActions item={item} />
    </div>
  );
}

/** Cabeçalho de grupo dentro de um bloco. */
export function Panel({ title, icon, children, className, id }: { title: string; icon?: React.ReactNode; children: React.ReactNode; className?: string; id?: string }) {
  return (
    <section id={id} aria-label={title} className={cn("space-y-2.5 rounded-2xl border border-line bg-card px-2.5 py-3 sm:p-4", className)}>
      <h3 className="flex items-center gap-2 text-sm font-semibold text-fg">
        {icon}
        {title}
      </h3>
      {children}
    </section>
  );
}

/**
 * Atalho para outra ferramenta do app. Só aparece se a rota existir e estiver liberada para esta
 * pessoa (servidor). Ao sair, o plano guarda o bloco de origem e reabre nele na volta.
 */
export function ToolLink({ href, fromBlock, children, studio, variant = "secondary" }: { href: string; fromBlock: BlockId; children: React.ReactNode; studio?: StudioHandoff; variant?: "primary" | "secondary" }) {
  const { goTo, canGo } = usePlanUi();
  if (!canGo(href)) return null;
  return (
    <Button size="sm" variant={variant} className="h-auto max-w-full py-2 text-left leading-tight whitespace-normal!" onClick={() => goTo(href, fromBlock, studio)}>
      {children}
      <ArrowUpRight aria-hidden className="size-4 shrink-0" />
    </Button>
  );
}

/** Estado neutro de “sem dados reais” (nunca lista inventada). */
export function EmptyNote({ children }: { children: React.ReactNode }) {
  return <p className="rounded-xl bg-surface px-3 py-2 text-xs text-muted">{children}</p>;
}

/**
 * Produto escolhido para começar (B14) ou peça do perfil 100% IA (B15). Escolher NÃO conclui
 * nenhuma tarefa e não cadastra nada no Marketplace. Produto do Marketplace só pelo ID que o
 * servidor liberou; nenhuma métrica, preço ou comissão vem junto.
 */
export function ProductChooser({ variant, fromBlock, title }: { variant: ProfileVariant; fromBlock: BlockId; title: string }) {
  const { workspace, env, updateWorkspace, aiProfile } = usePlanUi();
  const ids = useId();
  const chosen = activeProduct(workspace, variant === "ia");
  const [mode, setMode] = useState<"marketplace" | "manual">(env.products.length ? "marketplace" : "manual");
  const [manual, setManual] = useState("");
  const [pickId, setPickId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const linkedAnalysis = chosen?.analysisId ? workspace.analyses.find((a) => a.id === chosen.analysisId) : undefined;

  async function choose() {
    setError(null);
    const ref = env.products.find((p) => p.id === pickId);
    const pick = mode === "marketplace" ? (ref ? { source: "marketplace" as const, productId: ref.id, name: ref.name } : null) : { source: "manual" as const, name: manual };
    if (!pick) return setError("Escolha um produto da lista.");
    const r = await updateWorkspace({ type: "choose-product", variant, pick, at: nowIso() });
    if (r.error) setError(r.error);
    else {
      setManual("");
      setPickId("");
    }
  }

  return (
    <Panel title={title} icon={<Package aria-hidden className="size-4 text-accent" />}>
      {chosen ? (
        <div className="space-y-2 rounded-xl bg-blush px-3 py-2.5">
          <p className="text-sm text-fg">
            <span className="font-semibold">{chosen.name}</span>
            <span className="block text-xs text-muted">{chosen.source === "marketplace" ? "Do Marketplace MVF" : "Escrito por você"}</span>
          </p>
          <p className="text-xs text-muted">{linkedAnalysis ? `Análise ligada: ${linkedAnalysis.name}.` : "Ainda sem análise ligada. Confira os critérios no B13."}</p>
          <div className="flex flex-wrap gap-2">
            {chosen.source === "marketplace" ? (
              <ToolLink href={`/marketplace/${chosen.productId}`} fromBlock={fromBlock}>
                Ver no Marketplace
              </ToolLink>
            ) : null}
            <Button size="sm" variant="ghost" onClick={() => void updateWorkspace({ type: "clear-product", variant, at: nowIso() })}>
              <X aria-hidden className="size-4" />
              Trocar produto
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-2.5">
          {env.products.length ? (
            <div role="group" aria-label="De onde é o produto?" className="flex flex-wrap gap-2">
              <Chip active={mode === "marketplace"} onClick={() => setMode("marketplace")}>
                Do Marketplace MVF
              </Chip>
              <Chip active={mode === "manual"} onClick={() => setMode("manual")}>
                Outro produto
              </Chip>
            </div>
          ) : null}
          {mode === "marketplace" && env.products.length ? (
            <div className="space-y-1.5">
              <label htmlFor={`${ids}-mp`} className="block text-sm font-medium text-fg">
                Produto
              </label>
              <select id={`${ids}-mp`} value={pickId} onChange={(e) => setPickId(e.target.value)} className={cn(inputCls, "pr-8")}>
                <option value="">Escolha…</option>
                {env.products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {productOptionLabel(p)}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="space-y-1.5">
              <label htmlFor={`${ids}-nome`} className="block text-sm font-medium text-fg">
                Nome do produto
              </label>
              <input id={`${ids}-nome`} type="text" autoComplete="off" maxLength={80} value={manual} onChange={(e) => setManual(e.target.value)} className={inputCls} />
            </div>
          )}
          <Button size="sm" onClick={() => void choose()} disabled={mode === "marketplace" ? !pickId : !manual.trim()}>
            {aiProfile ? "Guardar esta peça" : "Guardar como meu produto"}
          </Button>
        </div>
      )}
      {error ? (
        <p role="alert" className="text-xs font-medium text-accent">
          {error}
        </p>
      ) : null}
      <p className="text-xs text-muted">Guardar o produto não marca nenhuma tarefa como feita e não cria cadastro no Marketplace.</p>
    </Panel>
  );
}

