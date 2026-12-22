import { Suspense } from "react";
import Link from "next/link";
import { ChevronRight, Megaphone } from "lucide-react";
import { TURMA_LABEL } from "@/config/turmas";
import { announcementChannelFor } from "@/lib/comunidade/rules";
import { communityFeed, communityMe } from "@/lib/comunidade/server";
import { cn } from "@/lib/cn";

const fmt = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit" });

/**
 * Atalho para os avisos da turma da aluna (D201) no Início e na Central de ajuda: abre a aba de avisos da Comunidade
 * (MVF ou SCALE, decidido no banco). Mostra o último aviso, se houver. Sem turma, sem comunidade ativa ou equipe:
 * nada aparece.
 */
export function TurmaAvisosCard({ className }: { className?: string }) {
  return (
    <Suspense fallback={null}>
      <Card className={className} />
    </Suspense>
  );
}

async function Card({ className }: { className?: string }) {
  const me = await communityMe();
  if (!me.ok || me.me.staff) return null;
  const channel = announcementChannelFor(me.me.turma);
  if (!channel || !me.me.turma) return null;
  const feed = await communityFeed(channel, null, 1);
  const last = feed.ok ? feed.messages.at(-1) : undefined;
  return (
    <Link
      href={`/comunidade?canal=${channel}`}
      className={cn("flex items-center gap-3 rounded-2xl border border-brand/40 bg-card p-4 shadow-card transition-colors hover:border-brand hover:bg-blush/30 sm:p-5", className)}
    >
      <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-xl bg-brand text-paper">
        <Megaphone className="size-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold text-fg">Avisos da turma {TURMA_LABEL[me.me.turma]}</span>
        <span className="mt-0.5 block truncate text-sm text-muted">
          {last ? `${fmt.format(new Date(last.createdAt))} · ${last.body.replace(/\s+/g, " ")}` : "Os avisos oficiais da equipe ficam na Comunidade."}
        </span>
      </span>
      <ChevronRight aria-hidden className="size-5 shrink-0 text-muted" />
    </Link>
  );
}
