import { PushPrompt } from "./push-prompt";
import { pushMe, pushPublicKey } from "@/lib/notificacoes/server";

/**
 * Decide NO SERVIDOR se o convite de notificações pode existir (D206): conta real, chaves configuradas e migration
 * presente. A resposta “já viu o convite” vem do banco; o navegador só confere se o aparelho consegue receber.
 */
export async function PushGate() {
  const publicKey = pushPublicKey();
  if (!publicKey) return null;
  const me = await pushMe();
  if (!me.ok) return null;
  return <PushPrompt publicKey={publicKey} prompted={me.prompted} />;
}
