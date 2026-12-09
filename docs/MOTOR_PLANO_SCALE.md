# Motor do plano MVF SCALE (Etapa 02)

Monta o plano de ação a partir da triagem oficial (Etapa 01). É **determinístico e sem IA**: as mesmas respostas e o
mesmo progresso sempre geram o mesmo plano. **Só no desenvolvimento** (mesmo portão do `/primeiro-acesso`); em produção
`/meu-plano/scale` responde 404 e o Meu Plano atual não muda.

Fonte: PDF de triagem MVF SCALE, p. 4–19. Requisitos e estado em `docs/MVF_SCALE_IMPLEMENTACAO.md`; decisão D158.

## Onde está

| Peça | Arquivo |
|---|---|
| Contratos (blocos, itens, progresso, visão do plano) | `src/lib/plano-scale/types.ts` |
| Catálogo B00–B30 (sem B20), textos do PDF, tabelas, aulas citadas | `src/lib/plano-scale/catalog.ts` |
| Condições nomeadas (`RuleId`) e “Shop liberado” | `src/lib/plano-scale/rules.ts` |
| Motor (`buildScalePlan`), estados de tarefa, próxima ação | `src/lib/plano-scale/engine.ts` |
| Progresso (“Já fiz”, “Fazer depois”, marco 1.000, semente da triagem) | `src/lib/plano-scale/progress.ts` |
| Armazenamento (contrato + adaptador em memória) | `src/lib/plano-scale/storage.ts` |
| Geração idempotente e linha do tempo da tela | `src/lib/plano-scale/generation.ts` |
| Equivalências com o plano antigo (vazio: nenhuma comprovada) | `src/lib/plano-scale/legacy-map.ts` |
| Testes | `src/lib/plano-scale/plano-scale.test.ts` |
| Sessão no navegador, tela “Gerando…”, visão do plano | `src/components/plano-scale/*` |
| Rota | `src/app/(app)/meu-plano/scale/page.tsx` |

Os módulos de `src/lib/plano-scale` são puros (imports relativos `.ts`, sem React, sem rede, sem `Date` interno:
`now` chega por parâmetro).

## Como funciona

1. A triagem entrega `buildSubmission(...)`. O motor lê **só** `planInput` (WhatsApp, renda, ocupação e objetivo nunca
   entram no plano nem no armazenamento).
2. `buildScalePlan(input, progress, { now })` percorre o catálogo na ordem oficial das Etapas 0–8 e aplica cada bloco
   pela sua condição (`appliesWhen`). O catálogo só tem conteúdo; as condições vivem em `rules.ts`.
3. Cada item tem um tipo: explicação, tarefa, escolha, confirmação, alternativas, checklist, aula, referência visual,
   tabela ou ferramenta futura. Só **tarefa** e **confirmação** têm progresso (ID `t-s-<bloco>-<chave>`, estável).
4. Variáveis do texto (`{nome}`, `{dia}`, `{horas}`, `{quais}`) são substituídas pela resposta. Linhas “Dev:” do PDF
   ficam em `devNotes` (metadados) e nunca aparecem para a aluna.

### Shop liberado (p. 5)

Liberado quando a pergunta 8 é “+ de 1 mil”/“+ de 2 mil”, **ou** a 7 é “Aprovada sem vendas”/“Já vendi”, **ou** a aluna
marca “Cheguei a 1.000 seguidores”. Limite configurável em `SHOP_FOLLOWER_THRESHOLD`. É **declarado**: o app nunca
diz que verificou a conta (`affiliateApprovalVerified: false`). O marco não conclui cadastro, vitrine nem carrinho e
não muda a situação de afiliada.

Sem Shop, a Etapa 3 aparece **bloqueada** (“Libera com 1.000 seguidores”) e suas tarefas não podem ser concluídas.
As etapas seguintes não ficam bloqueadas; só tarefas marcadas `requiresShop` (ex.: B24 passo 5).

### Estados de tarefa (precedência)

`concluida` › `bloqueada` (Shop ou vídeo de venda antes do B28) › `aguardando_resultado` (B30 sem venda anterior) ›
`adiada` › `disponivel`.

- **Já fiz** conclui só aquela tarefa. O bloco termina quando todas as aplicáveis terminam; blocos “até Já fiz”
  (B03–B06) vão para o histórico.
- **Fazer depois** adia sem concluir e sem XP.
- **Próxima ação**: a primeira tarefa disponível na ordem metodológica (pula bloqueadas e adiadas). Se só restam
  adiadas: “retomar”. Se só restam aguardando resultado: “aguardando”. Senão: concluído.

### Regras especiais

- **B02 × B03** exclusivos. **B05** separa nome e @. Modelos de @ (8) e de bio (10) são alternativas, não tarefas.
- **B08** em destaque 7 dias depois do início do crescimento (`growthStartedAt`, gravado na geração).
- **B11** sem resposta de vitrine (pergunta pulada) mostra “informação pendente”, nunca “Sim”.
- **B13** recolhido quando 14 = “Sim e uso” (recolhido **não** é concluído).
- **B28** aparece **antes** do primeiro bloco com tarefa de vídeo de venda enquanto não for confirmado, e essas
  tarefas ficam bloqueadas até a confirmação.
- **B29** também aparece na Etapa 5 (em destaque com “postei sem resultado” ou trava “postei e não vendi”), com **um
  único** ID de progresso nos dois lugares.
- **B26** escolhe a linha pela pergunta 21; **B27** o nível pela 9 (“Escala” não é plano comercial).

## Progresso, replanejamento e legado

- Registros nunca são apagados. Mudou a resposta e uma tarefa deixou de se aplicar? Ela vai para
  `inactiveRecords` e volta concluída se a resposta voltar.
- Variantes têm IDs distintos: foto real (`b04-img-*`) ≠ personagem IA (`b04-ia-*`).
- A estruturação da conta marcada como concluída na triagem conclui as tarefas da variante atual (fonte `triagem`).
- **XP não muda** nesta etapa. `LEGACY_EQUIVALENCES` está vazio: nenhuma atividade do plano antigo tem equivalência
  comprovada com tarefas SCALE.

## Armazenamento (o que sobrevive)

Só existe o adaptador **em memória**. Guarda `planInput`, progresso, versões (`engineVersion`, `methodologyVersion`,
`triagemVersion`) e o estado da geração; o plano é recalculado.

| Situação | Sobrevive? |
|---|---|
| Navegar entre telas do app | Sim |
| Recarregar, fechar a aba, reiniciar o servidor | **Não** |

Nada vai para localStorage (proibição 4).

**Etapa 06 (D162):** com o portão em modo `persistido`, o mesmo registro vai para o Supabase (`scale_records`, histórico
em `scale_plan_history`) só pelo servidor: `composeRecord` (extraído de `generatePlan`) monta o registro a partir das
respostas GRAVADAS; os comandos do navegador (`commands.ts`) são intenções aplicadas pelo motor com a hora do servidor
e revisão otimista. O adaptador em memória continua só para o desenvolvimento. Ver `docs/SCALE_PERSISTENCIA.md`.

| Situação (modo persistido) | Sobrevive? |
|---|---|
| Recarregar, fechar a aba, outro aparelho | Sim (respostas, cursor, plano, progresso, espaço de trabalho) |
| Falha do banco | Nada é fingido: erro visível com “Tentar de novo”; sem cair para a memória |

## Tela “Gerando seu plano de ação…” (p. 18–19)

Tela cheia, sem menu. 6 s de animação, uma etapa a cada 1,5 s, montagem e gravação reais ao mesmo tempo. Se demorar,
para em 95%; 100% e “Seu plano está pronto” + “Ver meu plano” só com o plano salvo. Erro: “Não conseguimos montar seu
plano agora” + “Tentar de novo” (idempotente, sem perder respostas). Respeita `prefers-reduced-motion`; anúncios em
`aria-live`. Ao voltar com o plano já salvo, abre direto.

Simulação no desenvolvimento: `/primeiro-acesso?simular=lento` ou `?simular=erro` (só na primeira tentativa).

## Como testar

```bash
npm test                       # inclui src/lib/plano-scale/plano-scale.test.ts
MVF_DEMO_MODE=true npm run dev # /primeiro-acesso → Concluir triagem → Gerando… → /meu-plano/scale
```

## Etapa 03 (extensões do motor, sem segundo catálogo)

- Itens ganharam campos opcionais: `title` / `expected` (textos de APOIO do app, a validar), `related` (atalhos
  internos, resolvidos só para blocos/etapas presentes no plano), `waitsFor` (B09 8–9 depois do 7), `approvalStep`
  (B09 7), `support` (B10 3). `pickTextBy.links` liga a trava (B25) ao bloco citado.
- Bloco com `editorial: "aguarda_aprovacao_operacional"` (B01): tarefas `bloqueada` (“Orientação aguardando aprovação
  da equipe.”); a próxima ação pula. Por isso, no cenário A a próxima ação passou a ser o B02.
- `aguardando_resultado` não pode ser concluída (`applyProgress` recusa).
- Histórico: com o marco, B07/B08 entram com o motivo `marco_mil_seguidores`.
- `PlacedBlock.externalReview` expõe a regra externa a validar (só informativo).
- `concludeMany` (tudo ou nada) para “Está certo”; `reviewTaskIds` (profile-kit) mapeia foto/nome/@/bio → tarefas
  canônicas da variante. Semente da triagem usa `nomeConfirmado` / `arrobaConfirmado` (contrato).
- Interface e materiais: `docs/SCALE_CONTA_E_TIKTOK_SHOP.md`.

## Etapa 04 (extensões do motor, sem segundo catálogo)

- `awaitingApproval` em item do catálogo: o conteúdo fica no catálogo, fora do plano (B23 “tempo da Dani”).
- B23: `semana-3` só no perfil com a própria imagem; tarefa nova `t-s-b23-semana-ia` no 100% IA (texto do PDF). O
  item de leitura `ia` saiu. `seletor` virou `escolha` (calculadora implementada; não é tarefa).
- `MULTIPLICATION_PLANS` é a fonte estruturada da p. 14; `MULTIPLICATION_TABLE` deriva dela.
- Novos `related`: B14 → B13/B16, B15 → B13, B16-4 → B13, B23 noite → B24, B24-5 → B12. Nova referência
  `tutorial-postiq` (pendente) no B22.
- `ScaleRecord.workspace` (opcional) guarda escolhas práticas e é copiado na geração. O motor não lê o espaço de trabalho.
- Interface e materiais: `docs/SCALE_PRODUTOS_CONTEUDO_ROTINA.md`.

## Etapa 05 (extensões do motor, sem segundo catálogo)

- B26: `ItemView.goal` e `ItemView.weeks` (4 semanas da pergunta 21, atalhos de `THIRTY_DAY_LINKS` validados como
  `related`, `relatedDone` = blocos ligados concluídos). Nenhuma semana tem estado próprio nem depende de data.
- B27: `ItemView.levels` (5 níveis em ordem, o atual marcado pela pergunta 9).
- B28: a confirmação só pela conferência (`protecao-ajuste.ts`); a regra de venda continua aqui (`saleVideo`).
- Inventário de prints: referência visual com `printPending` fora do B04 vira `ref-s-<bloco>-<chave>` (B29).
- Início: `home.ts` só LÊ o plano (`scaleHomeSummary`, `progressPercent`, `resolvePlanTarget`).
- Interface e materiais: `docs/SCALE_METAS_EVOLUCAO_PROTECAO.md`.

## Pendências

- Aulas citadas pelo PDF: todas `catalogLessonId: null` (o catálogo do app ainda não tem as aulas); aparecem como
  pendentes. Prints: pendentes (`printPending`), sem imagem inventada.
- B01 aguarda aprovação operacional (VPN). PostIQ (B22) aguarda link e passo a passo (sem botão até lá).
- Proxy: resolvido na Etapa 06 (`/primeiro-acesso` no pré-filtro; `/meu-plano/scale` coberto por `/meu-plano`).
- Interfaces dos 30 blocos: Etapas 03–05. Persistência: Etapa 06, local; aplicar a migration é portão
  (`docs/SCALE_HOMOLOGACAO.md`).
- Textos: camada editorial (`src/content/scale-editorial.json`, D164); `BLOCKS = applyEditorial(STRUCTURAL_BLOCKS, …)`.
  Regras e IDs nunca mudam pelo editorial.
