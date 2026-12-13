import "server-only";
/**
 * Portão do Estúdio IA NO SERVIDOR (D193): página, Actions, Marketplace e Vídeos Virais usam a MESMA decisão.
 * Conta real = sessão + acesso ativo (`getViewer`, `my_access`); nunca lista individual de alunas.
 */
import { cache } from "react";
import { getViewer } from "@/lib/auth/viewer";
import { canPreviewModules, readConfig } from "@/lib/config/env";
import { decideStudio, readStudioRelease, type StudioScope } from "./gate";

export type StudioAccess = { kind: "demo"; scope: StudioScope } | { kind: "member"; userId: string; scope: StudioScope };

export const studioAccess = cache(async (): Promise<StudioAccess | null> => {
  const viewer = await getViewer();
  if (viewer.kind === "demo") return { kind: "demo", scope: "completo" };
  if (viewer.kind !== "member") return null;
  const d = decideStudio({ kind: "member", preview: canPreviewModules(readConfig(), viewer.email) }, readStudioRelease());
  return d ? { kind: "member", userId: viewer.userId, scope: d.scope } : null;
});
