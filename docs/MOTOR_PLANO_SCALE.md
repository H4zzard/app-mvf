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

Nada vai para localStorage (proibição 4). Persistência autenticada com RLS é da **Etapa 06**.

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

## Pendências

- Aulas citadas pelo PDF: todas `catalogLessonId: null` (o catálogo do app ainda não tem as aulas); aparecem como
  pendentes. Prints: pendentes (`printPending`), sem imagem inventada.
- B01 aguarda aprovação operacional (VPN). PostIQ (B22) e seletores (B03, B06, B23) são “ferramenta futura”.
- **Proxy de autenticação (Etapa 06):** em produção, `/primeiro-acesso` e `/meu-plano/scale` respondem 200 com
  redirecionamento por streaming para quem não está logada, em vez de 307 no proxy. O portão do servidor continua
  fechando o acesso (404). Incluir as rotas no pré-filtro do proxy na Etapa 06.
- Conteúdo detalhado dos blocos e interface final: Etapas 03–05.
