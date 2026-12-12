"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { PRIMARY_NAV } from "@/config/navigation";
import { destinationForPath, navHrefFor } from "@/lib/navigation/destinations";
import { useScalePresence } from "@/components/plano-scale/scale-presence";
import { scrollTopIfSamePath } from "@/components/layout/scroll-reset";
import { NavIcon } from "@/components/layout/nav-icon";

/**
 * Menu inferior da Dani (§1.3 e `.tabs`/`.tab` de design-escuro.css) com as SETE abas da D190 — Início,
 * Plano, Aulas, Estúdio IA, Produtos, Vídeos Virais, Perfil —, fundo --surface com borda superior --line,
 * ícone de 22 px numa pílula (fundo --brand-soft na aba atual) e rótulo 11 px (10 px abaixo de 400 px;
 * `.tabs-7` em globals.css distribui sete colunas sem rolagem horizontal). No celular real ocupa a
 * largura toda (sem moldura); a área segura do aparelho entra no padding inferior.
 * Celular e tablet (< 1024 px). A aba continua ativa nas subpáginas (ex.: /ranking → Perfil).
 */
export function BottomNav({ scalePlan = false }: { /** Plano MVF SCALE autorizado no servidor (só desenvolvimento). */ scalePlan?: boolean }) {
  const pathname = usePathname();
  const scalePresent = useScalePresence();
  const activeId = destinationForPath(pathname)?.id;

  return (
    <div className="dani fixed inset-x-0 bottom-0 z-40 lg:hidden">
      <nav aria-label="Menu do app" className="tabs tabs-7 pb-[calc(10px+env(safe-area-inset-bottom))]">
        {PRIMARY_NAV.map((item) => {
          const href = navHrefFor(item, { scaleEnabled: scalePlan, scalePresent });
          return (
            <Link
              key={item.id}
              href={href}
              aria-current={item.id === activeId ? "page" : undefined}
              data-nav={item.id}
              onClick={() => scrollTopIfSamePath(pathname, href)}
              aria-label={item.a11yLabel === item.label ? undefined : item.a11yLabel}
              className="tab"
            >
              <span className="ico">
                <NavIcon icon={item.icon} />
              </span>
              {item.compactLabel ? (
                <>
                  <span className="min-[400px]:hidden">{item.compactLabel}</span>
                  <span className="hidden min-[400px]:inline">{item.label}</span>
                </>
              ) : (
                item.label
              )}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
