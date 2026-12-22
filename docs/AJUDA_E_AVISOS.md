# Central de ajuda, perguntas frequentes, regras e avisos da turma (D200/D201)

## O que as alunas veem

| Tela | Onde | Conteúdo (todo real) |
|---|---|---|
| Central de ajuda | Perfil → Central de ajuda (`/suporte`) | Fale com a Nina, avisos da turma (quando a Comunidade estiver ativa), WhatsApp oficial da equipe, atalhos e dúvidas mais comuns |
| Perguntas frequentes | `/regras-faq?secao=faq` | Perguntas por tema, com busca |
| Regras da plataforma | `/regras-faq?secao=regras` | 6 combinados de uso (`PLATFORM_RULES`) |
| Orientações de acesso | `/regras-faq?secao=conta` | Como entrar, duração do acesso, cobrança e o que fazer se algo der errado |
| Termos de uso | `/termos` | Inclui a seção **Reembolso** (`/termos#reembolso`). `/reembolso` redireciona para lá. |

## De onde vem cada texto (nada inventado)

- **Perguntas do app:** guias APROVADOS da Nina em `src/content/nina/aplicativo.json`, disponíveis para todas e sem
  público específico (mapa guia → tema em `src/lib/ajuda/content.ts`). Mudou uma tela? Atualize o guia, rode
  `npm run nina -- docs-stamp`, e a FAQ e a Nina mudam juntas.
- **Conta, cobrança, reembolso e WhatsApp:** `src/config/legal.ts` (dados confirmados pelo operador). Campo vazio não
  vira pergunta.
- **Regras:** `PLATFORM_RULES` em `src/lib/ajuda/content.ts` (pedido do operador, 22/12/2026). Sem regra do TikTok
  Shop, preço, comissão ou promessa de ganho (há teste). Mudou? Atualize `RULES_UPDATED_AT`.

## Avisos da turma (D201, substitui o grupo de WhatsApp)

Os avisos oficiais ficam DENTRO da Comunidade, em abas por turma (Avisos MVF / Avisos SCALE). O Início e a Central de
ajuda mostram o card “Avisos da turma …” com o último aviso (`src/components/comunidade-real/turma-avisos-card.tsx`).
Regras completas: `docs/COMUNIDADE_E_TURMAS.md`.
