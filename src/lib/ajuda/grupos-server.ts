import "server-only";
import { getViewer } from "@/lib/auth/viewer";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { ANNOUNCEMENT_GROUPS, decideAnnouncementGroup, groupsConfigured } from "@/config/grupos-avisos";

/**
 * Grupo de avisos da aluna logada (D200). Lê SÓ os produtos das compras ativas da própria conta (id da sessão
 * verificada), com service role porque a sessão da aluna não enxerga a tabela de compras. Nada é devolvido ao
 * navegador além do grupo escolhido. Sem convite configurado, nem consulta.
 */
export async function announcementGroupForViewer() {
  if (!groupsConfigured(ANNOUNCEMENT_GROUPS)) return null;
  const viewer = await getViewer();
  if (viewer.kind !== "member") return null;
  const admin = createSupabaseAdminClient();
  if (!admin) return null;
  const { data, error } = await admin.from("purchase_entitlements").select("product_id").eq("user_id", viewer.userId).eq("access_state", "active");
  if (error || !data) return null;
  return decideAnnouncementGroup(data.map((r) => String(r.product_id)));
}
