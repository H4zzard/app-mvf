import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { MethodologyEditor } from "@/components/gestao/methodology-editor";
import { GestaoHeader } from "@/components/gestao/gestao-header";
import { NoAccess } from "@/components/gestao/no-access";
import { Badge } from "@/components/ui/badge";
import { areaAccess } from "@/lib/admin/gestao-mode";
import { EDITORIAL, METHODOLOGY_VERSION, STRUCTURAL_BLOCKS } from "@/lib/plano-scale/catalog";

export const metadata: Metadata = { title: "Metodologia SCALE (histórico)" };

/**
 * Demo local: editor demonstrativo (memória + exportação). Operação real (D192): visão HISTÓRICA somente leitura da
 * metodologia MVF SCALE (substituída no menu pela “Jornada da Dani”; os planos SCALE existentes continuam válidos).
 */
export default function Page() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Carregando…</p>}>
      <Content />
    </Suspense>
  );
}

async function Content() {
  const access = await areaAccess("content:edit");
  const blocks = STRUCTURAL_BLOCKS.map((b) => ({ id: b.id, title: b.title, items: b.items.map((i) => ({ key: i.key, text: i.text, group: i.group ?? null })) }));
  if (access.kind === "demo") return <MethodologyEditor blocks={blocks} methodologyVersion={METHODOLOGY_VERSION} current={EDITORIAL} />;
  if (access.kind === "forbidden") return <NoAccess title="Metodologia SCALE" />;
  return (
    <div className="space-y-4">
      <GestaoHeader
        title="Metodologia SCALE (histórico)"
        description={`Versão ${METHODOLOGY_VERSION}, somente leitura. A área ativa agora é a Jornada da Dani; planos SCALE existentes continuam válidos e nada aqui é alterado.`}
      />
      <Link href="/gestao/jornada" className="inline-flex min-h-10 items-center text-sm font-semibold text-accent hover:underline">
        ← Voltar à Jornada da Dani
      </Link>
      <ul className="space-y-3">
        {blocks.map((b) => (
          <li key={b.id} className="rounded-2xl border border-line bg-card p-4 shadow-card">
            <p className="flex flex-wrap items-center gap-2">
              <Badge tone="brand">{b.id}</Badge>
              <span className="font-medium text-fg">{b.title}</span>
            </p>
            {b.items.length ? (
              <ul className="mt-2 list-disc space-y-0.5 pl-5 text-xs text-muted">
                {b.items.map((i) => (
                  <li key={i.key} className="[overflow-wrap:anywhere]">
                    {i.text}
                  </li>
                ))}
              </ul>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}
