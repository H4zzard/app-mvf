import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { GestaoErrorNote } from "@/components/gestao/gestao-error";
import { fmtDateTime } from "@/components/gestao/fmt";
import { listNinaConversations } from "@/lib/admin/gestao-server";

export const metadata: Metadata = { title: "Atendimentos da Nina" };

const STATUS = ["open", "closing", "closed"] as const;
const STATUS_LABEL: Record<string, string> = { open: "Em andamento", closing: "Encerrando", closed: "Encerrado" };

/** Histórico da Nina (operação real, `support:history`). Sem dados técnicos; leitura registrada no banco. */
export default function Page(props: PageProps<"/gestao/atendimentos">) {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Carregando…</p>}>
      <Content {...props} />
    </Suspense>
  );
}

/** Conteúdo: lê sessão/URL atrás de <Suspense> (Cache Components). */
async function Content({ searchParams }: PageProps<"/gestao/atendimentos">) {
  const sp = await searchParams;
  const rawStatus = typeof sp.status === "string" ? sp.status : "";
  const status = (STATUS as readonly string[]).includes(rawStatus) ? rawStatus : null;
  const rawId = typeof sp.id === "string" ? sp.id.trim().toLowerCase() : "";
  const idPrefix = /^[0-9a-f-]{4,36}$/.test(rawId) ? rawId : null;
  const handoffOnly = sp.pedido === "1";
  const r = await listNinaConversations({ status, idPrefix, handoffOnly });
  return (
    <div className="space-y-6">
      <PageHeader title="Atendimentos da Nina" description="Até 50 mais recentes. Abrir um atendimento registra a consulta." />
      <form className="flex flex-wrap items-end gap-3" action="/gestao/atendimentos">
        <div className="flex flex-col gap-1">
          <label htmlFor="f-status" className="text-xs font-semibold text-muted">
            Situação
          </label>
          <select id="f-status" name="status" defaultValue={status ?? ""} className="min-h-11 rounded-xl border border-line-strong bg-card px-3 text-sm text-fg">
            <option value="">Todas</option>
            {STATUS.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABEL[s]}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="f-id" className="text-xs font-semibold text-muted">
            Código (início)
          </label>
          <input id="f-id" name="id" defaultValue={idPrefix ?? ""} maxLength={36} className="min-h-11 w-44 rounded-xl border border-line-strong bg-card px-3 text-sm text-fg" />
        </div>
        <label className="flex min-h-11 items-center gap-2 text-sm text-fg">
          <input type="checkbox" name="pedido" value="1" defaultChecked={handoffOnly} className="size-5 accent-brand" />
          Só com pedido de atendimento humano
        </label>
        <button type="submit" className="min-h-11 rounded-full bg-brand px-5 text-sm font-semibold text-paper hover:bg-brand-hover">
          Filtrar
        </button>
      </form>
      {!r.ok ? (
        <GestaoErrorNote error={r.error} />
      ) : r.rows.length === 0 ? (
        <p className="text-sm text-muted">Nenhum atendimento com estes filtros.</p>
      ) : (
        <Card className="overflow-hidden">
          <ul className="divide-y divide-line">
            {r.rows.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3">
                <Link href={`/gestao/atendimentos/${c.id}`} className="font-mono text-sm font-semibold text-fg hover:underline">
                  {c.id.slice(0, 8)}
                </Link>
                <Badge>{STATUS_LABEL[c.status] ?? c.status}</Badge>
                {c.handoff ? <Badge>Pediu atendimento humano</Badge> : null}
                <span className="text-sm text-muted">{c.messages} mensagens</span>
                <span className="ml-auto text-xs text-muted">{fmtDateTime(c.startedAt)}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
