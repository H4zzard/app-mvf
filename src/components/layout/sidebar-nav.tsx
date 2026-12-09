"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { PRIMARY_NAV } from "@/config/navigation";
import { destinationForPath, navHrefFor } from "@/lib/navigation/destinations";
import { useScalePresence } from "@/components/plano-scale/scale-presence";
import { scrollTopIfSamePath } from "@/components/layout/scroll-reset";
import { cn } from "@/lib/cn";

/**
 * Lateral do desktop (≥ 1024 px): os MESMOS sete destinos da barra inferior,
 * com os nomes completos. Páginas secundárias (Virais, Ranking, Suporte…) são
 * acessadas dentro do destino dono, que fica ativo nas subpáginas.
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
    <nav aria-label="Navegação principal">
      <ul className="flex flex-col gap-0.5">
        {PRIMARY_NAV.map((item) => {
          const active = item.id === activeId;
          const Icon = item.icon;
          return (
            <li key={item.id}>
              <Link
                href={navHrefFor(item, { scaleEnabled: scalePlan, scalePresent })}
                aria-label={item.a11yLabel}
                aria-current={active ? "page" : undefined}
                title={collapsed ? item.a11yLabel : undefined}
                data-nav={item.id}
                onClick={() => scrollTopIfSamePath(pathname, navHrefFor(item, { scaleEnabled: scalePlan, scalePresent }))}
                className={cn(
                  "group relative flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm transition-colors",
                  collapsed && "justify-center px-0",
                  active ? "bg-wine-soft font-semibold text-on-wine" : "text-on-wine-muted hover:bg-wine-soft/60 hover:text-on-wine",
                )}
              >
                <span
                  aria-hidden
                  className={cn("absolute inset-y-2 left-0 w-[3px] rounded-r-sm bg-accent", active ? "opacity-100" : "opacity-0")}
                />
                <Icon aria-hidden className={cn("size-[18px] shrink-0", active ? "text-accent" : "text-on-wine-muted group-hover:text-on-wine")} />
                {collapsed ? null : (
                  <span aria-hidden className="min-w-0 flex-1 truncate">
                    {item.fullLabel}
                    {item.id === "tribo" ? <span className="font-normal text-on-wine-muted"> · Comunidade</span> : null}
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
