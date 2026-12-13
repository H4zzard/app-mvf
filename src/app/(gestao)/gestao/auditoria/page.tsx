import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { GestaoHeader } from "@/components/gestao/gestao-header";
import { NoAccess } from "@/components/gestao/no-access";
import { DbPendingNotice } from "@/components/gestao/db-notice";
import { fmtDateTime } from "@/components/gestao/fmt";
import { areaAccess } from "@/lib/admin/gestao-mode";
import { auditList } from "@/lib/gestao-conteudo/gestao";
import { cn } from "@/lib/cn";

export const metadata: Metadata = { title: "Auditoria" };

const FILTERS = [
  { id: "", label: "Tudo" },
  { id: "conteudo.", label: "Conteúdo" },
  { id: "scale.", label: "Alunas (SCALE)" },
  { id: "dani.", label: "Jornada da Dani" },
  { id: "support", label: "Atendimentos" },
  { id: "gestao.", label: "Gestão" },
];

/** Registro de auditoria (só admin; o banco confere de novo). Sem conteúdo das alunas: ação, quem, quando e o alvo. */
export default function Page(props: PageProps<"/gestao/auditoria">) {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Carregando…</p>}>
      <Content {...props} />
    </Suspense>
  );
}

async function Content({ searchParams }: PageProps<"/gestao/auditoria">) {
  const access = await areaAccess("audit:read");
  if (access.kind === "demo") notFound();
  if (access.kind === "forbidden") return <NoAccess title="Auditoria" />;
  const sp = await searchParams;
  const filter = FILTERS.some((f) => f.id === sp.tipo) ? String(sp.tipo) : "";
  const before = typeof sp.antes === "string" && /^\d{1,15}$/.test(sp.antes) ? Number(sp.antes) : null;
  const r = await auditList(filter, before);
  if (!r.ok && r.error === "banco_desatualizado") return <DbPendingNotice what="A auditoria" />;
  const rows = r.ok ? r.value : [];
  const qs = (p: Record<string, string>) => `/gestao/auditoria?${new URLSearchParams({ ...(filter ? { tipo: filter } : {}), ...p })}`;
  return (
    <div className="space-y-4">
      <GestaoHeader title="Auditoria" description="Quem fez o quê na Gestão e quem consultou dados de alunas. Somente leitura; o registro não pode ser editado pelo painel." />
      <nav aria-label="Filtrar" className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <Link
            key={f.id || "tudo"}
            href={f.id ? `/gestao/auditoria?tipo=${encodeURIComponent(f.id)}` : "/gestao/auditoria"}
            aria-current={f.id === filter ? "page" : undefined}
            className={cn("inline-flex min-h-10 items-center rounded-full border px-4 text-sm font-semibold", f.id === filter ? "border-brand bg-brand text-paper" : "border-line-strong text-accent hover:bg-surface")}
          >
            {f.label}
          </Link>
        ))}
      </nav>
      {!r.ok ? <p className="text-sm text-muted">Não foi possível carregar agora.</p> : null}
      <div className="overflow-x-auto rounded-2xl border border-line bg-card shadow-card">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="text-xs text-muted">
            <tr>
              <th className="p-3 font-semibold">Quando</th>
              <th className="p-3 font-semibold">Ação</th>
              <th className="p-3 font-semibold">Quem</th>
              <th className="p-3 font-semibold">Detalhes</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((x) => (
              <tr key={x.id}>
                <td className="whitespace-nowrap p-3 text-xs text-muted">{fmtDateTime(x.createdAt)}</td>
                <td className="p-3 font-medium text-fg">{x.action}</td>
                <td className="p-3 text-xs text-muted [overflow-wrap:anywhere]">{x.actorEmail ?? "sistema"}</td>
                <td className="p-3 text-xs text-muted [overflow-wrap:anywhere]">
                  {Object.entries(x.details)
                    .map(([k, v]) => `${k}: ${typeof v === "object" ? JSON.stringify(v) : String(v)}`)
                    .join(" · ")}
                  {x.target ? ` · aluna: ${x.target.slice(0, 8)}…` : ""}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length === 50 ? (
        <Link href={qs({ antes: String(rows[rows.length - 1].id) })} className="inline-flex min-h-10 items-center text-sm font-semibold text-accent hover:underline">
          Mais antigos →
        </Link>
      ) : null}
    </div>
  );
}
