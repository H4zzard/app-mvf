"use client";

import { Sheet } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";

/**
 * Confirmação do marco “Cheguei a 1.000 seguidores” (p. 9). É uma DECLARAÇÃO da aluna: o app não
 * verifica a conta no TikTok e não conclui cadastro, vitrine nem carrinho.
 */
export function MilestoneConfirm({ onConfirm, onClose }: { onConfirm: () => void; onClose: () => void }) {
  return (
    <Sheet
      title="Você chegou a 1.000 seguidores?"
      onClose={onClose}
      footer={
        <div className="grid gap-2 sm:grid-cols-2">
          <Button onClick={onConfirm}>Sim, cheguei a 1.000</Button>
          <Button variant="secondary" onClick={onClose}>
            Ainda não
          </Button>
        </div>
      }
    >
      <div className="space-y-3 text-sm leading-relaxed text-fg">
        <p>Confirme só se a sua conta já tem 1.000 seguidores. Ao confirmar, a etapa TikTok Shop do seu plano é liberada e o crescimento sai das próximas ações (fica no histórico).</p>
        <p className="text-muted">O app não verifica a sua conta no TikTok. O cadastro de afiliada, a vitrine e o carrinho continuam como tarefas suas.</p>
      </div>
    </Sheet>
  );
}
