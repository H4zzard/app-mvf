/**
 * Grupos de avisos (D200): assim que a aluna entra, o Início e a Central de ajuda mostram o convite para o grupo de
 * avisos do produto que ela comprou (MVF ou MVF SCALE). Módulo PURO, lido pelo servidor e pelos testes.
 *
 * Preencha SÓ com dados do operador:
 * - `url`: convite oficial (https, WhatsApp: `chat.whatsapp.com/...` ou `wa.me/...`). `null` = grupo não aparece.
 * - `productIds`: IDs dos produtos da Kiwify que dão direito a esse grupo (os mesmos de KIWIFY_ALLOWED_PRODUCT_IDS).
 * - `MANUAL_ACCESS_GROUP`: grupo das contas liberadas à mão (sem compra na Kiwify, ex.: equipe). `null` = nenhum.
 * O link do grupo não é segredo (quem tem acesso vê na tela), mas só aparece para quem tem acesso ativo.
 */
export type AnnouncementGroupId = "mvf" | "scale";

export interface AnnouncementGroup {
  id: AnnouncementGroupId;
  label: string;
  url: string | null;
  productIds: readonly string[];
}

export const ANNOUNCEMENT_GROUPS: readonly AnnouncementGroup[] = [
  // SCALE primeiro: quem tem os dois produtos vê o grupo do SCALE.
  { id: "scale", label: "Grupo de avisos MVF SCALE", url: null, productIds: [] },
  { id: "mvf", label: "Grupo de avisos MVF", url: null, productIds: [] },
];

export const MANUAL_ACCESS_GROUP: AnnouncementGroupId | null = null;

/** Convite aceito: https de WhatsApp (grupo ou contato). */
export function isGroupUrl(url: string | null): url is string {
  if (!url) return false;
  try {
    const u = new URL(url);
    return u.protocol === "https:" && ["chat.whatsapp.com", "wa.me"].includes(u.hostname) && u.pathname.length > 1;
  } catch {
    return false;
  }
}

/** Algum grupo tem convite? (sem convite, o servidor nem consulta a compra). */
export const groupsConfigured = (groups: readonly AnnouncementGroup[] = ANNOUNCEMENT_GROUPS) => groups.some((g) => isGroupUrl(g.url));

/**
 * Grupo da aluna pelos produtos das compras ATIVAS dela. Produto “manual” (liberação à mão) usa `MANUAL_ACCESS_GROUP`.
 * Nenhum produto reconhecido ou grupo sem convite = nenhum convite (nunca chuta o grupo).
 */
export function decideAnnouncementGroup(
  activeProductIds: readonly string[],
  groups: readonly AnnouncementGroup[] = ANNOUNCEMENT_GROUPS,
  manualGroup: AnnouncementGroupId | null = MANUAL_ACCESS_GROUP,
): (AnnouncementGroup & { url: string }) | null {
  const usable = (g: AnnouncementGroup | undefined) => (g && isGroupUrl(g.url) ? (g as AnnouncementGroup & { url: string }) : null);
  for (const g of groups) if (g.productIds.some((p) => activeProductIds.includes(p))) return usable(g);
  if (activeProductIds.includes("manual") && manualGroup) return usable(groups.find((g) => g.id === manualGroup));
  return null;
}
