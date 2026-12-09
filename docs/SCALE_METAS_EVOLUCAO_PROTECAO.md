# MVF SCALE, Etapa 05: metas, evolução, proteção, otimização e Início

Este documento descreve a Etapa 05 de desenvolvimento, que cobre as páginas 15 a 18 do PDF oficial (blocos B26 a B30) e a integração com a página Início.

**Estado:** implementado e testado, mas **só no ambiente de desenvolvimento**.
- O plano continua em memória e some ao recarregar a página.
- A persistência fica para a Etapa 06.
- Nada disso aparece para as alunas reais.

Documentos relacionados:
- `docs/MOTOR_PLANO_SCALE.md`: o motor do plano.
- `docs/SCALE_CONTA_E_TIKTOK_SHOP.md`: o kit de componentes e o inventário de prints.
- `docs/SCALE_PRODUTOS_CONTEUDO_ROTINA.md`: o espaço de trabalho e a calculadora de multiplicação.
- `docs/MVF_SCALE_IMPLEMENTACAO.md`: a matriz de rastreabilidade.

## Princípios mantidos

- **O motor é a única fonte de verdade.** É o motor da Etapa 02 (`buildScalePlan`) que decide se cada bloco aparece, a ordem, a próxima ação, os bloqueios, o progresso e o replanejamento. Esta etapa não criou outro motor, outro catálogo nem outro sistema de progresso.
- **Sem IA e sem relógio.** Nenhum modelo de IA é chamado e nenhum relógio interno é usado. Há um teste que procura `fetch`, DeepSeek, OpenAI, Gemini, `Date.now`, `localStorage` e XP nos módulos novos.
- **Textos oficiais só no catálogo** (`src/lib/plano-scale/catalog.ts`): `THIRTY_DAY_TABLE`, `LEVEL_TABLE`, os itens do B28, a tabela do B29 e os passos do B30. As telas leem esses textos pelo plano montado pelo motor e não têm cópia deles.
- **O que não está no PDF é marcado como proposta complementar.** A lista completa está no fim deste documento.

## Onde está o código

| O quê | Arquivo |
|---|---|
| Atalhos das semanas (proposta) | `catalog.ts` → `THIRTY_DAY_LINKS` |
| Semanas e níveis montados pelo motor | `engine.ts` (`ItemView.weeks`, `ItemView.goal`, `ItemView.levels`) |
| Regras do B28, do B29 e do B30 (puras) | `src/lib/plano-scale/protecao-ajuste.ts` |
| Espaço de trabalho (campos novos) | `src/lib/plano-scale/workspace.ts` (`protection`, `diagnosis`, `optimizations`) |
| Resumo para o Início e links para o mapa | `src/lib/plano-scale/home.ts` |
| Telas do B26 e do B27 | `src/components/plano-scale/kit/goal-blocks.tsx` |
| Telas do B28, do B29 e do B30 | `src/components/plano-scale/kit/protection-blocks.tsx` |
| Início com o plano SCALE | `src/components/dashboard/scale-home.tsx` (carregado sob demanda pelo `dashboard-view.tsx`) |
| Sinal de “existe plano nesta aba” | `src/components/plano-scale/scale-presence.ts` |
| Destino do menu “Plano” | `src/lib/navigation/destinations.ts` → `navHrefFor` |
| Testes (35) | `src/lib/plano-scale/metas-evolucao-protecao.test.ts` |

## B26: Roteiro de 30 dias

O motor escolhe uma das 4 linhas da tabela da p. 16 pela **pergunta 21** e entrega `goal` (o nome da meta) e `weeks`. Cada semana tem o número de 1 a 4, o texto oficial, os atalhos validados e quantos desses blocos já estão concluídos.

| Meta | Semana 1 | Semana 2 | Semana 3 | Semana 4 |
|---|---|---|---|---|
| Primeira venda | Perfil e produto | 20 vídeos em andamento | Completar 20 e ler os números | Repetir o que funcionou ou ver o que precisa mudar |
| Chegar a 2 mil seguidores | Perfil e lives de seguidor todos os dias: chegar a 2 mil | Começar os 20 vídeos do produto | Completar 20 e ler os números | Repetir o que funcionou ou ver o que precisa mudar |
| Vender com constância | Ler números dos produtos atuais | Mais vídeos do que vende | Repost e comentários | Testar um segundo produto pra achar produto campeao |
| Aumentar comissão | Achar o vídeo que mais vendeu | Multiplicar pelo menos 20 videos dele com ganchos e conteudo diferente | Ver o que esta performando melhor | Novo produto candidato a campeão |

Os textos são os do PDF, inclusive os acentos que faltam nele (“campeao”, “videos”, “conteudo”, “esta”). A correção é uma **validação editorial pendente**.

**Na tela:** a meta escolhida, o botão “Trocar meta” (que abre a triagem) e uma linha vertical com as 4 semanas. Não é uma tabela.

**Regras de progressão:**
- Todas as semanas ficam visíveis desde o início.
- Nenhuma semana se conclui com o passar do tempo. Há um teste: o plano calculado 6 meses depois é idêntico.
- O roteiro não cria tarefas. A semana mostra só o estado REAL dos blocos ligados a ela, por exemplo “1 de 1 bloco ligado concluído”.
- Trocar a meta remonta o roteiro e mantém todas as conclusões (teste e cenário T).
- Na meta “2 mil seguidores”, a tela avisa que a orientação sobre lives ainda será validada. Ela não promete prazo.

**Atalhos de cada semana (proposta complementar).** Viram link só se o bloco estiver na jornada ativa:
- “Perfil e produto”: B02 a B06 e B13.
- “20 vídeos”: B19, B21 ou B22, e B23.
- “Ler os números”: B29.
- “Repetir o que funcionou”: B30 e B29.
- “Repost e comentários”: B30 e B24.
- “Novo produto”: B13.
- “Multiplicar”: B23.

## B27: Seu nível

O motor monta `levels` com os 5 níveis, na ordem do método, a partir da **pergunta 9**. Ele usa os IDs estáveis das respostas, nunca valores numéricos, porque as fronteiras da pergunta 9 ainda aguardam a decisão A2.

| Resposta (ID) | Nível | Foco |
|---|---|---|
| `nada` | Iniciante | Primeira venda, um produto |
| `ate_500` | Começando | Repetir o que já vendeu |
| `de_500_a_3_mil` | Em crescimento | Mais vídeos por dia |
| `de_3_a_10_mil` | Avançada | Mais produtos campeões |
| `acima_10_mil` | Escala | Vários produtos e rotina em lote |

**Na tela:** um cartão com o nível atual e o foco, e a lista dos 5 níveis com o atual marcado (`aria-current="step"`). A tela também deixa claro que:
- a faixa é a que a aluna informou, e o app não verifica a comissão;
- não é nível de XP e não muda o acesso dela;
- não aparece na Tribo nem no Ranking.

O botão “Atualizar minha faixa de comissão” abre a triagem; não existe outro campo de comissão.

**O nível não é** XP, matrícula, assinatura, plano comercial nem permissão. “Escala” não libera o produto MVF SCALE. Os testes garantem que:
- `permissions.ts`, `xp.ts` e `economy.ts` não leem o nível;
- só o plano, o primeiro acesso, o Início SCALE e o menu importam o módulo do plano SCALE, e o menu só lê o sinal de presença.

## B28: Para não tomar punição

**Conferência:**
- Os 6 cuidados da p. 17 vêm do catálogo.
- Os itens 1 a 5 são caixas de seleção, marcadas por “Entendi”.
- O 6º (“Recebeu amostra gratuita, poste.”) tem duas respostas honestas: “Entendi” ou “Não recebi amostra (não se aplica agora)”. Nenhuma delas diz que a aluna pediu ou recebeu amostra.
- Essas marcações ficam em `workspace.protection` e **não são progresso**: não há seis registros novos.

**Confirmação:**
- Usa a tarefa canônica única `t-s-b28-confirmar`.
- Só é aceita por `confirmProtection`, que exige `protectionReady`.
- O caminho genérico do “Já fiz” é recusado por `guardProgressAction`, que é chamada pela sessão antes de qualquer ação de progresso. Assim nenhum componente consegue contornar a conferência.
- Abrir a tela, ler ou ver a aula não confirma nada.

**Pré-requisito da venda:** é a regra do motor, a mesma da Etapa 02.
- Toda tarefa com `saleVideo` fica `bloqueada` até a confirmação: hoje, o B12 passo 6 (publicar com o carrinho) e o B24 passo 5 (resposta com o produto marcado).
- `applyProgress` recusa concluir uma tarefa bloqueada. O bloqueio está na lógica, não só no botão.
- **Não bloqueia:** treino (tarefa extra do B19), rotina (B23), produto, conteúdo, aulas, Estúdio e planejamento. Há teste para isso.

**Antecipado:** enquanto não houver confirmação, o B28 aparece antes do primeiro bloco com venda e também na Etapa 8.
- É o mesmo componente, o mesmo estado e o mesmo ID.
- Ao confirmar, a cópia antecipada sai e a Etapa 8 mostra “Feito”.
- Não há XP nem tarefa duplicada.

**Em caso de punição:**
- Mostra o texto do PDF.
- Explica que “continue postando” vale só para o que continua permitido. Não se deve contornar restrição ou suspensão nem criar outra conta.
- Explica que pedir revisão não garante a retirada da punição.
- Tem um botão para a Central de Ajuda existente, onde fica a Nina, sem envio automático de nada.
- A aula “O que fazer se tomar violação” aparece como **pendente**, porque não há ID real no catálogo.
- O aviso diz que os cuidados reduzem riscos e não garantem nada, e que o app não confere vídeos.

## B29: Onde está o erro

**Ferramenta.** A pergunta é “O que você está percebendo nos seus últimos vídeos?”, com as 4 situações da tabela da p. 17, lidas do catálogo:

| Situação (ID) | Onde pode estar o problema | O que fazer |
|---|---|---|
| `retencao_baixa` | Gancho | Novo gancho, com ação |
| `visualiza_nao_clica` | Conteúdo não gerou desejo | Mostre a dor ou o desejo |
| `ctr_alto_conversao_baixa` | O vídeo chama atenção, o produto não fecha a venda | Teste os links nesta ordem: o mais barato, o anunciado, o da loja mais forte. Depois, o produto |
| `ctr_baixo_conversao_alta` | Conteúdo: quem chega compra, mas poucos chegam | Melhorar gancho e vídeo |

**A aluna escolhe a situação.** O app não calcula retenção, CTR nem conversão, e não usa os 4% ou 10% do B13: esses são critérios de PRODUTO, e o PDF não define limites para vídeos (há teste). Não há campos numéricos.

**O resultado** mostra o problema, a orientação, o aviso “É uma hipótese do método, não uma certeza” e os atalhos. O botão “Escolher outra situação” limpa a escolha, mas o histórico fica guardado.

**Escolher uma situação não conclui tarefa.** A tarefa “Abra as métricas dos seus últimos vídeos e compare” continua com “Já fiz” e “Fazer depois”.

**Atalhos (proposta complementar):**
- **Gancho:** B19, Vídeos Virais e Estúdio.
- **Desejo:** B19 e B21 ou B22.
- **Produto ou link:** B13, B12 e Marketplace.
- **Poucos chegam:** B19, B23, B30, Virais e Estúdio.

Os blocos viram link só se estiverem no plano (`planBlockRefs`). As ferramentas passam pelo `safePlanHref` existente, sem rota nova, e voltam ao bloco de origem.

**Progresso único:**
- O B29 aparece na Etapa 8 sempre e na Etapa 5 quando a pergunta 10 é “Sem resultado” ou “Com frequência”.
- As duas posições usam o mesmo ID de tarefa e o mesmo `workspace.diagnosis`.
- Ao replanejar para “Nunca postei”, a cópia da Etapa 5 sai e a da Etapa 8 continua com a conclusão e a escolha (teste e cenário W).

**Destaque:** quando a pergunta 10 é “Sem resultado” ou a pergunta 20 é “Postei e não vendi”, como já fazia o motor.

**Aulas e prints:**
- As duas aulas do Módulo 9 aparecem como pendentes, porque não têm ID real.
- O print “onde ficam as métricas” tem o ID estável `ref-s-b29-prints` no inventário e no manifesto. O PDF não diz quantos prints: os extras usam `-2`, `-3` etc.
- Nenhuma imagem foi inventada.

## B30: Para vender mais com o que já deu certo

**Os 3 passos oficiais** são tarefas do motor, com `needsPriorResult`. A frase “Produto campeão é o que vende todo dia, não o que viralizou uma vez.” fica em destaque. Abaixo dela, a tela mostra o texto do B29, lido do plano, de que um vídeo que não entregou não quer dizer que o produto não vende.

**Para quem ainda não vendeu:**
- Os passos ficam “aguardando” e não podem ser concluídos (é regra do motor).
- A aluna pode ler o conteúdo.
- A tela oferece caminhos para B13, B19, B23 e B29.
- O botão “Já vendi: atualizar minhas respostas” abre a triagem: a situação muda pelas perguntas 7 e 9, que são a fonte canônica. Abrir o B30 não muda nada sozinho.

**Ligação com o B23:**
- Mostra a meta diária já escolhida e leva à calculadora existente.
- Não há segunda calculadora nem cópia da tabela (há teste).
- A tela traz um aviso sobre direitos de música e imagem e diz que o app não posta nem responde pela aluna.

**Anotações da semana (opcional, proposta complementar).** Os campos são produto, vídeo de referência, resultado observado, o que manter e o que mudar.
- Tudo é texto da própria aluna, com limites de tamanho.
- Ficam em `workspace.optimizations`, com no máximo 12 anotações e IDs `otimizacao-N`.
- Não são sincronizadas com o TikTok, não fazem cálculos e não concluem tarefas.

## Integração com o Início

Continua sendo a mesma página `/inicio`, sem segunda página inicial.

**Quando aparece:**
- O servidor decide se o SCALE pode aparecer: `triagemActivation(process.env).enabled`, que só é verdadeiro no desenvolvimento.
- No navegador, só aparece se houver um plano nesta aba (`useScalePresence`).
- O painel SCALE (`scale-home.tsx`) é carregado sob demanda, para não pesar no Início das alunas reais.

**Hierarquia preservada:**
1. Próxima ação.
2. Resumo de execução.
3. Banner da área de membros e ferramentas.
4. Avisos, lives e Tribo.
5. Ajuda.

**Próxima ação:** é o mesmo cartão bordô, com o nome da aluna, a etapa, o bloco, o texto da tarefa e o progresso. Tudo vem de `scaleHomeSummary(plan)`, que lê `plan.nextAction` e `plan.progress`. O Início não calcula nada disso.
- A porcentagem vem de `progressPercent`, a mesma função usada no mapa.
- “Continuar minha jornada” leva a `/meu-plano/scale?tarefa=<id>`. O mapa abre o bloco e rola até a tarefa, mas só se ela existir e não estiver bloqueada (`resolvePlanTarget`).
- “Ver mapa” leva a `/meu-plano/scale`.

**Estados especiais:**
- **Tarefa disponível:** os botões acima.
- **Todas as tarefas adiadas:** “Você deixou N tarefas para depois”, com o botão “Retomar a primeira”.
- **Tudo aguardando:** mostra o motivo dado pelo motor e “Você ainda pode ler os blocos…”.
- **Plano concluído:** só quando não há nada pendente, bloqueado ou aguardando.
- **Sem plano na aba** (por exemplo, depois de recarregar): o Início antigo mais uma nota de desenvolvimento.

**Resumo:**
- **Seu nível no método:** o nível do B27, com a nota “Não é nível de XP”.
- **Sua meta de vídeos:** a meta da calculadora, por dia e por semana. Se não houver escolha, mostra “Você ainda não escolheu” e um link para o B23.
- **Roteiro de 30 dias:** só o nome da meta, com link para o B26.
- **Sua rotina:** manhã, dia de produção e noite, com os textos do B23 resolvidos pelo motor (dia da pergunta 19). O perfil 100% IA recebe o texto de gerar e organizar. A nota “o app não marca o dia como feito” acompanha a rotina.

## Navegação

- **Menu “Plano”:** `navHrefFor` leva a `/meu-plano/scale` só se o servidor autorizou (layout → `AppShell scalePlan`) e existe um plano nesta aba. Caso contrário, leva a `/meu-plano`. O visual do menu não mudou.
- **Mesma sessão:** Início e Plano leem a mesma sessão em memória (`scale-session.ts`).
- **Editar respostas:** volta à triagem oficial, e a nova geração leva de volta ao mapa SCALE.
- **Sem redirecionamentos automáticos entre `/meu-plano`, `/meu-plano/scale` e `/primeiro-acesso`**, portanto sem loop. Sem plano, o mapa SCALE mostra “Nenhum plano nesta sessão”.
- **Alunas reais em produção não mudam:** `triagemActivation` é sempre falso fora do desenvolvimento.
- **Pendência da Etapa 06:** o proxy de autenticação ainda não inclui as rotas SCALE.

## Contratos de dados (espaço de trabalho, Etapa 05)

```ts
protection: { understood: number[] /* 0–4 */; sample: "entendi" | "nao_se_aplica" | null }
diagnosis: { situation: DiagnosisId | null; history: { situation; at }[] /* ≤ 20 */ }
optimizations: { id; product; video; result; keep; change; at }[] /* ≤ 12 */
```

**Ações:**
- `protection-check` e `protection-sample`;
- `set-diagnosis`;
- `save-optimization` e `remove-optimization`.

**Registros antigos:** `workspaceOf` completa com os campos vazios os registros salvos antes desta etapa, e devolve o mesmo objeto quando ele já está completo.

## Progresso e replanejamento

Nenhuma ação desta etapa dá XP.

**Testes de replanejamento:**
- trocar a meta de 30 dias;
- trocar a faixa de comissão;
- passar a vender (perguntas 7 e 9), que libera o B30 e mantém a meta diária;
- deixar de postar, em que o B29 sai da Etapa 5 e mantém a conclusão e o diagnóstico.

A troca de perfil para 100% IA e a volta já eram cobertas pela Etapa 04 e pelo cenário J.

**Registros que deixam de se aplicar** ficam guardados (`inactiveRecords`).

## Armazenamento

Tudo continua **em memória**, dentro do mesmo `ScaleRecord`:
- não há `localStorage` nem `sessionStorage`;
- não há gravação remota nem migration.

Ao recarregar a página, o plano, o espaço de trabalho e a conferência do B28 somem, e o Início volta ao modo antigo com um aviso. A persistência autenticada é da Etapa 06.

## Aulas e prints (pendentes)

| Bloco | Referência | Estado |
|---|---|---|
| B28 | Aula “O que fazer se tomar violação” (o PDF não diz o módulo) | Pendente: sem ID real |
| B29 | “Quais métricas importam” (Módulo 9) | Pendente |
| B29 | “Como ver suas métricas na prática” (Módulo 9) | Pendente |
| B29 | Prints de onde ficam as métricas: `public/jornada/scale/B29/ref-s-b29-prints.webp` (+ `-2`, `-3`…) | Pendente; a quantidade é definida pela equipe |

## Pendências editoriais e de regras externas

- Acentos que faltam no roteiro de 30 dias (“campeao”, “videos”, “conteudo”, “esta”).
- Orientação sobre lives na meta “2 mil seguidores”.
- Fronteiras da pergunta 9 (decisão A2), que definem os níveis.
- B28: as 6 regras e o procedimento de punição precisam ser validados com as políticas do TikTok (`externalReview`). Também falta definir as condições reais de postagem das amostras.
- B29: a tarefa “Abra as métricas…” é uma interpretação (já registrada na Etapa 02).
- B30: os passos ficarem “aguardando” para quem não tem vendas é uma interpretação (já registrada na Etapa 02).

## Melhorias de UX que NÃO estão literalmente no PDF (propostas complementares)

1. Atalhos das semanas do roteiro para blocos existentes (`THIRTY_DAY_LINKS`), com a contagem de blocos ligados concluídos.
2. A pergunta “O que você está percebendo nos seus últimos vídeos?” e os atalhos por situação no B29.
3. A resposta “Não recebi amostra (não se aplica agora)” no 6º cuidado do B28.
4. O texto de cuidado sobre “continue postando” e o aviso de que os cuidados não garantem nada.
5. As anotações da semana no B30.
6. O Início SCALE: o resumo (nível, meta, roteiro, rotina), o “Continuar minha jornada” com link direto para a tarefa e o menu “Plano” condicional.
7. Os rótulos de interface “Manhã”, “Dia de produção” e “Noite”, e os textos de ajuda das telas.
