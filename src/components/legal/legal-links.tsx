import Link from "next/link";
import { LEGAL_PAGES } from "@/config/legal";
import { cn } from "@/lib/cn";

/** Links das páginas legais (rodapé das telas públicas e lista do Perfil). */
export function LegalLinks({ className }: { className?: string }) {
  return (
    <nav aria-label="Informações legais" className={cn("mt-6", className)}>
      <ul className="flex flex-wrap justify-center gap-x-1 gap-y-0">
        {LEGAL_PAGES.map((p) => (
          <li key={p.href}>
            <Link href={p.href} className="inline-flex min-h-11 items-center px-2 text-sm text-on-wine-muted underline-offset-4 hover:text-on-wine hover:underline">
              {p.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
