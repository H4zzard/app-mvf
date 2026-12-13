import Link from "next/link";
import { cn } from "@/lib/cn";

/** Abas de uma área da Gestão (por endereço: recarregar mantém a aba). */
export function AreaTabs({ base, tabs, current }: { base: string; tabs: { id: string; label: string }[]; current: string }) {
  return (
    <nav aria-label="Seções" className="mb-4 flex flex-wrap gap-2">
      {tabs.map((t, i) => (
        <Link
          key={t.id}
          href={i === 0 ? base : `${base}?aba=${t.id}`}
          aria-current={t.id === current ? "page" : undefined}
          className={cn("inline-flex min-h-10 items-center rounded-full border px-4 text-sm font-semibold", t.id === current ? "border-brand bg-brand text-paper" : "border-line-strong text-accent hover:bg-surface")}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
