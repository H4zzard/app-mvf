import type { Metadata } from "next";
import Link from "next/link";
import { Fact, ItemList, LegalPage, LegalSection } from "@/components/legal/legal-page";
import { COMPANY, DATA_INVENTORY, POLICIES, TEAM_ACCESS, VENDORS } from "@/config/legal";

const ROLE_LABEL: Record<string, string> = { admin: "administração", support: "suporte", expert: "especialista" };
const roleList = (roles: readonly string[]) => {
  const names = roles.map((r) => ROLE_LABEL[r] ?? r);
  return names.length > 1 ? `${names.slice(0, -1).join(", ")} ou ${names[names.length - 1]}` : names[0];
};

export const metadata: Metadata = { title: "Política de privacidade" };

/** Política de privacidade: mapa do que o app trata HOJE (fonte: src/config/legal.ts). */
export default function PrivacyPage() {
  return (
    <LegalPage
      title="Política de privacidade"
      intro="Aqui explicamos, em linguagem simples, quais dados o App MVF usa, para quê, com quem compartilha e como você pode pedir acesso, correção ou exclusão."
    >
      <LegalSection id="quem" title="Quem cuida dos seus dados">
        <dl>
          <Fact label="Empresa responsável" value={COMPANY.legalName} />
          <Fact label="Nome comercial" value={COMPANY.tradeName} />
          <Fact label="CNPJ" value={COMPANY.cnpj} />
          <Fact label="Endereço" value={COMPANY.address} />
          <Fact label="Encarregado(a) de dados" value={COMPANY.dpoName} />
          <Fact label="Contato de privacidade" value={COMPANY.privacyChannel ? COMPANY.supportChannelLabel : null} href={COMPANY.privacyChannel} />
        </dl>
        <p>Pedidos sobre os seus dados usam o mesmo canal do atendimento MVF.</p>
      </LegalSection>

      <LegalSection id="dados" title="Quais dados usamos e para quê">
        <ItemList items={DATA_INVENTORY} title={(d) => d.data} rows={(d) => [["Para quê", d.purpose], ["De onde vem", d.source]]} />
        <p>
          Não pedimos CPF, endereço nem dados de cartão no app. No chat, senha, código de acesso, CPF e cartão são bloqueados
          antes do envio: por favor, não os escreva.
        </p>
      </LegalSection>

      <LegalSection id="nao-fazemos" title="O que não fazemos">
        <ul className="list-disc space-y-1 pl-5">
          <li>Não usamos ferramentas de anúncios, pixels de rastreamento nem análise de navegação de terceiros.</li>
          <li>Não vendemos seus dados.</li>
          <li>Não usamos suas conversas para treinar modelos de inteligência artificial nem para montar a base de respostas da Nina.</li>
        </ul>
      </LegalSection>

      <LegalSection id="fornecedores" title="Com quem compartilhamos">
        <p>Só com os fornecedores necessários para o app funcionar:</p>
        <ItemList items={VENDORS} title={(v) => v.name} rows={(v) => [["Função", v.role], ["Recebe", v.receives]]} />
        <dl>
          <Fact label="Transferência para fora do Brasil" value={POLICIES.internationalTransfer} />
        </dl>
        <p>
          Alguns desses fornecedores podem tratar dados fora do Brasil, como o provedor de inteligência artificial que gera as
          respostas da Nina e os roteiros do Estúdio IA.
        </p>
      </LegalSection>

      <LegalSection id="acesso-equipe" title="Quem da equipe pode ver">
        <p>
          Cada aluna só vê os próprios dados. A transcrição dos atendimentos com a Nina não fica disponível no app: só a equipe
          autorizada de suporte pode consultá-la, e cada consulta fica registrada.
        </p>
        <p>
          No plano de ação, as pessoas da equipe MVF com papel de {roleList(TEAM_ACCESS.planReaders)} podem consultar, pelo painel
          da equipe, as respostas da triagem (inclusive a faixa de comissão que você declarou), o seu plano e o seu progresso,
          para acompanhar e ajudar você.
        </p>
        <p>
          A renda pessoal tem regra diferente da comissão: WhatsApp, ocupação, faixa de renda pessoal e objetivo (perguntas 3 a 6)
          ficam restritos à {roleList(TEAM_ACCESS.sensitiveReaders)} e só aparecem quando ela pede para vê-los. Cada consulta pelo
          painel fica registrada, com quem consultou, quando e se viu esses dados.
        </p>
      </LegalSection>

      <LegalSection id="guarda" title="Por quanto tempo guardamos">
        <dl>
          <Fact label="Dados da conta e do plano" value={POLICIES.retentionAccountData} />
          <Fact label="Conversas com a Nina" value={POLICIES.retentionSupportConversations} />
          <Fact label="Depois de reembolso ou estorno" value={POLICIES.retentionAfterRefund} />
        </dl>
        <p>
          Hoje nada é apagado automaticamente. Quando a compra é reembolsada, o acesso termina na hora, mas os dados ficam
          guardados para uma eventual reativação, até que o prazo acima seja definido.
        </p>
      </LegalSection>

      <LegalSection id="bases" title="Bases legais">
        <dl>
          <Fact label="Base legal de cada finalidade" value={POLICIES.legalBases} />
        </dl>
      </LegalSection>

      <LegalSection id="direitos" title="Seus direitos e como pedir exclusão">
        <p>
          Pela Lei Geral de Proteção de Dados (LGPD), você pode pedir: confirmação de que tratamos seus dados, acesso a eles,
          correção, informação sobre compartilhamento, portabilidade e exclusão.
        </p>
        <ol className="list-decimal space-y-1 pl-5">
          <li>Faça o pedido pelo contato de privacidade informado acima, usando o e-mail da sua compra.</li>
          <li>Confirmamos que o pedido é seu antes de mostrar ou apagar qualquer dado.</li>
          <li>Respondemos informando o que foi feito e, se algum dado precisar ser mantido por obrigação legal, qual e por quê.</li>
        </ol>
        <dl>
          <Fact label="Prazo de resposta" value={POLICIES.rightsResponseTime} />
        </dl>
      </LegalSection>

      <LegalSection id="mais" title="Mais informações">
        <p>
          Veja também os <Link className="font-semibold text-accent underline-offset-4 hover:underline" href="/termos">termos de uso</Link>, a{" "}
          <Link className="font-semibold text-accent underline-offset-4 hover:underline" href="/cookies">política de cookies</Link> e a{" "}
          <Link className="font-semibold text-accent underline-offset-4 hover:underline" href="/termos#reembolso">seção de reembolso dos termos de uso</Link>.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
