import { BRAND } from "@/config/brand";
import { LegalLinks } from "@/components/legal/legal-links";
import { cn } from "@/lib/cn";

/** Moldura das telas públicas (login, link enviado, acesso indisponível). */
export function PublicShell({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    // Identidade escura da Dani (D184): fundo --bg, marca no quadrado --brand, cartão --surface. Mesma estrutura.
    <main className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-canvas px-4 py-10">
      <div className={cn("relative w-full max-w-md", className)}>
        <div className="mb-6 flex items-center justify-center gap-2.5">
          <span
            aria-hidden
            className="grid size-11 place-items-center rounded-lg bg-brand font-serif text-base font-bold text-paper"
          >
            {BRAND.shortName}
          </span>
          <span className="leading-tight">
            <span className="block font-serif text-lg font-semibold text-fg">{BRAND.appName}</span>
            <span className="block text-xs text-muted">{BRAND.tagline}</span>
          </span>
        </div>
        <section className="rounded-2xl border border-line bg-card p-6 text-fg sm:p-8">{children}</section>
        <LegalLinks />
      </div>
    </main>
  );
}
