import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import type { Permission } from "@/lib/auth/permissions";

const LINKS: { href: string; label: string; permission: Permission }[] = [
  { href: "/gestao/alunas", label: "Alunas (MVF SCALE)", permission: "students:read" },
  { href: "/gestao/atendimentos", label: "Atendimentos da Nina", permission: "support:history" },
];

/**
 * Moldura da Gestão na OPERAÇÃO REAL. Sem estado de demonstração; só links que o papel permite
 * (a permissão é conferida de novo em cada tela e no banco). Aviso fixo de leitura auditada.
 */
export function RealGestaoShell({ permissions, children }: { permissions: Permission[]; children: React.ReactNode }) {
  const links = LINKS.filter((l) => permissions.includes(l.permission));
  return (
    <div className="min-h-dvh bg-canvas">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3 sm:px-6">
          <Link href="/gestao" className="font-serif text-lg font-semibold text-fg">
            Gestão
          </Link>
          <nav aria-label="Gestão" className="flex min-w-0 flex-wrap gap-1">
            {links.map((l) => (
              <Link key={l.href} href={l.href} className="inline-flex min-h-11 items-center rounded-full px-3 text-sm font-medium text-fg hover:bg-blush">
                {l.label}
              </Link>
            ))}
          </nav>
          <Link href="/inicio" className="ml-auto inline-flex min-h-11 items-center text-sm font-medium text-accent hover:underline">
            Voltar ao app
          </Link>
        </div>
        <p className="mx-auto flex max-w-6xl items-center gap-1.5 px-4 pb-2 text-xs text-muted sm:px-6">
          <ShieldCheck aria-hidden className="size-3.5 text-accent" />
          Operação real: cada consulta a dados de alunas fica registrada.
        </p>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">{children}</main>
    </div>
  );
}
