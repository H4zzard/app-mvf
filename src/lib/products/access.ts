import "server-only";
import { getViewer } from "@/lib/auth/viewer";
import { canPreviewModules, readConfig } from "@/lib/config/env";
import type { ProductScope } from "./index.ts";

export interface MarketplaceAccess {
  scope: ProductScope;
  /** O Estúdio IA só existe na demo e na prévia autorizada (mesma regra do DemoModule). */
  studioAvailable: boolean;
}

/**
 * Quem vê o quê no Marketplace — decidido NO SERVIDOR a cada requisição.
 * - demo local / prévia autorizada: catálogo completo (demonstrativos rotulados) + Estúdio;
 * - aluna com acesso ativo: só produtos oficiais APROVADOS; Estúdio “em breve”;
 * - qualquer outro caso: null (a tela mostra “Em breve”, falha fechada).
 */
export async function marketplaceAccess(): Promise<MarketplaceAccess | null> {
  const viewer = await getViewer();
  if (viewer.kind === "demo") return { scope: "completo", studioAvailable: true };
  if (viewer.kind !== "member") return null;
  const preview = canPreviewModules(readConfig(), viewer.email);
  return preview ? { scope: "completo", studioAvailable: true } : { scope: "publicado", studioAvailable: false };
}
