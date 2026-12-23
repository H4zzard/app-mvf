# Produtos (Marketplace)

> **Regra central:** a área de Produtos mostra **só o que a equipe cadastrou e confirmou**. Preço, nota,
> avaliações, afiliação, links e benefícios só aparecem quando o produto é **oficial e aprovado**, e o dado tem
> data de verificação. Em qualquer outro caso, a tela mostra **“Preço a confirmar”** (ou nada).
>
> **Comissão não aparece para a aluna nesta fase** (D156): nem percentual, nem selo, nem estimativa ou
> calculadora. O campo `commission` continua no contrato e no painel interno, para o futuro.

## Produtos selecionados (04/12/2026)

Informados manualmente pela equipe MVF. **Não são sincronizados com o TikTok Shop** (a tela diz isso).

| Ordem | ID | Nome (do arquivo original) | Preço | Nota | Avaliações | Imagem |
|---|---|---|---|---|---|---|
| 1 | `conjunto-panelas-8-pecas` | Conjunto De Panelas 8 Peças Jogo Antiaderente Kit Caçarola Frigideira Fervedor Vanilla Baunilha Talheres | R$ 142,50 | 4,9 | 254 | `/produtos/conjunto-panelas-8-pecas.webp` |
| 2 | `cooktop-itatiaia-essencial-4-bocas` | Cooktop Itatiaia Essencial 4 Bocas Preto – Bivolt 127V/220V com Acendimento Automático | R$ 325,28 | 4,9 | 15.622 | `/produtos/cooktop-itatiaia-essencial-4-bocas.webp` |
| 3 | `bola-spinner-voadora-led` | Bola Spinner Voadora com LED Boomerang e Controle | R$ 25,50 | 4,8 | 196 | `/produtos/bola-spinner-voadora-led.webp` |
| 4 | `pos-sol-timmi-beauty-gel` | Pós-sol TIMMI BEAUTY Gel Calmante Refrescante com Aloe Vera e 5 Ceramidas | R$ 56,99 | 4,8 | 312 | `/produtos/pos-sol-timmi-beauty-gel.webp` |
| 5 | `arara-guarda-roupa-dobravel` | Arara Guarda Roupa Dobrável Armário Organizador Multiuso Roupeiro Cabideiro Sapateira Prateleira | R$ 104,48 | 4,9 | 419 | `/produtos/arara-guarda-roupa-dobravel.webp` |

- No arquivo original do cooktop, o nome traz `127V:220V`, porque o macOS troca “/” por “:” em nomes de arquivo; no
  cadastro ficou `127V/220V`.
- Os originais ficam em `produtos/` (fora do Git); as cópias com nome estável ficam em `public/produtos/`.
  - Todas são WebP quadradas: 1024 px, e o cooktop 500 px.
  - O `next/image` entrega versões redimensionadas, com lazy load abaixo da primeira dobra.
- Marca só onde está no nome: Itatiaia e TIMMI BEAUTY. Nos outros, a marca ficou vazia, sem inventar.
- Categoria, descrição, link e comissão **não foram informados** e ficaram vazios.

## Produtos NUMI com desconto por turma (D204, 22/12/2026)

- Seção **Produtos NUMI** no topo do Explorar (oficial aprovado da marca NUMI, `isNumiOffer`), acima dos selecionados.
- Botão “Comprar com X% off” abre a loja oficial em nova aba. O link vem do servidor conforme a turma
  (`src/config/numi-desconto.ts`): MVF/sem turma → `usenumi.com.br/aluna` (20%); SCALE/equipe → `usenumi.com.br/mentorada` (25%).
- Mudar link ou percentual: só nesse arquivo, com confirmação do operador. Teste: `src/lib/products/numi-desconto.test.ts`.

## Quem vê o quê (decidido no servidor)

`src/app/(app)/marketplace/layout.tsx` usa `marketplaceAccess()` (`src/lib/products/access.ts`), e ele decide o que cada um vê:

| Acesso | Vê | Estúdio IA |
|---|---|---|
| Demo local (a prévia `MVF_PREVIEW_MODULES` não existe mais, D194) | Tudo: Produtos NUMI, selecionados e demonstrativos (rotulados) | Sim |
| Aluna com acesso ativo | Só oficiais **aprovados** (Produtos NUMI + selecionados). Demonstrativo ou rascunho por URL = 404 | “Estúdio IA em breve” (botão desabilitado) |
| Sem acesso | “Em breve” | — |

Salvos e Meus produtos de alunas reais ficam **em memória enquanto ela usa o app** (sem localStorage) e a tela avisa
que somem ao recarregar. Na demo e na prévia, o estado é o do `DemoProvider`.

## Situação dos dados (22/11/2026)

| Origem | Produtos | O que existe |
|---|---|---|
| **Oficial** (`src/content/produtos-oficiais.json`) | 1: *Creme Multifuncional 3 em 1* (NUMI) | Nome e a capa oficial do módulo “NUMI: o produto exclusivo”, rotulada como arte da área de membros. Cadastro em `rascunho`: o resto está em branco. |
| **Demonstrativo** (`src/demo/products.ts`) | 6 (marca “Exemplo”) | Textos neutros para treinar. Sem foto, preço, comissão, link ou benefício (o schema recusa). |
| **Não informado** | — | Fotos de catálogo, descrição, modo de uso, características, benefícios aprovados, restrições, preço, comissão, condições e link de afiliação, demais produtos NUMI e marcas parceiras. |

Para ver as pendências por produto, rode `npm run products -- check`.

## Telas

| Rota | Conteúdo |
|---|---|
| `/marketplace` | Título **Produtos** e abas **Explorar · Salvos · Meus produtos**. Explorar começa por **Produtos selecionados**: uma grade de cards com foto 1:1, nome em 2 linhas, estrelas e nota, avaliações, preço e **Ver produto**. São 2 por linha no celular, 3 ou 4 no tablet e 5 no desktop. Só na demo/prévia aparecem também os filtros, Recomendados, Novidades, Produtos NUMI (rascunho) e Para treinar. Seção sem produto não aparece. |
| `/marketplace/[productId]` | Foto grande, nome completo, nota, avaliações, preço e a origem do dado com a data. Depois: salvar, **Quero divulgar**, **Criar conteúdo para este produto** (Estúdio IA), descrição/modo de uso/características/benefícios/restrições (só se houver), afiliação e links oficiais (só se houver), materiais e aulas. Sem comissão. ID inexistente ou fora do escopo: “não encontrada”. |

Nova seção do Explorar: novo valor em `ProductCollection` (`types.ts`) + rótulo em `COLLECTION_LABEL` (`display.ts`).

No fim de **Produtos selecionados**, **Ver mais produtos** abre o pop-up de assinatura da PostIQ (D198,
`src/config/postiq-oferta.ts`). A página do produto continua levando ao Estúdio (“Criar conteúdo”), sem pop-up.

**Salvos** (coração) e **Meus produtos** (“Quero divulgar”) são listas separadas, em memória.
“Meus produtos” traz Criar roteiro, Animar, Ver detalhes, os materiais e Remover da lista. A interface
diz que **a lista não faz a afiliação no TikTok Shop**.

## Integração com o Estúdio IA

`src/lib/products/studio-bridge.ts`:

- **Criar conteúdo para este produto** (detalhe) / **Criar roteiro** (Meus produtos): abre *Roteiro* com nome, categoria, descrição (+
  “Características: …”), modo de uso, restrições (como cuidados) e, **só se aprovado**, os benefícios.
  - O estilo escolhido no detalhe vem junto.
  - Tudo continua editável, e a geração das 10 abordagens é a mesma de antes.
  - O diferencial nunca é preenchido, porque é afirmação comparativa e só a aluna escreve.
- **Enviar ao Animador**: preenche só o nome e as características (até 300 caracteres).
  - A ficha escolhida e a fala não mudam.
  - Se a fala não citar o produto, aparece um aviso, sem reescrever nada.
- **Nunca** vai para o Estúdio: preço, nota, comissão, fonte, link ou condição de afiliação.
- **Nome longo** (até 140 caracteres no catálogo): vai cortado **por palavras** até 60 (`studioName`) e a aluna edita
  no Estúdio. Os chips de produto do Estúdio mostram esse mesmo nome.
- **Sem cortes:** itens que não cabem nos limites do Estúdio ficam de fora inteiros e o app avisa.
  Nenhuma frase é cortada.
- Os chips de produto do Animador e dos Roteiros vêm do mesmo `productCatalog`, sem os indisponíveis.

## Recomendações

`recommend.ts` usa as respostas do onboarding:
- quer aparecer;
- formatos (mãos, avatar, narração);
- nível de experiência;
- acesso ao NUMI.

Só entra produto que combina com o jeito de gravar da aluna, ou o NUMI quando ela diz ter acesso. Para
iniciantes, os cadastros mais completos pesam mais.

Nunca usa preço, comissão ou promessa de venda. Indisponível e “em breve” não entram. Sem onboarding,
aparece um convite para respondê-lo.

## Estrutura de dados (`src/lib/products/types.ts`)

| Campo | Regra |
|---|---|
| `id` | Estável, `minúsculas-e-hífens`. Nunca renomear (Salvos e Meus produtos dependem dele). |
| `brand`, `name`, `category` | `name` até 140 caracteres (nome completo). `brand` é opcional (vazio quando não foi informada). `category` pode ser `null` e, nesse caso, não aparece. |
| `origin` | `oficial` ou `demonstrativo`. |
| `approval` | `rascunho`, `em_revisao` ou `aprovado`. |
| `availability` | `disponivel`, `em_breve`, `indisponivel` ou `a_confirmar`. |
| `isNew` | Destaque em “Novidades”. |
| `images[]` | Caminho local em `/public`, com `alt` obrigatório. `kind`: `foto` ou `capa-oficial`. |
| `shortDescription`, `description`, `howToUse` | Até 600 caracteres, o mesmo limite do Estúdio. |
| `characteristics[]`, `approvedBenefits[]`, `restrictions[]` | Até 12 itens de 200 caracteres. |
| `price` | `{ amountCents, currency: "BRL", verifiedAt }`. Centavos inteiros (R$ 142,50 = 14250). O antigo `amount` em reais é aceito e convertido; mais de 2 casas é recusado, nunca arredondado. Faixa informada (“entre R$ 29,99 e R$ 54,99”): `maxAmountCents` (maior que `amountCents`), exibida “R$ 29,99 a R$ 54,99”; CSV `preco_maximo`. |
| `rating` | `{ value (0–5, 1 casa), count (nº de AVALIAÇÕES, não de vendas), verifiedAt, approximate? }`. Só exibido em produto oficial aprovado. `approximate: true` quando a equipe informou a quantidade arredondada (“8,7 mil”): aparece “8,7 mil avaliações”, nunca um número exato que ninguém informou (CSV `avaliacoes_aproximadas` = sim). Sem nota informada = sem `rating` (nunca inventar a nota). |
| `collections[]` | Seções do Explorar (hoje: `selecionados`). Demonstrativo não entra. |
| `order` | Ordem de exibição (menor primeiro). |
| `dataSource`, `infoUpdatedAt` | Origem das informações e data, mostradas à aluna junto do preço. |
| `commission` | `{ value, type: percentual \| valor_fixo, source, verifiedAt }`. Sem fonte ou data, o arquivo é recusado. **Não exibido para a aluna nesta fase.** |
| `affiliation` | `{ status, conditions, affiliateUrl }`. |
| `productUrl` | Somente `https`. |
| `materialIds[]`, `lessonIds[]` | Conferidos pelo CLI contra a Central de Materiais e o catálogo de aulas. |
| `contentTags[]`, `formats[]` | Valores fixos (ver `schema.ts`). |
| `review[]` | Notas internas, não exibidas. |

## Como a equipe preenche

1. Copie `docs/catalogo/modelo-produtos.csv` para o Google Sheets (uma linha por produto).
   - Colunas novas: `nota`, `avaliacoes` (número de avaliações), `avaliacoes_verificadas_em`, `secoes`
     (ex.: `selecionados`), `ordem`, `fonte_dados` e `atualizado_em`. `preco` em reais (`142,50`) vira centavos.
   - Listas são separadas por `;`.
   - Imagens no formato `caminho|texto alternativo`.
2. Coloque as fotos em `public/produtos/`.
3. Exporte o CSV e rode a **prévia**: `npm run products -- import produtos.csv`.
4. Confira os novos, os atualizados e os **conflitos**. Um conflito é um valor oficial já cadastrado
   que mudaria; ele não é aplicado.
5. Grave com `--write`. Para aplicar conflitos revisados, use `--write --overwrite`.
6. Só depois da revisão da equipe, marque `aprovacao = aprovado`.
7. Rode `npm test` e `npm run build`.

Célula vazia **nunca apaga** um dado existente. A importação também aceita JSON (`{ "products": [...] }`).

## Integração real (próximas fases, sem implementar agora)

- **Banco/painel admin:**
  - tabela de produtos com o mesmo contrato e RLS de leitura para alunas ativas;
  - escrita só por papel de equipe;
  - histórico de alterações de preço e comissão;
  - a API `productCatalog` passa a ler do servidor.
- **Meus produtos/Salvos persistidos:** Server Action + função SQL, como o plano (nunca localStorage).
- **TikTok Shop:**
  - links oficiais e comissões só por fonte verificada, com data;
  - nenhuma integração externa direta pelo navegador.
- **Marcas parceiras:** mesmo contrato, com `brand` próprio, aparecendo só com parceria confirmada.
