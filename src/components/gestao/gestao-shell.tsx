"use client";

/**
 * Moldura da Gestão REAL (D192), no visual do painel demonstrativo: barra lateral no desktop e menu em painel no
 * celular. Só as áreas que o papel REAL permite (filtradas no servidor). Sem perfil simulado.
 */
import { useLayoutEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  GalleryHorizontal,
  BellRing,
  ArrowLeft,
  BookOpenCheck,
  ClipboardCheck,
  Clapperboard,
  LayoutDashboard,
  Map,
  Menu,
  MessagesSquare,
  Package,
  Radio,
  ScrollText,
  ShieldCheck,
  Sparkles,
  Users,
  LifeBuoy,
  type LucideIcon,
} from "lucide-react";
import { Sheet } from "@/components/ui/sheet";
import { cn } from "@/lib/cn";
import type { GestaoIcon, GestaoNavItem } from "@/lib/admin/gestao-nav";

const ICONS: Record<GestaoIcon, LucideIcon> = {
  overview: LayoutDashboard,
  students: Users,
  courses: BookOpenCheck,
  products: Package,
  virals: Clapperboard,
  scripts: Sparkles,
  journey: Map,
  review: ClipboardCheck,
  lives: Radio,
  community: MessagesSquare,
  support: LifeBuoy,
  audit: ScrollText,
  banners: GalleryHorizontal,
  notifications: BellRing,
};

const isActive = (path: string, href: string) => (href === "/gestao" ? path === href : path === href || path.startsWith(`${href}/`));

function NavList({ items, pending, onNavigate }: { items: GestaoNavItem[]; pending: number; onNavigate?: () => void }) {
  const path = usePathname();
  return (
    <nav aria-label="Painel de gestão" className="space-y-6">
      <ul className="space-y-1">
        {items.map((item) => {
          const active = isActive(path, item.href) || (item.href === "/gestao/jornada" && path.startsWith("/gestao/metodologia"));
          const Icon = ICONS[item.icon];
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className={cn("flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors", active ? "bg-brand text-paper" : "text-fg hover:bg-blush")}
              >
                <Icon aria-hidden className="size-4 shrink-0" />
                <span className="flex-1">{item.label}</span>
                {item.icon === "review" && pending > 0 ? (
                  <span className={cn("grid h-5 min-w-5 place-items-center rounded-full px-1 text-[0.7rem] font-semibold", active ? "bg-paper/25 text-paper" : "bg-brand text-paper")}>
                    {pending}
                    <span className="sr-only"> itens aguardando revisão</span>
                  </span>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
      <Link href="/inicio" onClick={onNavigate} className="flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-medium text-muted hover:bg-blush hover:text-fg">
        <ArrowLeft aria-hidden className="size-4" />
        Voltar ao app das alunas
      </Link>
    </nav>
  );
}

export function GestaoShell({ items, roleLabel, pending, children }: { items: GestaoNavItem[]; roleLabel: string; pending: number; children: React.ReactNode }) {
  const [menu, setMenu] = useState(false);
  useLayoutEffect(() => () => setMenu(false), []);
  return (
    <div className="min-h-dvh bg-canvas">
      <div role="note" className="flex items-center justify-center gap-2 bg-player px-4 py-2 text-center text-xs text-paper/90">
        <ShieldCheck aria-hidden className="size-3.5 shrink-0" />
        <span>
          <strong className="font-semibold text-paper">Operação real.</strong> O que for publicado aparece para as alunas; cada alteração e cada consulta a dados de alunas fica registrada.
        </span>
      </div>

      <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-line bg-surface/95 px-4 py-2.5 backdrop-blur lg:hidden">
        <button type="button" onClick={() => setMenu(true)} aria-haspopup="dialog" className="grid size-11 place-items-center rounded-full border border-line bg-card text-fg" aria-label="Abrir menu do painel">
          <Menu aria-hidden className="size-5" />
        </button>
        <div className="min-w-0 flex-1">
          <p className="truncate font-serif text-lg font-semibold leading-tight text-fg">Gestão MVF</p>
          <p className="truncate text-xs text-muted">Seu papel: {roleLabel}</p>
        </div>
      </header>

      <div className="mx-auto flex max-w-[1400px]">
        <aside className="sticky top-0 hidden h-dvh w-72 shrink-0 flex-col gap-6 overflow-y-auto border-r border-line bg-surface p-5 lg:flex">
          <div>
            <p className="font-serif text-xl font-semibold text-fg">Gestão MVF</p>
            <p className="text-xs text-muted">Seu papel: {roleLabel}</p>
          </div>
          <NavList items={items} pending={pending} />
        </aside>
        <main className="min-w-0 flex-1 px-4 py-5 sm:px-6 lg:px-10 lg:py-8">{children}</main>
      </div>

      {menu ? (
        <Sheet title="Gestão MVF" eyebrow={`Seu papel: ${roleLabel}`} onClose={() => setMenu(false)}>
          <NavList items={items} pending={pending} onNavigate={() => setMenu(false)} />
        </Sheet>
      ) : null}
    </div>
  );
}
