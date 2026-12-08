# MVF SCALE: documento mestre de implementação

| Campo | Valor |
|---|---|
| Especificação | **FORMULÁRIO DE TRIAGEM – MVF SCALE** (`FORMULÁRIO DE TRIAGEM – MVF SCALE_.pdf`, 19 páginas, fornecido pelo operador e não versionado) |
| Versão do formulário no código | `mvf-scale-triagem-1` (`TRIAGEM_VERSION`) |
| Prevalência | O PDF prevalece sobre especificações antigas **só em triagem e plano**. Ele não autoriza remover outras funcionalidades. |
| Estado | Etapa 01 entregue em 08/12/2026, só no desenvolvimento. Etapas 02 a 06 pendentes. |

**Legenda:**

- ✅ implementado e testado.
- 🟡 estrutura ou contrato pronto; falta conteúdo ou etapa seguinte.
- ⏳ pendente (etapa futura).
- ❓ depende de decisão da equipe.

Documentar um requisito **não** o marca como implementado.

## As seis etapas

| # | Etapa | Páginas do PDF | Estado |
|---|---|---|---|
| 01 | Primeiro acesso e formulário oficial de triagem | 1–5 (formulário, tabela de respostas), 2 (estrutura da conta), 4 (como o app funciona: fluxo, aceite) | ✅ só no desenvolvimento |
| 02 | Motor determinístico do plano de ação | 4–6 (formato das tarefas, “Shop liberado”, ordem de montagem), 18–19 (casos de teste, tela “Gerando seu plano”) | ✅ só no desenvolvimento (`docs/MOTOR_PLANO_SCALE.md`) |
| 03 | Conta, perfil, crescimento e TikTok Shop | 6–11 (B00–B12) | ⏳ |
| 04 | Produtos, conteúdo e rotina de produção | 11–15 (B13–B24) | ⏳ |
| 05 | Metas, evolução, proteção e otimização | 15–18 (B25–B30) | ⏳ |
| 06 | Gestão, integrações, segurança e homologação | 4 (equipe edita textos/links, equipe vê respostas, LGPD), PostIQ (p. 13) e persistência | ⏳ |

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
- Sem vídeo cadastrado, a tela mostra “Vídeo ainda não cadastrado” e o Continuar fica bloqueado.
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
| C01 | B00 Abertura com `[nome]` | 6 | 🟡 regra e texto no catálogo (Etapa 02); interface final nas Etapas 03–05 |
| C02 | B01 VPN (pergunta 2 = Não), seguido de B25 | 6–7 | 🟡 regra e texto no catálogo (Etapa 02); interface final nas Etapas 03–05 |
| C03 | B02 Criar conta / B03 Conferir conta (exclusivos) | 7 | 🟡 regra e texto no catálogo (Etapa 02); interface final nas Etapas 03–05 |
| C04 | Tabela certo × errado com “Está certo” / “Ajustar” (B04–B06), com exemplos em imagem | 7–8 | ⏳ (estados prontos em `account-setup.ts`) |
| C05 | B04 Foto (imagem/IA, com prompt do Gemini) | 8 | 🟡 regra e texto no catálogo (Etapa 02); interface final nas Etapas 03–05 |
| C06 | B05 Nome e @: sugestões de @. Só conta com nome e @ certos separadamente | 8 | 🟡 regra e texto no catálogo (Etapa 02); interface final nas Etapas 03–05 |
| C07 | B06 Bio: 10 modelos, editar e copiar | 8–9 | 🟡 regra e texto no catálogo (Etapa 02); interface final nas Etapas 03–05 |
| C08 | B07/B08 Crescimento (meta de 7 dias, botão 1.000 seguidores, destaque do B08 após 7 dias) | 9 | 🟡 regra e texto no catálogo (Etapa 02); interface final nas Etapas 03–05 |
| C09 | B09–B12 TikTok Shop (bloqueada antes de liberar, prints por passo, aulas do Módulo 9) | 9–11 | 🟡 regra e texto no catálogo (Etapa 02); interface final nas Etapas 03–05 |

### Etapa 04: produtos, conteúdo e rotina (⏳)

| ID | Requisito | Pág. | Estado |
|---|---|---|---|
| P01 | B13 Produto campeão (recolhido se 14 = Sim e uso) | 11 | 🟡 regra e texto no catálogo (Etapa 02); interface final nas Etapas 03–05 |
| P02 | B14 O que tem em casa (mostra o “Quais?”) / B15 100% IA roupas | 11 | 🟡 regra e texto no catálogo (Etapa 02); interface final nas Etapas 03–05 |
| P03 | B16 Comprar ou amostra (exceto IA) / B17 Categorias (tabela) / B18 NUMI | 11–12 | 🟡 regra e texto no catálogo (Etapa 02); interface final nas Etapas 03–05 |
| P04 | B19 Estrutura do vídeo (tarefa extra para “Nunca postei”) / B21 Jeito de aparecer / B22 100% IA (PostIQ) | 12–13 | 🟡 regra e texto no catálogo (Etapa 02); interface final nas Etapas 03–05 |
| P05 | B23 Método 30-30-30 + multiplicação (tabela, gráfico, horas da pergunta 18 sem limitar) / B24 Comentários | 13–15 | 🟡 regra e texto no catálogo (Etapa 02); interface final nas Etapas 03–05 |

### Etapa 05: metas, evolução, proteção e otimização (⏳)

| ID | Requisito | Pág. | Estado |
|---|---|---|---|
| E01 | B25 Maior trava (6 textos fixos, na Etapa 0) | 15 | 🟡 regra e texto no catálogo (Etapa 02); interface final nas Etapas 03–05 |
| E02 | B26 Roteiro de 30 dias (4 metas × 4 semanas) | 15–16 | 🟡 regra e texto no catálogo (Etapa 02); interface final nas Etapas 03–05 |
| E03 | B27 Nível pela comissão (5 níveis) | 16 | 🟡 regra e texto no catálogo (Etapa 02); interface final nas Etapas 03–05 |
| E04 | B28 Punição / B29 Onde está o erro (destaque) / B30 Vender mais | 17–18 | 🟡 regra e texto no catálogo (Etapa 02); interface final nas Etapas 03–05 |

### Etapa 06: gestão, integrações, segurança e homologação (⏳)

| ID | Requisito | Pág. | Estado |
|---|---|---|---|
| G01 | Persistência real da triagem (rascunho, versão, aceite) com RLS | 4 | ⏳ |
| G02 | Equipe vê as respostas (com cuidado em WhatsApp, renda e comissão) | 4 | ⏳ |
| G03 | Equipe edita textos e links sem dev | 4 | ⏳ |
| G04 | Acesso MVF e SCALE pelo e-mail da compra | 4 | ⏳ (hoje: Kiwify) |
| G05 | PostIQ (link e passo a passo da equipe) | 13 | ⏳ ❓ |
| G06 | Aulas e prints citados nas linhas “Dev:” | vários | ⏳ ❓ |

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
| A5 | Regra de conclusão dos vídeos | “livre” (alternativa: “ate_o_fim”) |
| A6 | Texto e fundamento do aviso de dados, e posição do aceite | Rascunho em `PRIVACY_NOTICE` |
| A7 | Alunas antigas: convidar para a nova triagem ou não | `nao_exigir` (o convite exige aprovação) |
| A8 | WhatsApp obrigatório | Obrigatório, como no formulário |
| A9 | Ativação em produção | Só depois das Etapas 02 e 06 |

## Pendências de conteúdo

- Vídeos de boas-vindas e da Tribo, com capa e legenda.
- Texto aprovado do aviso de dados.
- Exemplos certo × errado em imagem (B03–B04).
- Os prints de cada passo e as aulas citadas nas linhas “Dev:” (Módulos 4, 8 e 9).
- Link e passo a passo da PostIQ.
- Vídeo da aula de multiplicação.

## Alunas antigas e compatibilidade

- `/onboarding`, o motor atual (`src/lib/personalization`), `PlanProvider`, progresso, XP, favoritos, matrículas e permissões **não foram alterados**. A triagem nova não lê nem grava nada disso (há teste).
- Plano da versão anterior **não** conta como triagem nova concluída. Campos novos ficam pendentes. Só o nome pode virar sugestão editável (`legacyDraft`).
- Política ativa: `nao_exigir`. Nenhuma aluna é redirecionada. Para apresentar a triagem a quem já tem plano, a equipe precisa aprovar `convidar`, e a Etapa 06 implementa a persistência.
- Fonte única: até a Etapa 02, a triagem nova não escreve no `OnboardingProfile`. Na Etapa 02 ela passa a ser a fonte das respostas do plano, e o perfil v1 fica só como histórico, sem dois valores ativos para a mesma informação.

## Integração com a Etapa 02

`buildSubmission(answers, setup)` devolve `{ planInput, teamData, consolidation }` só quando todas as respostas aplicáveis são válidas. O motor deve:

- ler **só** `planInput`, em que `null` significa “não se aplica” (nunca “Não”);
- calcular “Shop liberado” e montar B00–B30 (sem B20) pelas condições das p. 5–18;
- tratar `estruturaConta` como declarações (“Já fiz” etc.), decidindo quais tarefas ficam concluídas;
- persistir respostas e plano antes de mostrar “Seu plano está pronto” (p. 19);
- nunca chamar IA.

Feito na Etapa 02 (`docs/MOTOR_PLANO_SCALE.md`): “Concluir triagem” abre a tela “Gerando seu plano de ação…”, que monta e salva (em memória) e leva a `/meu-plano/scale`, só no desenvolvimento.

**Pendência para a Etapa 06:** o proxy de autenticação não inclui `/primeiro-acesso` nem `/meu-plano/scale` (em produção a resposta é 200 com redirecionamento por streaming; o portão do servidor responde 404). Incluir no pré-filtro do proxy junto com a persistência real.
