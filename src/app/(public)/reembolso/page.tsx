import { permanentRedirect } from "next/navigation";

/**
 * O reembolso agora fica DENTRO dos termos de uso (pedido da equipe, D200), sem destaque próprio nos menus.
 * O endereço antigo continua funcionando (links já enviados, e-mails, Nina) e leva direto à seção.
 */
export default function RefundPage() {
  permanentRedirect("/termos#reembolso");
}
