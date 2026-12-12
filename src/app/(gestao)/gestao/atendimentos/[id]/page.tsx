import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { ArrowLeft, Download } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { GestaoErrorNote } from "@/components/gestao/gestao-error";
import { fmtDateTime } from "@/components/gestao/fmt";
import { getNinaConversation } from "@/lib/admin/gestao-server";

export const metadata: Metadata = { title: "Atendimento" };

/** Mensagens de um atendimento (autor, texto, hora). TXT só de atendimento encerrado, pela rota auditada. */
export default function Page(props: PageProps<"/gestao/atendimentos/[id]">) {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Carregando…</p>}>
      <Content {...props} />
    </Suspense>
  );
}

/** Conteúdo: lê sessão/URL atrás de <Suspense> (Cache Components). */
async function Content({ params }: PageProps<"/gestao/atendimentos/[id]">) {
  const { id } = await params;
  const r = await getNinaConversation(id);
  const back = (
    <Link href="/gestao/atendimentos" className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-accent hover:underline">
      <ArrowLeft aria-hidden className="size-4" />
      Atendimentos
    </Link>
  );
  if (!r.ok) {
    return (
      <div className="space-y-4">
        {back}
        <GestaoErrorNote error={r.error} />
      </div>
    );
  }
  const closed = r.conversation.status === "closed";
  return (
    <div className="space-y-6">
      {back}
      <PageHeader
        title={`Atendimento ${id.slice(0, 8)}`}
        description={`Início ${fmtDateTime(r.conversation.startedAt)}${r.conversation.closedAt ? ` · encerrado ${fmtDateTime(r.conversation.closedAt)}` : ""}`}
        actions={
          closed ? (
            <a href={`/api/admin/suporte/${id}/transcricao`} className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-line-strong px-4 text-sm font-semibold text-accent hover:bg-blush">
              <Download aria-hidden className="size-4" />
              Baixar TXT
            </a>
          ) : null
        }
      />
      {!closed ? <p className="text-sm text-muted">O TXT fica disponível depois que o atendimento é encerrado.</p> : null}
      <Card className="p-4 sm:p-5">
        <ol className="space-y-4">
          {r.messages.map((m, i) => (
            <li key={i} className="space-y-1">
              <p className="text-xs font-semibold text-muted">
                {m.author} · {fmtDateTime(m.at)}
              </p>
              <p className="whitespace-pre-wrap break-words text-sm text-fg">{m.text}</p>
            </li>
          ))}
        </ol>
      </Card>
    </div>
  );
}
