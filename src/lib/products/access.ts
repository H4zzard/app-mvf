import "server-only";
import { getViewer } from "@/lib/auth/viewer";
import { studioAccess } from "@/lib/studio-ai/access";
import type { ProductScope } from "./index.ts";
import { communityMe } from "@/lib/comunidade/server";
import { numiOfferFor, type NumiOffer } from "@/config/numi-desconto";

export interface MarketplaceAccess {
  scope: ProductScope;
  /** Estúdio IA liberado para esta conta (mesma decisão da página do Estúdio: `studioAccess`, D193). */
  studioAvailable: boolean;
  /** Conta real: o Estúdio só aceita produto oficial APROVADO (mesmo com a prévia, que mostra exemplos aqui). */
  studioOfficialOnly: boolean;
  /** Link de compra NUMI com desconto DA TURMA desta conta (D204). Só o da própria turma vai ao navegador. */
  numiOffer: NumiOffer;
}

/**
 * Quem vê o quê no Marketplace — decidido NO SERVIDOR a cada requisição.
 * - demo local: catálogo completo (demonstrativos rotulados) + Estúdio;
 * - aluna com acesso ativo: só produtos oficiais APROVADOS; Estúdio conforme `MVF_ESTUDIO` (padrão: liberado);
 * - link NUMI com desconto: turma lida no banco com a sessão da pessoa (falha = link de aluna, nunca o do SCALE);
 * - qualquer outro caso: null (a tela mostra “Em breve”, falha fechada).
 */
export async function marketplaceAccess(): Promise<MarketplaceAccess | null> {
  const viewer = await getViewer();
  if (viewer.kind === "demo") return { scope: "completo", studioAvailable: true, studioOfficialOnly: false, numiOffer: numiOfferFor(null) };
  if (viewer.kind !== "member") return null;
  const [studio, me] = await Promise.all([studioAccess(), communityMe().catch(() => null)]);
  return { scope: "publicado", studioAvailable: studio !== null, studioOfficialOnly: true, numiOffer: numiOfferFor(me?.ok ? me.me : null) };
}
