import { Suspense } from "react";
import { ExternalLink, Megaphone } from "lucide-react";
import { buttonClasses } from "@/components/ui/button";
import { announcementGroupForViewer } from "@/lib/ajuda/grupos-server";
import { cn } from "@/lib/cn";

/** Convite para o grupo de avisos do produto da aluna (D200). Sem grupo para ela, nada aparece. */
export function AnnouncementGroupCard({ className }: { className?: string }) {
  return (
    <Suspense fallback={null}>
      <Card className={className} />
    </Suspense>
  );
}

async function Card({ className }: { className?: string }) {
  const group = await announcementGroupForViewer();
  if (!group) return null;
  return (
    <section
      aria-labelledby="grupo-avisos-titulo"
      className={cn("flex flex-col gap-3 rounded-2xl border border-brand/40 bg-card p-4 shadow-card sm:flex-row sm:items-center sm:p-5", className)}
    >
      <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-xl bg-brand text-paper">
        <Megaphone className="size-5" />
      </span>
      <div className="min-w-0 flex-1">
        <h2 id="grupo-avisos-titulo" className="font-semibold text-fg">
          Entre no {group.label}
        </h2>
        <p className="mt-0.5 text-sm text-muted">Receba por lá os avisos oficiais da equipe MVF. O grupo abre no WhatsApp.</p>
      </div>
      <a
        href={group.url}
        target="_blank"
        rel="noopener noreferrer"
        className={buttonClasses("primary", "md", "w-full shrink-0 sm:w-auto")}
        aria-label={`Entrar no ${group.label} (abre o WhatsApp em nova aba)`}
      >
        Entrar no grupo
        <ExternalLink aria-hidden className="size-4" />
      </a>
    </section>
  );
}
