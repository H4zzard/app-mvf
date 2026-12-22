# Central de ajuda, perguntas frequentes, regras e grupo de avisos (D200)

## O que as alunas veem

| Tela | Onde | Conteúdo (todo real) |
|---|---|---|
| Central de ajuda | Perfil → Central de ajuda (`/suporte`) | Fale com a Nina, convite do grupo de avisos (quando configurado), WhatsApp oficial da equipe, atalhos e dúvidas mais comuns |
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

## Grupo de avisos (MVF ou MVF SCALE)

Configuração em `src/config/grupos-avisos.ts`:

1. `url` de cada grupo: convite oficial do WhatsApp (`https://chat.whatsapp.com/...`). `null` = não aparece.
2. `productIds`: IDs dos produtos da Kiwify de cada grupo (os mesmos de `KIWIFY_ALLOWED_PRODUCT_IDS`).
3. `MANUAL_ACCESS_GROUP`: grupo das contas liberadas à mão (sem compra na Kiwify). `null` = nenhum.

O servidor lê só os produtos das compras ATIVAS da própria aluna (service role, `src/lib/ajuda/grupos-server.ts`) e
mostra o convite no topo do Início e na Central de ajuda. Quem tem os dois produtos vê o grupo do SCALE. Produto
desconhecido = nenhum convite (nunca chuta). **Situação em 22/12/2026:** links e IDs ainda não informados, então o
convite não aparece para ninguém.
