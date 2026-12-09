# MVF SCALE: documento mestre de implementação

| Campo | Valor |
|---|---|
| Especificação | **FORMULÁRIO DE TRIAGEM – MVF SCALE** (`FORMULÁRIO DE TRIAGEM – MVF SCALE_.pdf`, 19 páginas, fornecido pelo operador e não versionado) |
| Versão do formulário no código | `mvf-scale-triagem-1` (`TRIAGEM_VERSION`) |
| Prevalência | O PDF prevalece sobre especificações antigas **só em triagem e plano**. Ele não autoriza remover outras funcionalidades. |
| Estado | Etapas 01–05 implementadas (desenvolvimento). Etapa 06 implementada e testada **localmente** em 09/12/2026; homologação e lançamento **preparados, não executados** (aguardam autorização). |

**Legenda:**

- ✅ implementado e testado.
- 🟡 estrutura ou contrato pronto; falta conteúdo ou etapa seguinte.
- ⏳ pendente (etapa futura).
- ❓ depende de decisão da equipe.
- 🔒 implementado e testado localmente; **depende de operação remota autorizada** (migration, variáveis, deploy).

Documentar um requisito **não** o marca como implementado.

## As seis etapas

| # | Etapa | Páginas do PDF | Estado |
|---|---|---|---|
| 01 | Primeiro acesso e formulário oficial de triagem | 1–5 (formulário, tabela de respostas), 2 (estrutura da conta), 4 (como o app funciona: fluxo, aceite) | ✅ só no desenvolvimento |
| 02 | Motor determinístico do plano de ação | 4–6 (formato das tarefas, “Shop liberado”, ordem de montagem), 18–19 (casos de teste, tela “Gerando seu plano”) | ✅ só no desenvolvimento (`docs/MOTOR_PLANO_SCALE.md`) |
| 03 | Conta, perfil, crescimento e TikTok Shop | 6–11 (B00–B12) | ✅ só no desenvolvimento (`docs/SCALE_CONTA_E_TIKTOK_SHOP.md`); prints e aulas pendentes |
| 04 | Produtos, conteúdo e rotina de produção | 11–15 (B13–B24) | ✅ só no desenvolvimento (`docs/SCALE_PRODUTOS_CONTEUDO_ROTINA.md`); aulas, prints, PostIQ e validações editoriais pendentes |
| 05 | Metas, evolução, proteção e otimização | 15–18 (B25–B30) | ✅ só no desenvolvimento (`docs/SCALE_METAS_EVOLUCAO_PROTECAO.md`); Início integrado (dev); aulas, prints e validações pendentes |
| 06 | Gestão, integrações, segurança e homologação | 4 (equipe edita textos/links, equipe vê respostas, LGPD), PostIQ (p. 13) e persistência | 🔒 local ✅; remoto não executado (`SCALE_PERSISTENCIA/SEGURANCA/GESTAO/INTEGRACOES/HOMOLOGACAO/LANCAMENTO.md`) |

Os blocos metodológicos são **B00 a B30, sem B20**: o PDF não tem B20, e ele não deve ser criado.

## Onde está o código da Etapa 01

| Peça | Arquivo |
|---|---|
| Perguntas, blocos, opções, condições, uso (equipe × plano) e versão | `src/lib/triagem/questions.ts` |
| Aplicabilidade, validação (nome, WhatsApp), telas, progresso e rascunho | `src/lib/triagem/rules.ts` |
| Estruturação da conta (estados e campos) | `src/lib/triagem/account-setup.ts` |
| Contrato de saída para a Etapa 02 (`buildSubmission`, `TriagemPlanInput`, `TriagemTeamData`) | `src/lib/triagem/contract.ts` |
| Fluxo e estado único (redutor puro) | `src/lib/triagem/flow.ts` |
| Alunas antigas: política e decisão | `src/lib/triagem/legacy.ts` |
| Ativação controlada (só no desenvolvimento) | `src/lib/triagem/activation.ts`; portão no servidor em `src/lib/triagem/access.ts` |
| Cenários de teste A–D (reaproveitados na Etapa 02) | `src/lib/triagem/scenarios.ts` |
| Testes | `src/lib/triagem/triagem.test.ts` |
| Vídeos, regra de conclusão, textos de transição e aviso de dados | `src/config/primeiro-acesso.ts` |
| Rota e telas | `src/app/(app)/primeiro-acesso/page.tsx`, `src/components/primeiro-acesso/*` |
| Modo foco e destino dono | `src/lib/navigation/destinations.ts` (`/primeiro-acesso` em `FOCUS_ROUTE_PREFIXES` e em “Plano”) |

## Como testar localmente

```bash
MVF_DEMO_MODE=true npm run dev     # abra http://localhost:3000/primeiro-acesso
# ou, com conta real no ambiente local:
MVF_TRIAGEM_OFICIAL=true npm run dev
```

Em produção (`NODE_ENV` diferente de `development`) a rota responde **404**, e o fluxo atual (`/onboarding`) continua sendo o caminho das alunas. Login e matrícula continuam exigidos pelo layout da área privada.

## Como cadastrar os vídeos de boas-vindas e da Tribo

1. **Arquivos:**
   - Salve o vídeo em `public/primeiro-acesso/`, por exemplo `boas-vindas.mp4` (`.mp4` ou `.webm`, nomes em minúsculas com hífen).
   - Salve a capa em `.webp` ou `.jpg`. Ela é recomendada porque evita baixar o vídeo antes do play.
   - A legenda `.vtt` é opcional e recomendada.
2. **Cadastro:** em `src/config/primeiro-acesso.ts`, preencha o `source` do vídeo:

   ```ts
   source: { provider: "local", src: "/primeiro-acesso/boas-vindas.mp4", poster: "/primeiro-acesso/boas-vindas.webp", captions: "/primeiro-acesso/boas-vindas.vtt" }
   ```

3. **Regra de conclusão:** `completion` aceita dois valores:
   - `"livre"`: pode continuar a qualquer momento. É o padrão provisório.
   - `"ate_o_fim"`: só libera depois que o vídeo termina.

   O PDF não define percentual mínimo; **não** use 80/90/100% sem decisão da equipe.
4. **Validação:** rode `npm test`. `checkFirstAccessVideos` recusa URL externa, extensão errada e arquivo ausente.
5. **Tamanho:** vídeos grandes devem ir para armazenamento com URL temporária. A infraestrutura dos Vídeos Virais pode ser reaproveitada na Etapa 06. Vídeo grande não deve ficar em `public/`.

**Comportamento do player:**

- Sem autoplay e com `preload="metadata"`.
- Mostra estados de carregando e de erro, com o botão “Tentar de novo”.
- Sem vídeo cadastrado (D166), a tela mostra “Este vídeo estará disponível em breve · Você pode continuar normalmente.” e o Continuar fica **liberado**. O vídeo continua “pendente” (nunca vira assistido) e a tela segue no fluxo; ao cadastrar a mídia, vale a regra `completion` configurada.
- “Simular vídeo assistido (desenvolvimento)” existe **só** onde o servidor liberou, ou seja, no desenvolvimento.

## Matriz de rastreabilidade

### Etapa 01: primeiro acesso e triagem

| ID | Requisito (PDF) | Pág. | Estado | Arquivos / testes | Critério de aceite |
|---|---|---|---|---|---|
| T01 | Fluxo: vídeo de boas-vindas → vídeo da Tribo → “Agora vamos montar o seu plano” → formulário | 1, 4 | ✅ | `flow.ts` (`buildFlow`); teste “ordem” | Ordem fixa; sem perguntas durante o vídeo; sem apresentação obrigatória na comunidade |
| T02 | Tela do vídeo: título, player, controle, carregando, erro, continuar | 1 | ✅ (mídia ❓) | `video-step.tsx`, `primeiro-acesso.ts` | Sem autoplay; sem bypass em produção |
| T03 | Regra de conclusão dos vídeos | — | 🟡 ❓ | `VideoCompletionRule` | PDF não define percentual; padrão “livre” até a equipe validar |
| T04 | Bloco 1: perguntas 1–6 | 1 | ✅ | `questions.ts`; testes de nome, WhatsApp e profissão | Nome obrigatório e editável; WhatsApp BR e internacional; profissão múltipla |
| T05 | Perguntas 3–6 ficam salvas para a equipe e não mudam o plano | 5 | ✅ | `contract.ts` (`teamData` × `planInput`); teste de separação | Nenhum dado de 3–6 no `planInput` |
| T06 | Bloco 2: perguntas 7–10 | 1 | ✅ | `questions.ts` | Afiliada (7) ≠ conta comum; comissão (9) ≠ GMV/renda |
| T07 | Seguidores “0–900” mostrado como “0–999” | 5 | ✅ | opção `de_0_a_999`; teste | — |
| T08 | Bloco 3: pergunta 11 com condicional “Como você quer aparecer?” (várias) | 2 | ✅ | `aparicao`; teste | Só para “Com a minha imagem”; múltipla |
| T09 | 100% IA: nicho de roupas, conteúdo sem fala | 2, 3 | 🟡 | contrato `perfil.modo = "ia_100"` | Caminho de roupas e B15/B22 só na Etapa 02/04 |
| T10 | Pergunta 12 (creator) separada da 7 (afiliada) | 2 | ✅ | `conta_creator` | — |
| T11 | Estruturação da conta: Foto, Nome e @, Bio; “Já fiz” e “Fazer depois”; texto de transição literal | 2 | 🟡 | `account-setup.ts`, `account-setup-step.tsx`; testes | Passar pela tela não conclui; Nome e @ exige os dois dados válidos. Exemplos, modelos e cópia são da Etapa 03 |
| T12 | Bloco 4: 13 pulada sem conta; 15 com “Quais?”; 17 até 3 | 3 | ✅ | `rules.ts`; testes | Pulada fica “não se aplica”, nunca vira “Não” |
| T13 | Perfil 100% IA pula 15–17 | 3 | ✅ | `isAiProfile`; teste | Voltar para “imagem” recupera o rascunho; inaplicável nunca entra no plano |
| T14 | Bloco 5: perguntas 18–21 (numeração canônica) | 3, 4–5 | ✅ | `ref` 18–21; teste | — |
| T15 | Experiência: uma pergunta por tela, bloco e progresso, voltar, alterar | — | ✅ | `first-access-flow.tsx`; teste de navegador | Progresso conta só aplicáveis; edição pela revisão |
| T16 | “A aluna pode editar respostas” | 4 | 🟡 | revisão + `edit` | Remontar o plano mantendo tarefas feitas é da Etapa 02 |
| T17 | Aceite de uso de dados antes de entrar (LGPD) | 4 | 🟡 ❓ | `PRIVACY_NOTICE`, `consent` no estado | Texto e fundamento **aguardam aprovação**; o registro real é da Etapa 06 |
| T18 | Contrato da triagem para o motor | 4–6 | ✅ | `buildSubmission` | Só aplicável e válido; sem IA |
| T19 | Alunas antigas preservadas; nova triagem não forçada | — | ✅ | `legacy.ts`; testes | Plano antigo ≠ triagem concluída; nada inventado |
| T20 | Ativação controlada, produção intacta | — | ✅ | `activation.ts`, `access.ts`; testes | 404 fora do desenvolvimento |

### Etapa 02: motor do plano (✅ só no desenvolvimento)

| ID | Requisito | Pág. | Estado |
|---|---|---|---|
| M01 | Plano = blocos de texto fixos por condição. Sem IA e determinístico | 4 | ✅ `buildScalePlan` (puro, sem IA) |
| M02 | Tarefa = item numerado; parágrafos = explicação; `[x]` substituído pela resposta; linhas “Dev:” ocultas | 4 | ✅ tipos de item, `{nome}`/`{dia}`/`{horas}`/`{quais}`, `devNotes` ocultos |
| M03 | Variável “Shop liberado” (8 com “+ de 1 mil”/“+ de 2 mil” **ou** 7 com “Aprovada sem vendas”/“Já vendi”; ou botão “Cheguei a 1.000 seguidores”) | 5 | ✅ `shopUnlockedVia` + marco (declarado, nunca verificado) |
| M04 | Ordem de montagem: Etapas 0 a 8 e quando cada bloco entra | 6 | ✅ ordem 0–8 testada |
| M05 | “Já fiz” esconde o bloco (fica no histórico) | 6 | ✅ `hideWhenComplete` → histórico |
| M06 | Plano em etapas; Início mostra a próxima tarefa e o progresso | 4 | 🟡 próxima ação e progresso em `/meu-plano/scale`; Início fica para quando ativar |
| M07 | Editar respostas remonta o plano, e as tarefas feitas continuam marcadas | 4 | ✅ “Editar respostas” + replanejar preserva registros |
| M08 | Tela “Gerando seu plano de ação…”: 6 s, 4 etapas, 95% se demorar, erro “Tentar de novo”, retomada | 18–19 | ✅ tela + simulação `?simular=lento|erro` |
| M09 | Casos de teste da p. 18 (cenários A–D em `scenarios.ts`) | 18 | ✅ cenários A–D em `plano-scale.test.ts` |

### Etapa 03: conta, perfil, crescimento e TikTok Shop (⏳)

| ID | Requisito | Pág. | Estado |
|---|---|---|---|
| C01 | B00 Abertura com `[nome]` | 6 | ✅ `OpeningHero` (uma vez por jornada, sem tarefa nem XP) |
| C02 | B01 VPN (pergunta 2 = Não), seguido de B25 | 6–7 | 🟡 interface pronta; B01 **retido** até aprovação operacional (tarefas bloqueadas, plano segue) |
| C03 | B02 Criar conta / B03 Conferir conta (exclusivos) | 7 | ✅ B02 guiado (5 passos) / B03 com 4 verificações; exclusividade testada |
| C04 | Tabela certo × errado com “Está certo” / “Ajustar” (B04–B06), com exemplos em imagem | 7–8 | 🟡 conferência Está certo / Ajustar pronta (`AccountReview`); **exemplos em imagem pendentes** (inventário) |
| C05 | B04 Foto (imagem/IA, com prompt do Gemini) | 8 | 🟡 caminhos real e IA + prompt copiável com 5 cabelos; **exemplos de foto pendentes** |
| C06 | B05 Nome e @: sugestões de @. Só conta com nome e @ certos separadamente | 8 | ✅ 8 modelos preenchidos, @ existente, edição, cópia; nome e @ confirmados separados |
| C07 | B06 Bio: 10 modelos, editar e copiar | 8–9 | ✅ 10 modelos, edição, contagem, salvar, copiar, proteção ao trocar de modelo |
| C08 | B07/B08 Crescimento (meta de 7 dias, botão 1.000 seguidores, destaque do B08 após 7 dias) | 9 | ✅ `GrowthBlock` + marco com confirmação; B08 destacado (motor); histórico preservado |
| C09 | B09–B12 TikTok Shop (bloqueada antes de liberar, prints por passo, aulas do Módulo 9) | 9–11 | 🟡 tutoriais guiados B09–B12, Etapa 3 trancada, B09 com espera real; **33 prints e 4 aulas pendentes** |

### Etapa 04: produtos, conteúdo e rotina (✅ só no desenvolvimento)

| ID | Requisito | Pág. | Estado |
|---|---|---|---|
| P01 | B13 Produto campeão (recolhido se 14 = Sim e uso) | 11 | ✅ implementado e testado: `ChampionBlock`, ferramenta opcional `product-analysis.ts` (CTR 4%, conversão 10% compras÷carrinho, 2.000 criadores, loja com as duas condições, sem nota/aprovação); testes “B13…”, “análise…”; cenários K, N |
| P02 | B14 O que tem em casa (mostra o “Quais?”) / B15 100% IA roupas | 11 | ✅ implementado e testado: `HomeProductsBlock`, `AiGarmentBlock`, `ProductChooser` (escolha por perfil, não conclui); testes “B14…”, “B15…”; cenários K, L |
| P03 | B16 Comprar ou amostra (exceto IA) / B17 Categorias (tabela) / B18 NUMI | 11–12 | 🟡 interface pronta e testada (`SampleBlock`, `CategoriesBlock`, `NumiBlock`; cenários K, M). **Aguardando validação editorial:** R$ 10 mil de GMV, Cosmético/Outras sem linha. **Aguardando conteúdo:** referência real do Módulo 4 |
| P04 | B19 Estrutura do vídeo (tarefa extra para “Nunca postei”) / B21 Jeito de aparecer / B22 100% IA (PostIQ) | 12–13 | 🟡 B19 e B21 ✅ (`VideoStructureBlock`, `AppearBlock`; testes; cenários K, O). B22: estrutura pronta, **aguardando** link e passo a passo da PostIQ (`src/config/postiq.ts`, sem botão até aprovar); tarefa extra no 100% IA aguarda validação |
| P05 | B23 Método 30-30-30 + multiplicação (tabela, gráfico, horas da pergunta 18 sem limitar) / B24 Comentários | 13–15 | 🟡 B23 ✅ (`RoutineBlock`, `MultiplicationTool`, fonte única `MULTIPLICATION_PLANS`, 8 linhas testadas, reserva, variante IA; cenários L, P, Q). B24 ✅ tutorial + 3 ganchos copiáveis (cenário O). **Aguardando conteúdo:** aula de multiplicação, aula do Módulo 8, 5 prints do B24; exemplo de tempo da Dani aguarda aprovação |
| P06 | Integração produto ↔ Marketplace ↔ Virais ↔ Estúdio, com volta ao plano | — | ✅ `safePlanHref`, `goTo` + `returnPoint`, `studio/seed` existente; cenário R. Categorias ↔ Marketplace/Virais **aguardando dados** (categorias vazias no catálogo real) |
| P07 | Espaço de trabalho (produto, análises, meta) sem segundo progresso | — | ✅ `workspace.ts` no `ScaleRecord`, preservado ao replanejar; **aguardando persistência** (Etapa 06) |

### Etapa 05: metas, evolução, proteção e otimização (✅ só no desenvolvimento)

| ID | Requisito | Pág. | Estado |
|---|---|---|---|
| E01 | B25 Maior trava (6 textos fixos, na Etapa 0) | 15 | ✅ `BlockerCard` com atalho validado (B13/B23/B29) |
| E02 | B26 Roteiro de 30 dias (4 metas × 4 semanas) | 15–16 | 🟡 ✅ interface e testes (`ThirtyDayBlock`, `weeks` no motor, sem conclusão por tempo; cenários S, T). **Validação editorial:** acentos do PDF, orientação sobre lives, atalhos das semanas (proposta) |
| E03 | B27 Nível pela comissão (5 níveis) | 16 | 🟡 ✅ interface e testes (`LevelBlock`, `levels` no motor, separado de XP/permissões; cenário U). **Decisão A2:** fronteiras da pergunta 9 |
| E04 | B28 Punição (antes do 1º vídeo de venda) | 17 | 🟡 ✅ conferência dos 6 cuidados + confirmação canônica única (`confirmProtection`; `guardProgressAction` impede o “Já fiz” genérico); vendas bloqueadas no motor; cenário V. **Aguardando:** aula de violação, validação das regras do TikTok e das condições de amostra |
| E05 | B29 Onde está o erro (destaque; Etapas 5 e 8 com progresso único) | 17–18 | 🟡 ✅ ferramenta de 4 situações escolhidas pela aluna (sem limites inventados), estado e progresso compartilhados; cenário W. **Aguardando:** 2 aulas do Módulo 9 e prints das métricas (`ref-s-b29-prints`) |
| E06 | B30 Vender mais com o que deu certo (3 passos) | 18 | ✅ passos aguardando sem vendas (motor), situação só pela triagem, ligação com a calculadora do B23, anotações opcionais; cenário X |
| E07 | Integração com o Início (próxima ação, progresso, nível, meta, rotina, roteiro) | — | ✅ (dev) `scale-home.tsx` + `scaleHomeSummary` (nada recalculado), link direto à tarefa (`resolvePlanTarget`), menu “Plano” condicional (`navHrefFor`); cenários Y, Z. Proposta complementar de UX |

### Revisão dos 30 blocos (Etapa 05)

| Bloco | Condição | Interface | Referências/pendências |
|---|---|---|---|
| B00 | sempre | `OpeningHero` | — |
| B01 | fora do Brasil | guiado; **retido** (aguarda aprovação operacional) | aprovação editorial |
| B02–B06 | regras da conta (p. 7–8) | guiados / editores do kit | prints; exemplos de foto |
| B07–B08 | Shop não liberado | `GrowthBlock` / guiado; destaque do B08 após 7 dias | — |
| B09–B12 | Etapa 3 (Shop) | guiados; B12 passo 6 = venda (B28 antes) | prints (24); aulas do Módulo 9 |
| B13–B18 | Etapa 4 | Etapa 04 | Módulo 4; R$ 10 mil; Cosmético/Outras; categorias reais |
| B19, B21, B22 | Etapa 5 | Etapa 04 | PostIQ; tarefa extra no 100% IA |
| B20 | **não existe** (teste) | — | — |
| B23–B24 | Etapa 6 | Etapa 04; B24 passo 5 = venda (B28 antes) | aula de multiplicação; Módulo 8; 5 prints; exemplo da Dani |
| B25 | sempre, **Etapa 0** (teste) | `BlockerCard` | — |
| B26–B27 | sempre, Etapa 7 | Etapa 05 | ver E02, E03 |
| B28 | sempre; antecipado antes da 1ª venda (teste) | Etapa 05 | ver E04 |
| B29 | sempre na Etapa 8; também na 5 (pergunta 10); progresso único (teste) | Etapa 05 | ver E05 |
| B30 | sempre, Etapa 8 | Etapa 05 | — |

Nenhum bloco usa mais o renderizador genérico por falta de interface. Ele só serve para os itens dos blocos guiados. Nenhuma etapa genérica foi abandonada.

### Etapa 06: gestão, integrações, segurança e homologação (🔒 local ✅, remoto não executado)

| ID | Requisito | Pág. | Estado |
|---|---|---|---|
| G01 | Persistência real da triagem (rascunho, versão, aceite) com RLS | 4 | 🔒 migration `20261208120000` (proposta local), store do servidor, revisão otimista, sem fallback em memória; 40 + 16 testes PGlite (`SCALE_PERSISTENCIA.md`) |
| G01b | Plano, progresso e espaço de trabalho entre aparelhos | 4, 19 | 🔒 `scale_records` + histórico; comandos reaplicados no servidor com hora do servidor; corrida de 2 aparelhos testada |
| G02 | Equipe vê as respostas (cuidado com WhatsApp, renda e comissão) | 4 | 🔒 Gestão real `/gestao/alunas`: `students:read`; perguntas 3–6 só `students:sensitive` + clique, auditado. ❓ matriz a aprovar |
| G03 | Equipe edita textos e links sem dev | 4 | 🟡 ✅ camada editorial (texto separado de regra) + painel “Metodologia SCALE” (demo) + CLI `scale-editorial`; publicação por arquivo aprovado + deploy (sem edição direta em produção — decisão D164) |
| G04 | Acesso MVF e SCALE pelo e-mail da compra | 4 | ✅ Kiwify (e-mail da compra → matrícula); SCALE exige matrícula ativa no banco e no servidor; revogação imediata |
| G05 | PostIQ (link e passo a passo da equipe) | 13 | 🟡 sem botão enquanto `url: null`; ❓ link e tutorial |
| G06 | Aulas e prints citados nas linhas “Dev:” | vários | 🟡 11 aulas sem ID no catálogo (0 aulas cadastradas); 39 prints, 0 entregues (`SCALE_INTEGRACOES.md`) ❓ materiais |
| G07 | Proxy e rotas protegidas | — | ✅ `/primeiro-acesso` no pré-filtro; teste: toda pasta de `(app)` é privada; Actions reautorizam |
| G08 | Ativação controlada (grupo, alunas antigas) | — | 🔒 portão `decideScaleGate` + `scale_rollout` + CLI `scale:rollout`; antigas: `manter` (A7 ✅ D175) |
| G09 | Vídeos do primeiro acesso em armazenamento privado | 2 | 🟡 ✅ `provider: "privado"` + URL assinada de 1 h; ❓ mídia e regra A5 |
| G10 | Nina e TXT protegido | — | 🔒 Gestão real lê atendimentos sem dado técnico; TXT só equipe, só encerrado; base da Nina não atualizada (portão) |
| G11 | Preflight e verificação do banco | — | ✅ preflight conhece `MVF_SCALE_*`/`MVF_GESTAO_MODE` (sem imprimir valores); `scale_estado_somente_leitura.sql` testado em transação READ ONLY |
| G12 | Homologação com várias contas e celular físico | — | ⏳ roteiro H1–H19 pronto (`SCALE_HOMOLOGACAO.md` §7); **não executado** |
| G13 | Lançamento | — | ⏳ plano de 17 passos e reversão sem migration destrutiva (`SCALE_LANCAMENTO.md`); **não executado** |

## Ambiguidades do PDF (registradas, não decididas sozinho)

1. **Numeração do Bloco 5.** O formulário (p. 3) reinicia em 15; a tabela (p. 4–5) usa 18–21. **Adotado:** 18–21.
2. **Renda (pergunta 5).** “De R$ 2.501 a R$ 3.500” e “De R$ 3.500 a R$ 5.000” se sobrepõem em R$ 3.500. Os rótulos foram mantidos como no PDF, e a correção editorial fica pendente.
3. **Seguidores (pergunta 8).** “+ de 1 mil” e “+ de 2 mil” se sobrepõem. **Proposta:** os rótulos “De 1.000 a 1.999” e “2.000 ou mais”, com os IDs preservando os grupos do PDF. Falta confirmar.
4. **Comissão (pergunta 9).** As fronteiras “até R$ 500” / “R$ 500 a 3 mil” e “3 mil” / “3 a 10 mil” se sobrepõem. As 5 categorias foram mantidas, e a fronteira fica a validar.
5. **Objetivo (pergunta 6)** não tem opções no PDF. Por isso virou texto livre até a equipe definir.
6. **Melhor dia (pergunta 19).** O PDF diz só “Dias da semana”. **Interpretação inicial:** um dia (escolha única), porque o B23 fala em gravação “toda [dia]”.
7. **Profissão (pergunta 4).** O PDF diz “múltipla escolha”; a pergunta permite mais de uma opção.
8. **Vídeos:** o PDF não define percentual mínimo, duração nem conteúdo.
9. **“Sem conta” para pular a pergunta 13:** adotada a mesma condição do B02 (12 = “Ainda não tenho conta” **ou** 8 = “Sem perfil”).
10. **Aceite de dados (LGPD):** o PDF pede aceite “antes de entrar no app”. Na Etapa 01 ele está na tela “Agora vamos montar o seu plano”, antes do Bloco 1 (nenhuma resposta é coletada antes). Falta confirmar a posição e o texto.
11. **Itens marcados como proposta:** “Os itens desta seção são proposta, a confirmar antes de desenvolver” (p. 4) vale para toda a seção “Como o app funciona”.
12. **Tipografia do PDF:** a pergunta 9 tem caracteres corrompidos na extração (“R 500, 𝑅…”). Os valores foram reconstruídos pela tabela da p. 5.

## Decisões que exigem aprovação da equipe

| # | Decisão | Proposta atual |
|---|---|---|
| A1 | Rótulos de seguidores (8) | “0–999”, “De 1.000 a 1.999”, “2.000 ou mais” |
| A2 | Fronteiras de renda (5) e de comissão (9) | Textos do PDF, sem mudança, até a correção |
| A3 | Formato da pergunta 6 | Texto livre (até 280 caracteres) |
| A4 | Pergunta 19: um dia ou vários | Um dia |
| A5 | Regra de conclusão dos vídeos | ✅ **Aprovado (D166):** sem mídia, continua; com mídia, regra `completion` (“livre” hoje) |
| A6 | Texto e fundamento do aviso de dados, e posição do aceite | Proposta `proposta-2026-12-09-v4` em `PRIVACY_NOTICE` (D177), aguarda aprovação e revisão jurídica (`docs/PRIVACIDADE_MATRIZ.md`); perguntas 3–6 obrigatórias por decisão empresarial |
| A7 | Alunas antigas: convidar para a nova triagem ou não | ✅ **manter** (D175, substitui a proposta D167): plano anterior, sem convite nem migração; `SCALE_LEGACY_DECISION` + `MVF_SCALE_LEGACY=manter` |
| A8 | WhatsApp obrigatório | Obrigatório, como no formulário |
| A9 | Ativação em produção | Só depois da homologação (`SCALE_HOMOLOGACAO.md`) e das aprovações em `src/config/scale-lancamento.ts` |
| A10 | Matriz de permissões da equipe (quem vê respostas e dados das perguntas 3–6) | `SCALE_SEGURANCA.md` §2 |
| A11 | Publicação de textos da metodologia | arquivo aprovado + CLI + deploy (D164) |

## Revisão para produção (09/12/2026, D168)

30 blocos (B00–B30, sem B20), 9 etapas (0–8), 21 perguntas. Situação do texto: 24 `texto_pdf`, 5 `texto_pdf_a_validar`
(B21, B23, B28, B29, B30), 1 retido (B01).

| Item | Risco para a aluna | Tratamento em produção |
|---|---|---|
| B01 (VPN para quem mora fora) | orientação operacional não aprovada | **fora do plano** até aprovar (não conta no progresso) |
| `externalReview` em B01, B02, B03, B07, B09, B10, B11, B12, B13, B16, B22, B28 | regras/telas do TikTok podem ter mudado | aviso neutro + adequações de texto D171 (B12 sem “quartas”, B16 sem R$ 10 mil, B13 como critério do método, B07/B09–B11/B28 sem garantia, B02/B03 como recomendação); B01 retido; metodologia aprovada (D174) |
| B21, B23, B28, B29, B30 (`texto_pdf_a_validar`) e `devNotes` (interpretações) | interpretação do PDF | aprovadas com a metodologia (D174) |
| 11 aulas de apoio sem ID | nenhum (link nunca quebrado) | “Ainda não disponível no app” |
| 39 prints | nenhum | “Imagem de apoio deste passo em breve” (sem imagem inventada) |
| PostIQ (B22) | nenhum | “Em breve”, sem botão |
| Vídeos do primeiro acesso | antes bloqueava a aluna | resolvido (D166) |

Nada disso bloqueia o resto da jornada: tarefas ficam disponíveis pelas mesmas regras do motor.

## Pendências de conteúdo

- Vídeos de boas-vindas e da Tribo, com capa e legenda.
- Texto aprovado do aviso de dados.
- Exemplos certo × errado em imagem (B03–B04).
- Os prints de cada passo e as aulas citadas nas linhas “Dev:” (Módulos 4, 8 e 9).
- Link e passo a passo da PostIQ.
- Vídeo da aula de multiplicação.
- Aula “O que fazer se tomar violação” (B28) e aulas “Quais métricas importam” e “Como ver suas métricas na prática” (B29, Módulo 9).
- Prints de onde ficam as métricas (B29, `ref-s-b29-prints`).

## Inventário consolidado para a Etapa 06

**Desenvolvimento implementado (só no desenvolvimento):** Etapas 01–05. Os 30 blocos têm interface, o Início está integrado e o menu “Plano” é condicional.

**Conteúdo aguardando fornecimento:**
- vídeos de boas-vindas e da Tribo;
- prints das Etapas 03 e 04 (B09, B11, B12, B24, exemplos do B04) e das métricas (B29);
- aulas oficiais dos Módulos 4, 8 e 9, aula de multiplicação e aula de violação, com IDs reais no catálogo;
- link e tutorial da PostIQ;
- categorias dos produtos oficiais e dos vídeos virais.

**Validação editorial:**
- B01;
- decisões A1–A9;
- títulos de apoio dos passos;
- acentos do roteiro de 30 dias;
- orientação sobre lives;
- R$ 10 mil de GMV;
- Cosmético/Outras;
- tarefa extra no perfil 100% IA;
- ganchos do perfil IA no B23;
- exemplo de horário da Dani;
- as propostas complementares de UX (`docs/SCALE_METAS_EVOLUCAO_PROTECAO.md`);
- confirmação do Módulo 4.

**Validação de regras externas:** os textos com `externalReview` (VPN, cadastro e regras do TikTok Shop, 1.000 seguidores, políticas de violação do B28, condições de amostra).

**Feito na Etapa 06 (local):** persistência (G01/G01b), proxy (G07), Gestão real (G02), camada editorial (G03), portão
e grupo controlado (G08), vídeos privados (G09), preflight e verificação (G11). Ver a matriz acima.

**Ainda pendente (depende de autorização ou de material):** aplicar a migration e configurar variáveis na homologação,
roteiro H1–H19 com várias contas, celular físico, guia da Nina para as telas SCALE no momento da ativação, aprovação
da matriz de permissões (A10), aviso de dados (A6), alunas antigas (A7), materiais (aulas, prints, vídeos, PostIQ).

## Alunas antigas e compatibilidade

- `/onboarding`, o motor atual (`src/lib/personalization`), `PlanProvider`, progresso, XP, favoritos, matrículas e permissões **não foram alterados**. A triagem nova não lê nem grava nada disso (há teste).
- Plano da versão anterior **não** conta como triagem nova concluída. Campos novos ficam pendentes. Só o nome pode virar sugestão editável (`legacyDraft`).
- Política ativa: `nao_exigir`. Nenhuma aluna é redirecionada. No modo persistido (Etapa 06) isso é `MVF_SCALE_LEGACY=manter` (padrão): quem tem plano antigo e nenhum dado SCALE continua no fluxo atual. `convite` (D167) segue implementado, mas só liga com uma nova decisão registrada (`SCALE_LEGACY_DECISION`) E a variável (D175).
- Fonte única: até a Etapa 02, a triagem nova não escreve no `OnboardingProfile`. Na Etapa 02 ela passa a ser a fonte das respostas do plano, e o perfil v1 fica só como histórico, sem dois valores ativos para a mesma informação.

## Integração com a Etapa 02

`buildSubmission(answers, setup)` devolve `{ planInput, teamData, consolidation }` só quando todas as respostas aplicáveis são válidas. O motor deve:

- ler **só** `planInput`, em que `null` significa “não se aplica” (nunca “Não”);
- calcular “Shop liberado” e montar B00–B30 (sem B20) pelas condições das p. 5–18;
- tratar `estruturaConta` como declarações (“Já fiz” etc.), decidindo quais tarefas ficam concluídas;
- persistir respostas e plano antes de mostrar “Seu plano está pronto” (p. 19);
- nunca chamar IA.

Feito na Etapa 02 (`docs/MOTOR_PLANO_SCALE.md`): “Concluir triagem” abre a tela “Gerando seu plano de ação…”, que monta e salva (em memória) e leva a `/meu-plano/scale`, só no desenvolvimento.

**Resolvido na Etapa 06:** `/primeiro-acesso` entrou no pré-filtro do proxy (`/meu-plano/scale` já era coberto por `/meu-plano`); teste novo exige que toda pasta de `src/app/(app)` seja privada. A persistência real é a da D162 (`SCALE_PERSISTENCIA.md`).
