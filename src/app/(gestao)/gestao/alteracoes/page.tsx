import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ChangesView } from "@/components/gestao/changes-view";
import { GestaoHeader } from "@/components/gestao/gestao-header";
import { NoAccess } from "@/components/gestao/no-access";
import { DbPendingNotice } from "@/components/gestao/db-notice";
import { Badge } from "@/components/ui/badge";
import { fmtDateTime } from "@/components/gestao/fmt";
import { areaAccess } from "@/lib/admin/gestao-mode";
import { contentQueue, gestaoOverview } from "@/lib/gestao-conteudo/gestao";
import { HISTORY_LABEL, KIND_AREA, KIND_LABEL, isContentKind, type QueueRow } from "@/lib/gestao-conteudo/kinds";

export const metadata: Metadata = { title: "Revisar e publicar" };

/**
 * Demo: revisar e exportar (memória). Operação real (D192): fila persistida no banco — rascunhos, alterações
 * pendentes, erros de publicação e despublicados — e as publicações recentes. Publicar acontece no item, com
 * validação; nada é publicado automaticamente.
 */
export default function Page() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Carregando…</p>}>
      <Content />
    </Suspense>
  );
}

const GROUPS: { id: string; title: string; test: (r: QueueRow) => boolean }[] = [
  { id: "erro", title: "Erro de publicação", test: (r) => !!r.lastError },
  { id: "pendente", title: "Alteração pendente (publicado + rascunho)", test: (r) => !r.lastError && r.state === "publicado" && r.hasDraft },
  { id: "rascunho", title: "Rascunho (nunca publicado)", test: (r) => !r.lastError && r.state === "rascunho" },
  { id: "despublicado", title: "Despublicado", test: (r) => !r.lastError && r.state === "despublicado" },
];

async function Content() {
  const access = await areaAccess("content:edit");
  if (access.kind === "demo") return <ChangesView />;
  if (access.kind === "forbidden") return <NoAccess title="Revisar e publicar" />;
  const [queue, ov] = await Promise.all([contentQueue(), gestaoOverview()]);
  if (!queue.ok && queue.error === "banco_desatualizado") return <DbPendingNotice what="A fila de revisão" />;
  const rows = queue.ok ? queue.value : [];
  const recent = ov.ok ? ov.value.recent.filter((r) => r.action === "publicar" || r.action === "despublicar" || r.action === "restaurar") : [];
  return (
    <div className="space-y-6">
      <GestaoHeader
        title="Revisar e publicar"
        description="Tudo que espera decisão, gravado no banco (sobrevive a recarregar). Rascunho nunca aparece para as alunas. Abra o item para comparar com a versão publicada, publicar, despublicar ou restaurar uma versão."
      />
      {!queue.ok && queue.error !== "banco_desatualizado" ? <p className="text-sm text-muted">Não foi possível carregar a fila agora.</p> : null}
      {queue.ok && rows.length === 0 ? <p className="rounded-xl border border-line bg-surface p-4 text-sm text-muted">Nada aguardando revisão.</p> : null}
      {GROUPS.map((g) => {
        const list = rows.filter(g.test);
        if (!list.length) return null;
        return (
          <section key={g.id} aria-labelledby={`g-${g.id}`} className="rounded-2xl border border-line bg-card p-4 shadow-card">
            <h2 id={`g-${g.id}`} className="flex items-center gap-2 font-semibold text-fg">
              {g.title} <Badge tone="neutral">{list.length}</Badge>
            </h2>
            <ul className="mt-2 divide-y divide-line">
              {list.map((r) => (
                <li key={`${r.kind}:${r.id}`} className="flex min-h-12 flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm">
                  <Badge tone="neutral">{KIND_LABEL[r.kind]}</Badge>
                  <span className="min-w-0 flex-1 text-fg [overflow-wrap:anywhere]">
                    {r.title}
                    {r.lastError ? <span className="block text-xs text-warning [overflow-wrap:anywhere]">{r.lastError}</span> : null}
                  </span>
                  <span className="text-xs text-muted">{fmtDateTime(r.updatedAt)}</span>
                  <Link href={KIND_AREA[r.kind]} className="inline-flex min-h-10 items-center gap-1 font-semibold text-accent hover:underline">
                    Abrir <ArrowRight aria-hidden className="size-4" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      {recent.length ? (
        <section aria-labelledby="recentes" className="rounded-2xl border border-line bg-card p-4 shadow-card">
          <h2 id="recentes" className="font-semibold text-fg">
            Publicações recentes
          </h2>
          <ul className="mt-2 divide-y divide-line">
            {recent.map((r) => (
              <li key={r.id} className="flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm">
                <Badge tone="neutral">{isContentKind(r.kind) ? KIND_LABEL[r.kind] : r.kind}</Badge>
                <span className="min-w-0 flex-1 text-fg [overflow-wrap:anywhere]">
                  {HISTORY_LABEL[r.action as keyof typeof HISTORY_LABEL] ?? r.action} · {r.item}
                  {r.version ? ` (v${r.version})` : ""}
                </span>
                <span className="text-xs text-muted">{fmtDateTime(r.createdAt)}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
