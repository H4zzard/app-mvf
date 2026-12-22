import type { Metadata } from "next";
import Link from "next/link";
import { Fact, LegalPage, LegalSection } from "@/components/legal/legal-page";
import { COMPANY, POLICIES } from "@/config/legal";

export const metadata: Metadata = { title: "Termos de uso" };

/** Termos de uso: regras que refletem como o app funciona hoje. Decisões da empresa ficam “A confirmar”. */
export default function TermsPage() {
  return (
    <LegalPage
      title="Termos de uso"
      intro="Estes termos explicam como funciona o acesso ao App MVF, o que ele oferece hoje e as regras de uso."
    >
      <LegalSection id="quem" title="Quem oferece o app">
        <dl>
          <Fact label="Empresa" value={COMPANY.legalName} />
          <Fact label="Nome comercial" value={COMPANY.tradeName} />
          <Fact label="CNPJ" value={COMPANY.cnpj} />
          <Fact label="Atendimento" value={COMPANY.supportChannel ? COMPANY.supportChannelLabel : null} href={COMPANY.supportChannel} />
        </dl>
      </LegalSection>

      <LegalSection id="o-que-e" title="O que é o App MVF">
        <p>
          É a plataforma de apoio da formação Marcas Virais Femininas (MVF): monta um plano com o seu próximo passo e reúne as
          aulas, o Estúdio IA (roteiros em texto), os produtos selecionados, os vídeos virais de referência, a central de ajuda e
          a Nina, assistente virtual que tira dúvidas sobre o app e as aulas. Áreas que aparecem como “Em breve” ainda não fazem
          parte do serviço.
        </p>
      </LegalSection>

      <LegalSection id="acesso" title="Conta e acesso">
        <ul className="list-disc space-y-1 pl-5">
          <li>O acesso é exclusivo para quem comprou a formação MVF, usando o mesmo e-mail da compra.</li>
          <li>Não existe cadastro aberto: você entra por um link enviado ao seu e-mail, válido para uma única entrada.</li>
          <li>O acesso é pessoal. Não encaminhe o link de entrada a outra pessoa.</li>
          <li>Se a compra for reembolsada ou estornada, o acesso termina automaticamente.</li>
        </ul>
        <dl>
          <Fact label="Modelo de cobrança" value={POLICIES.billingModel} />
          <Fact label="Duração do acesso" value={POLICIES.accessDuration} />
        </dl>
      </LegalSection>

      <LegalSection id="ia" title="Uso da inteligência artificial">
        <ul className="list-disc space-y-1 pl-5">
          <li>As respostas da Nina são geradas automaticamente e podem conter erros. Confira sempre nas aulas oficiais.</li>
          <li>A Nina não substitui orientação jurídica, financeira ou contábil profissional. O App MVF não representa o TikTok Shop.</li>
          <li>Não envie senha, código de acesso, CPF ou dados de cartão no chat.</li>
        </ul>
      </LegalSection>

      <LegalSection id="resultados" title="Sem promessa de resultado">
        <p>
          O app e a formação ensinam um método. Não garantimos vendas, comissões nem ganhos: os resultados dependem de vários
          fatores, inclusive das regras e decisões das plataformas.
        </p>
      </LegalSection>

      <LegalSection id="conteudo" title="Conteúdo e premiações">
        <dl>
          <Fact label="Uso do conteúdo das aulas" value={POLICIES.contentUse} />
          <Fact label="Desafios e premiações" value={POLICIES.prizesRules} />
        </dl>
        <p>Desafios e premiações ainda não estão disponíveis. O regulamento será publicado antes de qualquer início.</p>
      </LegalSection>

      <LegalSection id="reembolso" title="Reembolso">
        <p>A compra da formação MVF é feita e paga pela Kiwify. Veja como pedir reembolso e o que acontece com o seu acesso.</p>
        <dl>
          <Fact label="Prazo para pedir" value={POLICIES.refundWindow} />
          <Fact label="Canal do pedido" value={POLICIES.refundChannel} />
          <Fact label="Atendimento MVF" value={COMPANY.supportChannel ? COMPANY.supportChannelLabel : null} href={COMPANY.supportChannel} />
        </dl>
        <ul className="list-disc space-y-1 pl-5">
          <li>Tenha em mãos o e-mail usado na compra: ele identifica o seu pedido.</li>
          <li>Quando a Kiwify confirma o reembolso ou o estorno, o acesso ao app termina automaticamente.</li>
          <li>Seus dados não são apagados nesse momento: ficam guardados para uma eventual reativação. Você pode pedir a exclusão (veja a política de privacidade).</li>
          <li>Se houver uma nova aprovação depois de um reembolso, a liberação passa por revisão da equipe antes de voltar.</li>
        </ul>
      </LegalSection>

      <LegalSection id="geral" title="Outras condições">
        <dl>
          <Fact label="Lei aplicável e foro" value={POLICIES.jurisdiction} />
        </dl>
        <p>
          Se estes termos mudarem, a data de atualização no topo da página muda junto. Veja também a{" "}
          <Link className="font-semibold text-accent underline-offset-4 hover:underline" href="/privacidade">política de privacidade</Link> e a{" "}
          <Link className="font-semibold text-accent underline-offset-4 hover:underline" href="/cookies">política de cookies</Link>.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
