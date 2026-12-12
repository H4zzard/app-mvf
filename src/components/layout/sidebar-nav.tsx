"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { PRIMARY_NAV } from "@/config/navigation";
import { destinationForPath, navHrefFor } from "@/lib/navigation/destinations";
import { useScalePresence } from "@/components/plano-scale/scale-presence";
import { scrollTopIfSamePath } from "@/components/layout/scroll-reset";
import { NavIcon } from "@/components/layout/nav-icon";
import { cn } from "@/lib/cn";

/**
 * Lateral do desktop (≥ 1024 px): as MESMAS sete abas do menu inferior (D190). A Dani não desenhou
 * desktop: a estrutura da lateral continua a de antes, com a identidade dela — superfície --surface,
 * ícones do protótipo e aba atual como no `.tab[aria-current]` (texto --accent-text, pílula --brand-soft).
 */
export function SidebarNav({
  collapsed = false,
  scalePlan = false,
}: {
  /** Modo trilho: apenas ícones. */ collapsed?: boolean;
  /** Plano MVF SCALE autorizado no servidor (só desenvolvimento). */ scalePlan?: boolean;
}) {
  const pathname = usePathname();
  const scalePresent = useScalePresence();
  const activeId = destinationForPath(pathname)?.id;

  return (
    <nav aria-label="Menu do app">
      <ul className="flex flex-col gap-0.5">
        {PRIMARY_NAV.map((item) => {
          const active = item.id === activeId;
          const href = navHrefFor(item, { scaleEnabled: scalePlan, scalePresent });
          return (
            <li key={item.id}>
              <Link
                href={href}
                aria-label={collapsed ? item.a11yLabel : undefined}
                aria-current={active ? "page" : undefined}
                title={collapsed ? item.a11yLabel : undefined}
                data-nav={item.id}
                onClick={() => scrollTopIfSamePath(pathname, href)}
                className={cn(
                  "flex min-h-11 items-center gap-3 rounded-xl px-2 text-sm font-semibold transition-colors",
                  collapsed && "justify-center px-0",
                  active ? "text-accent" : "text-muted hover:text-fg",
                )}
              >
                <span className={cn("grid h-7 w-11 shrink-0 place-items-center rounded-[14px]", active && "bg-blush")}>
                  <NavIcon icon={item.icon} />
                </span>
                {collapsed ? null : <span className="min-w-0 flex-1 truncate">{item.fullLabel}</span>}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
