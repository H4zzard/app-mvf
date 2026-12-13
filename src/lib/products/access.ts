import "server-only";
import { getViewer } from "@/lib/auth/viewer";
import { canPreviewModules, readConfig } from "@/lib/config/env";
import { studioAccess } from "@/lib/studio-ai/access";
import type { ProductScope } from "./index.ts";

export interface MarketplaceAccess {
  scope: ProductScope;
  /** Estúdio IA liberado para esta conta (mesma decisão da página do Estúdio: `studioAccess`, D193). */
  studioAvailable: boolean;
  /** Conta real: o Estúdio só aceita produto oficial APROVADO (mesmo com a prévia, que mostra exemplos aqui). */
  studioOfficialOnly: boolean;
}

/**
 * Quem vê o quê no Marketplace — decidido NO SERVIDOR a cada requisição.
 * - demo local / prévia autorizada: catálogo completo (demonstrativos rotulados) + Estúdio;
 * - aluna com acesso ativo: só produtos oficiais APROVADOS; Estúdio conforme `MVF_ESTUDIO` (padrão: liberado);
 * - qualquer outro caso: null (a tela mostra “Em breve”, falha fechada).
 */
export async function marketplaceAccess(): Promise<MarketplaceAccess | null> {
  const viewer = await getViewer();
  if (viewer.kind === "demo") return { scope: "completo", studioAvailable: true, studioOfficialOnly: false };
  if (viewer.kind !== "member") return null;
  const preview = canPreviewModules(readConfig(), viewer.email);
  const studioAvailable = (await studioAccess()) !== null;
  return { scope: preview ? "completo" : "publicado", studioAvailable, studioOfficialOnly: true };
}
