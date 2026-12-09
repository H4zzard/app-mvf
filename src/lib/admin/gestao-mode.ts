import "server-only";
import { notFound } from "next/navigation";
import { getViewer } from "@/lib/auth/viewer";
import { can } from "@/lib/auth/permissions";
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
