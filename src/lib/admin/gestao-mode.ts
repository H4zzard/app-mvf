import "server-only";
import { notFound } from "next/navigation";
import { getViewer } from "@/lib/auth/viewer";
import { can, type Permission } from "@/lib/auth/permissions";
import { readConfig } from "@/lib/config/env";
import type { UserRole } from "@/types";
import { adminDemoAllowed, gestaoRealAllowed } from "./access.ts";

/** Modo do `/gestao` nesta requisição: demonstrativo local, operação real (equipe) ou nenhum (404). */
export type GestaoMode = { kind: "demo" } | { kind: "real"; roles: UserRole[] };

export async function gestaoMode(): Promise<GestaoMode | null> {
  const config = readConfig();
  const viewer = await getViewer();
  if (viewer.kind === "demo" && adminDemoAllowed(config)) return { kind: "demo" };
  if (gestaoRealAllowed(config) && viewer.kind === "member" && can(viewer.roles, "admin:access")) return { kind: "real", roles: viewer.roles };
  return null;
}

/** Ferramentas demonstrativas (editam em memória): nunca existem na operação real. */
export async function requireDemoGestao(): Promise<void> {
  const mode = await gestaoMode();
  if (mode?.kind !== "demo") notFound();
}

/**
 * Acesso a uma área da Gestão (D192): demo local, operação real COM a permissão, ou sem permissão.
 * Sem modo nenhum → 404. A tela usa isto; o banco confere o papel de novo em cada leitura/escrita.
 */
export type AreaAccess = { kind: "demo" } | { kind: "real"; roles: UserRole[] } | { kind: "forbidden" };

export async function areaAccess(permission: Permission): Promise<AreaAccess> {
  const mode = await gestaoMode();
  if (!mode) notFound();
  if (mode.kind === "demo") return mode;
  return can(mode.roles, permission) ? mode : { kind: "forbidden" };
}
