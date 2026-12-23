import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { GestaoErrorNote } from "@/components/gestao/gestao-error";
import { fmtDateTime } from "@/components/gestao/fmt";
import { canManageStudents, listScaleStudents, turmasFor } from "@/lib/admin/gestao-server";
import { ManualAccountForm } from "@/components/gestao/manual-account-form";
import { TURMA_LABEL } from "@/config/turmas";
import { NAME_PENDING, ACCESS_STATE_LABEL, ACCOUNT_FILTERS, ROLE_LABELS, accessOrigins, parseListParams } from "@/lib/admin/gestao-real";

export const metadata: Metadata = { title: "Alunas" };

/**
 * Contas autorizadas (operação real, `students:read`; D182): compradoras, acesso manual, equipe, contas
 * de teste e quem já tem jornada SCALE, mesmo sem triagem. Busca por nome ou e-mail (completo ou parte)
 * em toda a base, com filtro; 20 por página. Sem respostas nem dados da equipe na lista; consulta auditada.
 */
export default function Page(props: PageProps<"/gestao/alunas">) {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Carregando…</p>}>
      <Content {...props} />
    </Suspense>
  );
}

/** Conteúdo: lê sessão/URL atrás de <Suspense> (Cache Components). */
async function Content({ searchParams }: PageProps<"/gestao/alunas">) {
  const { search, filter, page, offset } = parseListParams(await searchParams);
  const [r, canManage] = await Promise.all([listScaleStudents(search, filter, offset), canManageStudents()]);
  const turmas = r.ok ? await turmasFor(r.rows.map((row) => row.userId)) : {};
  const qs = (p: number, f: string = filter) =>
    `/gestao/alunas?${new URLSearchParams({ ...(search ? { q: search } : {}), ...(f !== "todas" ? { filtro: f } : {}), pagina: String(p) })}`;
  return (
    <div className="space-y-6">
      <PageHeader title="Alunas" description="Contas autorizadas: compradoras, acesso manual, equipe e contas de teste, com ou sem triagem. Abrir uma conta registra a consulta. Admin: “Gerenciar” muda papéis, turma, acesso e reenvia o link." />
      {canManage ? <ManualAccountForm /> : null}
      <form role="search" className="flex max-w-xl gap-2" action="/gestao/alunas">
        <label htmlFor="busca" className="sr-only">
          Buscar por nome ou e-mail
        </label>
        {filter !== "todas" ? <input type="hidden" name="filtro" value={filter} /> : null}
        <input
          id="busca"
          name="q"
          defaultValue={search}
          maxLength={80}
          placeholder="Nome, e-mail ou parte do e-mail"
          className="min-h-11 min-w-0 flex-1 rounded-xl border border-line-strong bg-card px-3 text-sm text-fg"
        />
        <button type="submit" className="min-h-11 rounded-full bg-brand px-5 text-sm font-semibold text-paper hover:bg-brand-hover">
          Buscar
        </button>
      </form>
      <nav aria-label="Filtrar contas" className="flex flex-wrap gap-2">
        {ACCOUNT_FILTERS.map((f) => (
          <Link
            key={f.id}
            href={qs(1, f.id)}
            aria-current={f.id === filter ? "page" : undefined}
            className={`inline-flex min-h-10 items-center rounded-full border px-4 text-sm font-semibold ${f.id === filter ? "border-brand bg-brand text-paper" : "border-line-strong text-accent hover:bg-surface"}`}
          >
            {f.label}
          </Link>
        ))}
      </nav>
      {!r.ok ? (
        <GestaoErrorNote error={r.error} />
      ) : r.rows.length === 0 ? (
        <p className="text-sm text-muted">{search ? "Nenhuma conta autorizada encontrada para esta busca." : filter !== "todas" ? "Nenhuma conta neste filtro." : "Nenhuma conta autorizada ainda."}</p>
      ) : (
        <Card className="overflow-hidden">
          <ul className="divide-y divide-line">
            {r.rows.map((row) => (
              <li key={row.userId} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <Link href={`/gestao/alunas/${row.userId}`} className="break-words font-semibold text-fg hover:underline">
                    {row.name ?? row.email}
                  </Link>
                  <p className="truncate text-sm text-muted">{row.name ? row.email : NAME_PENDING}</p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  {turmas[row.userId] ? <Badge tone="brand">Turma {TURMA_LABEL[turmas[row.userId]]}</Badge> : null}
                  {accessOrigins(row.access).map((o) => (
                    <Badge key={o}>{o}</Badge>
                  ))}
                  {row.access.roles.map((role) => (
                    <Badge key={role}>{ROLE_LABELS[role]}</Badge>
                  ))}
                  {row.access.state !== "ativo" ? <Badge>{ACCESS_STATE_LABEL[row.access.state]}</Badge> : null}
                  {row.access.testLabel ? <Badge>Conta de teste</Badge> : null}
                  <Badge>{row.triage === "entregue" ? "Triagem entregue" : row.triage === "rascunho" ? "Triagem em andamento" : "Triagem não iniciada"}</Badge>
                  {row.hasPlan ? <Badge>Com plano</Badge> : null}
                  {row.cohort ? <Badge>Grupo controlado</Badge> : null}
                </div>
                <p className="w-full text-xs text-muted sm:w-auto">{row.updatedAt ? `Atualizado ${fmtDateTime(row.updatedAt)}` : "Sem jornada SCALE"}</p>
                {canManage ? (
                  <Link href={`/gestao/alunas/${row.userId}#gerenciar`} className="inline-flex min-h-10 items-center rounded-full border border-line-strong px-3 text-xs font-semibold text-accent hover:bg-surface">
                    Gerenciar
                  </Link>
                ) : null}
              </li>
            ))}
          </ul>
        </Card>
      )}
      {r.ok && (page > 1 || r.hasMore) ? (
        <nav aria-label="Páginas" className="flex items-center gap-3 text-sm">
          {page > 1 ? (
            <Link href={qs(page - 1)} className="inline-flex min-h-11 items-center font-semibold text-accent hover:underline">
              Anterior
            </Link>
          ) : null}
          <span className="text-muted">Página {page}</span>
          {r.hasMore ? (
            <Link href={qs(page + 1)} className="inline-flex min-h-11 items-center font-semibold text-accent hover:underline">
              Próxima
            </Link>
          ) : null}
        </nav>
      ) : null}
    </div>
  );
}
