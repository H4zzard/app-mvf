import type { Metadata } from "next";
import { ItemList, LegalPage, LegalSection } from "@/components/legal/legal-page";
import { COOKIES, DEVICE_STORAGE } from "@/config/legal";

export const metadata: Metadata = { title: "Cookies" };

/** Política de cookies: inventário real (só essenciais). Sem banner porque não há rastreadores opcionais. */
export default function CookiesPage() {
  return (
    <LegalPage
      title="Política de cookies"
      intro="Cookies são pequenos arquivos guardados no seu navegador. O App MVF usa apenas os essenciais para você entrar e continuar conectada."
    >
      <LegalSection id="lista" title="Cookies que usamos">
        <ItemList
          items={COOKIES}
          title={(c) => c.name}
          rows={(c) => [
            ["Quem grava", c.provider],
            ["Para quê", c.purpose],
            ["Duração", c.duration],
            ["Tipo", "Essencial (sem ele o login não funciona)"],
          ]}
        />
      </LegalSection>

      <LegalSection id="aparelho" title="Outros itens guardados no aparelho">
        <p>Não são cookies e não guardam dados pessoais: servem só para o app abrir e se atualizar.</p>
        <ItemList
          items={DEVICE_STORAGE}
          title={(d) => d.name}
          rows={(d) => [
            ["Onde", d.where],
            ["Para quê", d.purpose],
            ["Duração", d.duration],
          ]}
        />
      </LegalSection>

      <LegalSection id="sem-rastreio" title="Sem anúncios e sem rastreamento">
        <p>
          Não usamos cookies de publicidade, pixels nem ferramentas de análise de terceiros. Por isso não pedimos consentimento
          em um aviso: os cookies acima são necessários para o serviço. Se algum cookie opcional for adicionado, pediremos a sua
          escolha antes de ativá-lo, com opção de recusar.
        </p>
      </LegalSection>

      <LegalSection id="videos" title="Vídeos das aulas">
        <p>
          Quando uma aula tem vídeo, ele é exibido pelo YouTube (modo de privacidade reforçada) ou pelo Vimeo (com a opção “não
          rastrear”). Ao dar play, esses serviços podem guardar informações no seu navegador conforme as políticas deles.
        </p>
      </LegalSection>

      <LegalSection id="controle" title="Como controlar">
        <p>
          Você pode apagar ou bloquear cookies nas configurações do navegador. Se bloquear os essenciais, não será possível entrar
          no app. Ao tocar em “Sair da conta”, a sessão é encerrada.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
