import type { Metadata } from "next";
import { Fact, LegalPage, LegalSection } from "@/components/legal/legal-page";
import { COMPANY, POLICIES } from "@/config/legal";

export const metadata: Metadata = { title: "Reembolso" };

/** Reembolso: o que o app faz (fato) + prazo e canal da empresa (“A confirmar” até validação). */
export default function RefundPage() {
  return (
    <LegalPage
      title="Política de reembolso"
      intro="A compra da formação MVF é feita e paga pela Kiwify. Aqui você encontra como pedir reembolso e o que acontece com o seu acesso."
    >
      <LegalSection id="como" title="Como pedir">
        <dl>
          <Fact label="Prazo para pedir" value={POLICIES.refundWindow} />
          <Fact label="Canal do pedido" value={POLICIES.refundChannel} />
          <Fact label="Atendimento MVF" value={COMPANY.supportChannel ? COMPANY.supportChannelLabel : null} href={COMPANY.supportChannel} />
        </dl>
        <p>Tenha em mãos o e-mail usado na compra: ele identifica o seu pedido.</p>
      </LegalSection>

      <LegalSection id="acesso" title="O que acontece com o seu acesso">
        <ul className="list-disc space-y-1 pl-5">
          <li>Quando a Kiwify confirma o reembolso ou o estorno, o acesso ao app termina automaticamente.</li>
          <li>Seus dados não são apagados nesse momento: ficam guardados para uma eventual reativação. Você pode pedir a exclusão (veja a política de privacidade).</li>
          <li>Se houver uma nova aprovação depois de um reembolso, a liberação passa por revisão da equipe antes de voltar.</li>
        </ul>
      </LegalSection>
    </LegalPage>
  );
}
