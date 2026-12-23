/**
 * Menu da Gestão REAL (D192): fonte única das 14 áreas e da permissão que cada uma exige. PURO.
 * O layout filtra pelo papel lido do banco; cada tela e cada função do banco conferem de novo.
 */
import type { Permission } from "../auth/permissions.ts";

export type GestaoIcon = "overview" | "students" | "courses" | "products" | "virals" | "scripts" | "journey" | "review" | "lives" | "community" | "support" | "audit" | "banners" | "notifications";

export interface GestaoNavItem {
  href: string;
  label: string;
  icon: GestaoIcon;
  permission: Permission;
}

export const GESTAO_NAV: readonly GestaoNavItem[] = [
  { href: "/gestao", label: "Visão geral", icon: "overview", permission: "admin:access" },
  { href: "/gestao/alunas", label: "Alunas", icon: "students", permission: "students:read" },
  { href: "/gestao/cursos", label: "Cursos e aulas", icon: "courses", permission: "content:edit" },
  { href: "/gestao/produtos", label: "Produtos NUMI", icon: "products", permission: "content:edit" },
  { href: "/gestao/virais", label: "Vídeos Virais", icon: "virals", permission: "content:edit" },
  { href: "/gestao/roteiros", label: "Roteiros e presets", icon: "scripts", permission: "content:edit" },
  { href: "/gestao/jornada", label: "Jornada da Dani", icon: "journey", permission: "content:edit" },
  { href: "/gestao/alteracoes", label: "Revisar e publicar", icon: "review", permission: "content:edit" },
  { href: "/gestao/lives", label: "Lives", icon: "lives", permission: "content:edit" },
  { href: "/gestao/banners", label: "Banners", icon: "banners", permission: "content:publish" },
  { href: "/gestao/notificacoes", label: "Notificações", icon: "notifications", permission: "notifications:send" },
  { href: "/gestao/comunidade", label: "Comunidade", icon: "community", permission: "community:moderate" },
  { href: "/gestao/atendimentos", label: "Atendimentos da Nina", icon: "support", permission: "support:history" },
  { href: "/gestao/auditoria", label: "Auditoria", icon: "audit", permission: "audit:read" },
];

/** Telas extras que pertencem a uma área (histórico SCALE fica dentro de “Jornada da Dani”). */
export const GESTAO_EXTRA_PATHS: readonly { href: string; permission: Permission }[] = [{ href: "/gestao/metodologia", permission: "content:edit" }];

export const navFor = (permissions: readonly Permission[]) => GESTAO_NAV.filter((i) => permissions.includes(i.permission));

/** Permissão exigida por um caminho da Gestão real (null = caminho desconhecido → 404). */
export function permissionForPath(pathname: string): Permission | null {
  if (pathname === "/gestao") return "admin:access";
  const all = [...GESTAO_NAV.filter((i) => i.href !== "/gestao"), ...GESTAO_EXTRA_PATHS];
  const hit = all.find((i) => pathname === i.href || pathname.startsWith(`${i.href}/`));
  return hit ? hit.permission : null;
}
