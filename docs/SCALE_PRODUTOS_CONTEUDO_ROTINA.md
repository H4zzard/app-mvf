# MVF SCALE · Etapa 04: produtos, conteúdo e rotina (B13–B24)

Experiência prática dos blocos das Etapas 4 (Produto), 5 (Conteúdo) e 6 (Rotina) da jornada. Fonte: PDF de triagem,
p. 11–15. **Só no desenvolvimento** (mesmo portão de `/meu-plano/scale`; 404 em produção). Decisão D160.

O motor da Etapa 02 continua a fonte única de aplicabilidade, ordem, bloqueio e conclusão. Os componentes só leem o
`plan` e disparam “Já fiz” / “Fazer depois” / “Desfazer”. Não há B20, segundo catálogo, segundo motor nem segundo progresso.

## Onde está

| Peça | Arquivo |
|---|---|
| Calculadora de multiplicação (pura) | `src/lib/plano-scale/multiplication.ts` |
| Fonte estruturada da tabela da p. 14 | `MULTIPLICATION_PLANS` em `src/lib/plano-scale/catalog.ts` (a tabela exibida deriva dela) |
| Análise de produto do B13 (pura) | `src/lib/plano-scale/product-analysis.ts` |
| Espaço de trabalho (produto, análises, meta) | `src/lib/plano-scale/workspace.ts` (+ `ScaleRecord.workspace` em `storage.ts`) |
| Categorias, NUMI, compra/amostra, PostIQ, atalhos | `src/lib/plano-scale/content-kit.ts` |
| Link da PostIQ (vazio) | `src/config/postiq.ts` |
| Ferramentas liberadas (servidor) | `src/app/(app)/meu-plano/scale/page.tsx` (`planToolsFor`) |
| Componentes | `src/components/plano-scale/kit/{workbench,product-blocks,content-blocks,routine-blocks}.tsx` |
| Testes | `src/lib/plano-scale/produtos-conteudo-rotina.test.ts` (40) |

## Blocos

| Bloco | Quando aparece (motor) | Interface |
|---|---|---|
| Intro da Etapa 4 | sempre | Texto do PDF + “É uma orientação do método, não garantia de venda. Você pode trocar de produto quando fizer sentido.” Nenhum bloqueio de troca. |
| B13 | sempre; **recolhido** com 14 = “Sim, e uso” (recolhido ≠ concluído) | 6 critérios como tarefas (texto oficial inteiro), “Nenhuma métrica decide sozinha: olhe o conjunto.”, ferramenta opcional de análise e análises guardadas |
| B14 | com a minha imagem | “Os produtos que você tem em casa” (resposta 15, sem perguntar de novo), 3 passos, atalho ao B13 com volta, “sem produto” → B13 e B16, produto escolhido |
| B15 | 100% IA (substitui B14) | 2 passos, peça escolhida, onde estão as fotos + confirmação “só fotos da marca ou com autorização”; aviso para não dizer que a personagem usou/testou |
| B16 | pergunta 16, exceto 100% IA | resposta da triagem; comparação Amostra reembolsável × Amostra gratuita × Comprar (frases do PDF), destaque pela preferência; aviso de que regras dependem da campanha/marca/TikTok e que o app não pede, não compra e não garante reembolso. “R$ 10 mil em GMV” marcado como referência a validar |
| B17 | pergunta 17 (nunca 100% IA) | só os grupos escolhidos (Beleza/Maquiagem/Skincare = um grupo, sem repetir), formatos em cartões, dica dos 30 dias, pendência de Cosmético/Outras, “Explorar no app” |
| B18 | Beleza, Saúde, Cosmético ou Skincare | texto oficial + referência ao Módulo 4 (pendente); produtos NUMI só se oficiais **aprovados** (hoje nenhum: o único está em rascunho) |
| B19 | sempre; “Nunca postei” começa pela tarefa extra | tarefa extra primeiro (“É um treino: não precisa postar”); Vídeo falado (Gancho / Conteúdo / Chamada) e B-roll ou POV (Gancho / Música / Fala) com suas tarefas; Legenda; “Por qual você quer começar?” (só destaque); atalhos Virais e Estúdio |
| B21 | com a minha imagem; soma os formatos | um cartão por formato escolhido (nunca os não escolhidos) com os pontos do PDF e a tarefa |
| B22 | 100% IA | PostIQ (sem botão enquanto não houver link aprovado), 5 passos, aviso de IA no passo 5, passo a passo da PostIQ como referência pendente |
| B23 | sempre | Manhã (2 tarefas), Uma vez por semana com dia (19) e horas (18) da triagem + “Mudar dia ou horas nas minhas respostas”, Noite com atalho ao B24, **calculadora de multiplicação**, aula pendente |
| B24 | sempre | tutorial guiado de 5 passos (mesmo componente da Etapa 03, print pendente por passo), 3 ganchos com “Copiar”, aula do Módulo 8 pendente |

B26–B30 continuam no renderer genérico (interfaces definitivas na Etapa 05). B28 antecipado e o progresso único do
B29 (Etapas 5 e 8) estão preservados e testados.

## B13: critérios e ferramenta de análise

Critérios oficiais (p. 11): Kalodata é ponto de partida; afinidade; valor agregado; últimos 7 dias com CTR ≥ 4%,
conversão ≥ 10% (**quem comprou ÷ quem pôs no carrinho**) e no máximo 2.000 criadores; loja (“Menos de 50 vendas e
nenhum review, não afilie.”); link (mais barato → anunciado → loja mais forte).

A ferramenta é **opcional** e não mexe no progresso. Campos:

| Campo | Validação |
|---|---|
| Produto do Marketplace (referência) | só IDs liberados pelo servidor; nenhuma métrica vem de lá |
| Nome | obrigatório para guardar; até 80 caracteres |
| CTR (%) / Conversão (%) | 0–100; aceita “4”, “4,5”, “4.5”, “4%”; vazio = não informado |
| Compras / Carrinho | inteiros ≥ 0; carrinho > 0; compras ≤ carrinho; calcula a conversão; se a conversão também for digitada e não bater, avisa |
| Criadores / Vendas da loja | inteiros ≥ 0; aceita “2.000” |
| Afinidade / Valor agregado / Loja tem reviews | Sim, Não ou em branco |
| Observações da loja / dos links | até 300 caracteres |

Cada critério aparece como **Atende**, **Não atende** ou **Ainda não informado**. Em branco nunca vira zero.
A conversão calculada usa conta inteira (compras × 100 ≥ 10 × carrinho), sem erro de arredondamento.
Loja: “Não atende” **só** com menos de 50 vendas **e** nenhum review; 50 vendas sozinhas não são requisito; nenhuma
nota mínima é inventada. Não há pontuação, contagem de critérios atendidos, “aprovado” nem “campeão”: a tela sempre
mostra “Nenhuma métrica decide sozinha: olhe o conjunto.” e “Isto não é aprovação do produto nem garantia de venda.
Você decide.” Sem API do Kalodata, sem consulta em tempo real, sem requisito de estoque.

Guardar: até 10 análises por sessão (IDs `analise-<n>`, determinísticos), editar no lugar, apagar (desliga do
produto escolhido). “Guardar e usar como meu produto” liga a análise ao produto escolhido do perfil atual.

## Produto escolhido

`ProductChooser` (B14 e B15): produto do Marketplace (lista do servidor, demonstrativos e não publicados rotulados) ou
nome digitado. Guardar não conclui tarefa e não cria cadastro no Marketplace. A escolha é **por perfil**:
`chosen.imagem` (B14) e `aiGarment.product` (B15). Trocar de perfil não mistura um com o outro; voltar recupera a escolha.

## Multiplicação de vídeos (B23)

Fonte única: `MULTIPLICATION_PLANS` (números da p. 14). `multiply(perDay)` calcula meta semanal (= por dia × 7),
ganchos, desenvolvimentos, combinações, trechos gravados (ganchos + desenvolvimentos), livres, B-roll, blocos,
produção total e **reserva = produção total − meta semanal**.

| Por dia | Meta semanal | Como montar (PDF) | Vídeos prontos | Reserva |
|---|---|---|---|---|
| 1 | 7 | 3 ganchos x 2 desenvolvimentos + 1 livre | 7 | 0 |
| 2 | 14 | 4 x 3 + 1 livre + 1 B-roll | 14 | 0 |
| 3 | 21 | 5 x 4 + 1 B-roll | 21 | 0 |
| 5 | 35 | 8 x 4 + 2 livres + 1 B-roll | 35 | 0 |
| 10 | 70 | 4 blocos completos | 88 | 18 |
| 20 | 140 | 7 blocos completos | 154 | 14 |
| 30 | 210 | 10 blocos completos | 220 | 10 |
| 40 | 280 | 13 blocos completos | 286 | 6 |

Bloco completo: 6 ganchos x 3 desenvolvimentos + 2 livres + 2 B-roll = 22.

Interface: 8 botões (`role="radio"`, ≥ 44 px); horas da pergunta 18 ao lado, **sem limitar**; 4 números (por dia, meta
da semana, vídeos prontos, reserva); “Como montar”; barra de **planejamento** (meta + reserva hachurada, não é
progresso); para 10+ por dia, os N blocos numerados + o desenho de UM bloco; desenho SVG de ganchos (G) × desenvolvimentos
(D), no máximo 8 x 4 = 32 linhas, com legenda em texto (não depende de cor); instruções do PDF (no 100% IA: “No lugar
de gravar, gere e organize…”, e a legenda diz “gerando”); tabela completa recolhível. Escolher meta não conclui
tarefa, não conta vídeo gravado e não dá XP. Sem calendário obrigatório. O exemplo de tempo da Dani fica **fora do
plano** (`awaitingApproval`) até a equipe aprovar.

## Integração com o motor e com as ferramentas do app

- **Variante 100% IA do B23:** `semana-3` (gravar ganchos) só para imagem; nova tarefa `t-s-b23-semana-ia` (“No lugar
  de gravar, gere e organize os vídeos no dia de produção.”, texto do PDF). O item de leitura `ia` saiu (virou essa tarefa).
- **Atalhos internos (`related`):** B14 → B13 (e B16 sem produto), B15 → B13, B16 passo 4 → B13, B23 noite → B24,
  B24 passo 5 → B12. Só viram botão se o bloco estiver no plano; voltam ao bloco de origem.
- **Outras ferramentas** (`ToolLink` → `goTo`): rota validada por `safePlanHref` (só `/marketplace`,
  `/marketplace/<id liberado>`, `/videos-virais`, `/estudio-ia/roteiros`, `/estudio-ia/animar`; sem parâmetros).
  As liberações vêm do servidor com as mesmas regras das telas de destino. Ao sair, o plano guarda o bloco
  (`returnPoint`) e reabre nele na volta.
- **Estúdio:** usa o mesmo `studio/seed` do Marketplace e dos Virais (só no modo demo, onde o Estúdio existe). Leva o
  produto escolhido: a ficha cadastrada (`studioProductSeed`) se for do Marketplace, ou só o nome. Nunca leva preço,
  comissão, WhatsApp ou renda. Nenhum gerador novo; nenhuma IA na montagem do plano.
- **Categorias → Marketplace:** só correspondência literal (Maquiagem e Skincare). Beleza, Casa, Moda, Saúde, Bebê, Pet
  não são associadas por suposição. Hoje os produtos oficiais não têm categoria: só demonstrativos aparecem (rotulados).
- **Categorias → Vídeos Virais:** os 9 vídeos não têm categoria; o B17 diz isso e oferece a biblioteca completa.
- Os 9 vídeos, os produtos e o cadastro da NUMI não foram alterados.

## Progresso e replanejamento

- “Já fiz” conclui só a tarefa; “Fazer depois” adia sem concluir e sem XP; bloqueadas não podem ser concluídas.
- Escolher produto, guardar análise, escolher meta, copiar gancho e abrir aula/ferramenta **não** concluem nada.
- B24 passo 5: bloqueado sem Shop (“Libera com 1.000 seguidores”) e, com Shop, até confirmar o B28. Passos 1–4 e as
  explicações ficam disponíveis.
- Trocar imagem → 100% IA: B14/B16/B17/B21 saem da jornada ativa; seus registros vão para `inactiveRecords` e voltam
  concluídos se ela voltar. O espaço de trabalho é preservado na geração (`generation.ts`).
- XP real não mudou.

## Armazenamento

Tudo fica no `ScaleRecord` (adaptador em memória), no campo opcional `workspace`:

| Contrato | Campo |
|---|---|
| Produto escolhido (imagem) | `chosen.imagem` |
| Peça 100% IA e fotos | `aiGarment` |
| Análises de produto | `analyses` (máx. 10) |
| Preferência de conteúdo | `content.startWith` (falado / B-roll ou POV) |
| Meta diária | `multiplication.perDay` |
| Planejamento semanal | **não é guardado**: derivado de `perDay` + dia (19) e horas (18) da triagem (fonte canônica) |

| Situação | Sobrevive? |
|---|---|
| Navegar para Marketplace, Virais, Estúdio e voltar | Sim (inclui a análise em edição) |
| Editar respostas e replanejar | Sim |
| Recarregar a página, fechar a aba, reiniciar o servidor | **Não**: plano, progresso, produto, análises e meta se perdem |

Sem localStorage. Persistência autenticada com RLS: Etapa 06.

## Aulas e materiais pendentes

| Referência | Estado |
|---|---|
| Módulo 4 (NUMI), p. 12 | pendente. O catálogo tem o módulo `m-numi-produto` (“NUMI: o produto exclusivo”, 6º da trilha Formação), mas não é numerado como Módulo 4, não há rota de módulo e o catálogo tem 0 aulas. **A equipe precisa confirmar.** |
| Aula de multiplicação de vídeos, p. 14 | pendente |
| Respondendo comentários que vendem (Módulo 8), p. 15 | pendente |
| Passo a passo da PostIQ, p. 13 | pendente (`tutorial-postiq`) |
| Link oficial da PostIQ | pendente (`src/config/postiq.ts`; só https + data de aprovação) |
| 5 prints do B24 | pendentes no manifesto `scale-prints.json` (IDs `t-s-b24-1` a `t-s-b24-5`) |

As transcrições da base da Nina não são aulas navegáveis. O retorno exato da página de aula à tarefa continua pendente
para a Etapa 06.

## Decisões editoriais (a validar pela equipe)

1. Títulos curtos dos 6 critérios do B13 e dos cartões (Gancho / Conteúdo / Chamada; Gancho / Música / Fala) são de
   apoio; o texto oficial aparece inteiro em cada tarefa.
2. B-roll/POV no B19 **não** ganhou “demonstração do produto”: o PDF não diz isso.
3. B19 tarefa extra no 100% IA: condição do PDF mantida; a forma de fazer no perfil IA aguarda validação.
4. B23 100% IA: tarefa `semana-ia` no lugar de `semana-3`; como aplicar ganchos × desenvolvimentos na geração por IA
   ainda não está descrito no PDF.
5. Exemplo de tempo da Dani: oculto até aprovação.
6. Cosmético e Outras: sem linha na tabela da p. 12 (nada inventado).
7. “Amostra gratuita a partir de R$ 10 mil em GMV”: referência metodológica, não regra.
8. Frases de segurança do app (não garantia, não copiar, não dizer que a personagem testou, gancho só se for verdade).
