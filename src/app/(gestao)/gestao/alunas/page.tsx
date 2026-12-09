import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { GestaoErrorNote } from "@/components/gestao/gestao-error";
import { fmtDateTime } from "@/components/gestao/fmt";
import { listScaleStudents } from "@/lib/admin/gestao-server";
import { parseListParams } from "@/lib/admin/gestao-real";

export const metadata: Metadata = { title: "Alunas" };

/**
 * Alunas com jornada MVF SCALE (operação real, `students:read`). Busca por e-mail ou nome, 20 por página.
 * Sem respostas nem dados pessoais da equipe na lista; cada consulta fica registrada no banco.
 */
export default async function Page({ searchParams }: PageProps<"/gestao/alunas">) {
  const { search, page, offset } = parseListParams(await searchParams);
  const r = await listScaleStudents(search, offset);
  const qs = (p: number) => `/gestao/alunas?${new URLSearchParams({ ...(search ? { q: search } : {}), pagina: String(p) })}`;
  return (
    <div className="space-y-6">
      <PageHeader title="Alunas (MVF SCALE)" description="Jornada de quem já começou o plano novo. Abrir uma aluna registra a consulta." />
      <form role="search" className="flex max-w-xl gap-2" action="/gestao/alunas">
        <label htmlFor="busca" className="sr-only">
          Buscar por e-mail ou nome
        </label>
        <input
          id="busca"
          name="q"
          defaultValue={search}
          maxLength={80}
          placeholder="E-mail ou nome"
          className="min-h-11 min-w-0 flex-1 rounded-xl border border-line-strong bg-card px-3 text-sm text-fg"
        />
        <button type="submit" className="min-h-11 rounded-full bg-brand px-5 text-sm font-semibold text-paper hover:bg-brand-hover">
          Buscar
        </button>
      </form>
      {!r.ok ? (
        <GestaoErrorNote error={r.error} />
      ) : r.rows.length === 0 ? (
        <p className="text-sm text-muted">{search ? "Nenhuma aluna encontrada para esta busca." : "Nenhuma aluna começou a jornada ainda."}</p>
      ) : (
        <Card className="overflow-hidden">
          <ul className="divide-y divide-line">
            {r.rows.map((row) => (
              <li key={row.userId} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <Link href={`/gestao/alunas/${row.userId}`} className="font-semibold text-fg hover:underline">
                    {row.name}
                  </Link>
                  <p className="truncate text-sm text-muted">{row.email}</p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <Badge>{row.triage === "entregue" ? "Triagem entregue" : row.triage === "rascunho" ? "Triagem em andamento" : "Sem triagem"}</Badge>
                  {row.hasPlan ? <Badge>Com plano</Badge> : null}
                  {!row.hasAccess ? <Badge>Sem acesso ativo</Badge> : null}
                  {row.cohort ? <Badge>Grupo controlado</Badge> : null}
                </div>
                <p className="w-full text-xs text-muted sm:w-auto">Atualizado {fmtDateTime(row.updatedAt)}</p>
              </li>
            ))}
          </ul>
        </Card>
      )}
      {r.ok && (page > 1 || r.hasMore) ? (
        <nav aria-label="Páginas" className="flex items-center gap-3 text-sm">
          {page > 1 ? (
            <Link href={qs(page - 1)} className="inline-flex min-h-11 items-center font-semibold text-brand hover:underline">
              Anterior
            </Link>
          ) : null}
          <span className="text-muted">Página {page}</span>
          {r.hasMore ? (
            <Link href={qs(page + 1)} className="inline-flex min-h-11 items-center font-semibold text-brand hover:underline">
              Próxima
            </Link>
          ) : null}
        </nav>
      ) : null}
    </div>
  );
}
