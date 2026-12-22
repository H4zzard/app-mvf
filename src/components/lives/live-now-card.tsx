import { Suspense } from "react";
import Link from "next/link";
import { ChevronRight, Radio } from "lucide-react";
import { getViewer } from "@/lib/auth/viewer";
import { liveNow } from "@/lib/lives/rules";
import { publishedLivesConfig } from "@/lib/lives/server";
import { LiveNowBadge } from "@/components/lives/live-thumb";
import { cn } from "@/lib/cn";

/**
 * Aviso “live acontecendo agora” no Início (D202): aparece para TODAS as contas reais enquanto a equipe deixa uma live
 * como “Ao vivo agora” na Gestão. Leva à aba Lives da Tribo (lá o servidor decide quem entra). Nenhum link de live aqui.
 */
export function LiveNowCard({ className }: { className?: string }) {
  return (
    <Suspense fallback={null}>
      <Card className={className} />
    </Suspense>
  );
}

async function Card({ className }: { className?: string }) {
  const viewer = await getViewer();
  if (viewer.kind !== "member") return null;
  const config = await publishedLivesConfig();
  const now = config ? liveNow(config) : null;
  if (!now) return null;
  return (
    <Link
      href="/comunidade?canal=lives"
      className={cn("flex items-center gap-3 rounded-2xl border border-brand bg-card p-4 shadow-card transition-colors hover:bg-blush/30 sm:p-5", className)}
    >
      <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-xl bg-brand text-paper">
        <Radio className="size-5" />
      </span>
      <span className="min-w-0 flex-1">
        <LiveNowBadge />
        <span className="mt-1 block truncate font-semibold text-fg">{now.title}</span>
        <span className="block text-sm text-muted">Toque para ver a live na Tribo.</span>
      </span>
      <ChevronRight aria-hidden className="size-5 shrink-0 text-muted" />
    </Link>
  );
}
