# MVF SCALE · Etapa 03 — Conta, perfil, crescimento e TikTok Shop

Experiência guiada dos blocos **B00, B01, B25, B02–B12** do plano MVF SCALE. Tudo continua **só no desenvolvimento**
(`/primeiro-acesso` e `/meu-plano/scale`, mesmo portão do servidor). Motor e regras: `docs/MOTOR_PLANO_SCALE.md`.
Decisão: D159.

## Princípio

Cada tarefa responde: **o que fazer**, **onde tocar** (print real), **como saber que deu certo** e **o que fazer se não
conseguir** (aula de apoio + Central de Ajuda). Uma ação principal por vez.

O motor da Etapa 02 continua sendo a **única** fonte de aplicabilidade, bloqueio e conclusão. Os componentes só mostram
o `plan` e disparam ações canônicas (`concluir`, `adiar`, `reabrir`, `concludeMany` para “Está certo”). Não existe
segundo catálogo nem segundo progresso.

## Componentes (`src/components/plano-scale/kit/`)

| Componente | Uso | Reutilizável |
|---|---|---|
| `TaskActions` / `StateTag` | Já fiz · Fazer depois · Desfazer · motivo do bloqueio. Marco pede confirmação; passo de análise = “Fui aprovada” / “Ainda em análise” | todas as etapas |
| `GuidedSteps` | Tutorial ilustrado, um passo por vez (posição, título, texto oficial, print, resultado esperado, atalhos, suporte, lista de passos, aula, ajuda) | B01, B02, B08–B12 e próximas |
| `PrintFigure` | Print real aprovado com ampliar/fechar e “onde tocar”; sem print, pendência honesta | qualquer passo |
| `LessonRefCard` | Aula de apoio: link só com ID real do catálogo; senão “Ainda não disponível no app” | qualquer bloco |
| `MilestoneConfirm` | Confirmação de “Cheguei a 1.000 seguidores” | B07 |
| `CompareRow` | Certo × errado (texto do PDF, lido da tabela do B03) | B03–B06 |
| `PhotoGuide` + `AvatarPromptBuilder` | Foto real ou de personagem; prompt oficial copiável com o cabelo escolhido | triagem e plano |
| `NameHandleEditor` | Nome, 8 modelos de @, @ existente, edição, cópia; confirmações separadas | triagem e plano |
| `BioEditor` | 10 modelos, prévia/edição, contagem, salvar, copiar, proteção ao trocar de modelo | triagem e plano |
| `AccountReview` | B03: 4 verificações + conferência Está certo / Ajustar | plano |
| `GrowthBlock` | B07: objetivo, dia da meta, faixa declarada, tarefas, aviso, marco | plano |
| `ShopLockedBanner` | Etapa 3 trancada (cadeado, “Libera com 1.000 seguidores”, ir para o crescimento) | plano |
| `OpeningHero` / `BlockerCard` | B00 (uma vez por jornada na sessão) e B25 (texto da trava + atalho) | plano |

Contexto: `PlanUiProvider` (`kit/plan-context.tsx`). Lógica pura: `src/lib/plano-scale/profile-kit.ts` e `prints.ts`.

## Primeiro acesso × Meu Plano (mesma interface)

- A tela “Agora vamos estruturar sua conta do jeito certo.” (texto do PDF, p. 2) usa os **mesmos** `PhotoGuide`,
  `NameHandleEditor` e `BioEditor` do plano, em acordeão (um passo aberto por vez).
- **Fonte única das escolhas** (nome, @, origem do @, modelo e texto da bio): `FirstAccessState.setup.fields`. No plano,
  editar essas escolhas atualiza o mesmo estado (`dispatchKit`), sem invalidar a entrega — são textos que não mudam
  nenhuma regra; entram no `planInput` na próxima vez que ela enviar as respostas.
- Na triagem: “Já fiz” / “Fazer depois” por passo; nome e @ têm “Nome certo” / “@ certo” separados.
- Na geração (`seedFromTriagem`), só conclusões válidas viram progresso canônico (fonte `triagem`): foto da variante
  atual, nome e @ **separados** (`nomeConfirmado` / `arrobaConfirmado` no contrato), bio. Nunca sobrescreve e nunca duplica.
- Depois da geração, o progresso é só o do motor. Voltando à triagem por “Editar respostas”, passos já feitos no plano
  aparecem como “Feito no plano” e não são pedidos de novo.
- Escolher, editar, salvar ou copiar **nunca** conclui uma tarefa.

## Blocos

| Bloco | Como ficou |
|---|---|
| B00 | Apresentação com o nome, botão “Começar”; depois disso a próxima ação ocupa o topo. Leitura (sem tarefa, sem XP) |
| B01 | Só com pergunta 2 = Não. **Aguarda aprovação operacional**: tarefas bloqueadas (“Orientação aguardando aprovação da equipe.”), prévia rotulada para a equipe, plano segue. Sem integração de VPN |
| B25 | Só o texto da trava escolhida (6 textos oficiais). Atalhos para B13/B23/B29 só se o bloco estiver no plano. Muda ao editar a pergunta 20 (motor) |
| B02 | 5 tarefas guiadas com título, texto oficial e resultado esperado. Não pede senha nem código. Não muda a situação de afiliada |
| B03 | 4 verificações da conta + conferência foto / nome / @ / bio com certo × errado |
| B04 | Caminho da própria imagem ou 100% IA; prompt oficial copiável com 5 cabelos; exemplos certo/errado só com imagens reais cadastradas |
| B05 | 8 modelos oficiais preenchidos (sem acento), “Já tenho um @”, edição, cópia, aviso de disponibilidade; nome e @ confirmados separados |
| B06 | 10 modelos oficiais (fonte: `BIO_MODELS`), edição, contagem por caractere visível, salvar, copiar, confirmação ao trocar de modelo editado |
| B07 | Objetivo, meta de 7 dias (“dia N” a partir do início real), faixa de seguidores **declarada** (sem número inventado), tarefas com atalhos (B23, Etapas 4 e 5), aviso oficial, marco com confirmação |
| B08 | Guiado; destaque após 7 dias (cálculo do motor, data não reinicia ao abrir ou adiar); sai da jornada ativa com o Shop liberado |
| Etapa 3 trancada | Cadeado + “Libera com 1.000 seguidores” + explicação + “Ir para o crescimento”. Leitura permitida, conclusão não |
| B09 | 9 passos guiados com print por passo; passo 7 = espera real (“Fui aprovada” / “Ainda em análise”); 8 e 9 aguardam a aprovação. Não coleta CPF, documento nem banco. Não muda a pergunta 7 |
| B10 | 3 passos; o 3º abre a Central de Ajuda existente (`/suporte`, onde a Nina aparece quando disponível). Nada é enviado automaticamente |
| B11 | 6 passos guiados; atalho orientativo ao B13 (sem ciclo); sem vitrine respondida → “informação pendente” + “Atualizar minhas respostas” |
| B12 | Dois grupos separados (carrinho 6 passos, dinheiro 3 passos); publicar exige B28 confirmado (regra do motor, renderer genérico). Sem saldo simulado |

## Desbloqueio por seguidores

“Cheguei a 1.000 seguidores” → confirmação → `concluir` da tarefa do marco (registra `milestones.milSeguidores`).
O motor: libera a Etapa 3, tira B07/B08 da jornada ativa (ficam no **histórico** com o motivo), recalcula a próxima ação.
Não conclui cadastro, vitrine ou carrinho; não altera a afiliada declarada; o app **não** verifica o TikTok. Limite em
`SHOP_FOLLOWER_THRESHOLD`.

## Prints

- Manifesto: `src/content/scale-prints.json` (mesmo formato do manifesto da jornada anterior + `itemId`, aprovação e
  versão do app). Validador: `parseScalePrints` (`src/lib/plano-scale/prints.ts`), roda nos testes.
- Arquivo: `public/jornada/scale/<BLOCO>/<ID>.webp` — o **ID estável** da tarefa, nunca a posição. 2º print do mesmo
  passo: `<ID>-2.webp` com `order: 2`.
- Preferir WebP, proporção original (vertical de celular), sem dados pessoais. Só aparece para alunas com
  `"approval": "aprovado"`.

Exemplo de entrada:

```json
{
  "itemId": "t-s-b09-2", "blockId": "B09", "order": 1,
  "src": "/jornada/scale/B09/t-s-b09-2.webp",
  "alt": "Tela inicial do TikTok com o ícone Perfil destacado no canto inferior direito",
  "caption": "Toque em Perfil", "tapHint": { "x": 90, "y": 95, "label": "Perfil" },
  "screen": "TikTok · Início", "capturedAt": "2026-12-10", "uiVersion": null, "approval": "pendente"
}
```

### Inventário de prints (gerado do catálogo por `printInventory()`)

| Bloco | ID | O que a imagem mostra | Arquivo esperado | Aula relacionada | Status | Observação para a equipe |
|---|---|---|---|---|---|---|
| B02 | `t-s-b02-1` | Crie um e-mail novo, só para o negócio. | `public/jornada/scale/B02/t-s-b02-1.webp` | — | Opcional | Não exigido pelo PDF; útil se a equipe quiser ilustrar |
| B02 | `t-s-b02-2` | Crie a conta do TikTok com esse e-mail. Não entre com outra rede social. | `public/jornada/scale/B02/t-s-b02-2.webp` | — | Opcional | Não exigido pelo PDF; útil se a equipe quiser ilustrar |
| B02 | `t-s-b02-3` | Deixe a conta como pessoal, nunca comercial. | `public/jornada/scale/B02/t-s-b02-3.webp` | — | Opcional | Não exigido pelo PDF; útil se a equipe quiser ilustrar |
| B02 | `t-s-b02-4` | Ative a verificação em duas etapas. É ali que o seu dinheiro vai ficar. | `public/jornada/scale/B02/t-s-b02-4.webp` | — | Opcional | Não exigido pelo PDF; útil se a equipe quiser ilustrar |
| B02 | `t-s-b02-5` | Leia as Diretrizes da Comunidade por 10 minutos. | `public/jornada/scale/B02/t-s-b02-5.webp` | — | Opcional | Não exigido pelo PDF; útil se a equipe quiser ilustrar |
| B04 | `ref-s-b04-exemplos-imagem-certo` | Exemplo CERTO de foto com a própria imagem — imagem original ou autorizada, sem pessoa real identificável. | `public/jornada/scale/B04/ref-s-b04-exemplos-imagem-certo.webp` | — | Pendente (o PDF pede) | Imagem original ou autorizada; sem pessoa real identificável |
| B04 | `ref-s-b04-exemplos-imagem-errado` | Exemplo ERRADO de foto com a própria imagem — imagem original ou autorizada, sem pessoa real identificável. | `public/jornada/scale/B04/ref-s-b04-exemplos-imagem-errado.webp` | — | Pendente (o PDF pede) | Imagem original ou autorizada; sem pessoa real identificável |
| B04 | `ref-s-b04-exemplos-ia-certo` | Exemplo CERTO de foto de personagem (100% IA) — imagem original ou autorizada, sem pessoa real identificável. | `public/jornada/scale/B04/ref-s-b04-exemplos-ia-certo.webp` | — | Pendente (o PDF pede) | Imagem original ou autorizada; sem pessoa real identificável |
| B04 | `ref-s-b04-exemplos-ia-errado` | Exemplo ERRADO de foto de personagem (100% IA) — imagem original ou autorizada, sem pessoa real identificável. | `public/jornada/scale/B04/ref-s-b04-exemplos-ia-errado.webp` | — | Pendente (o PDF pede) | Imagem original ou autorizada; sem pessoa real identificável |
| B09 | `t-s-b09-1` | Separe CPF, documento com foto (RG ou CNH) e uma conta bancária no seu nome. | `public/jornada/scale/B09/t-s-b09-1.webp` | Como se cadastrar no TikTok Shop | Pendente (o PDF pede) | Captura real do TikTok, sem dados pessoais; indicar onde tocar |
| B09 | `t-s-b09-2` | Abra o TikTok e toque em Perfil. | `public/jornada/scale/B09/t-s-b09-2.webp` | Como se cadastrar no TikTok Shop | Pendente (o PDF pede) | Captura real do TikTok, sem dados pessoais; indicar onde tocar |
| B09 | `t-s-b09-3` | Toque nas três linhas (menu), no alto da tela. | `public/jornada/scale/B09/t-s-b09-3.webp` | Como se cadastrar no TikTok Shop | Pendente (o PDF pede) | Captura real do TikTok, sem dados pessoais; indicar onde tocar |
| B09 | `t-s-b09-4` | Toque em TikTok Studio. | `public/jornada/scale/B09/t-s-b09-4.webp` | Como se cadastrar no TikTok Shop | Pendente (o PDF pede) | Captura real do TikTok, sem dados pessoais; indicar onde tocar |
| B09 | `t-s-b09-5` | Toque em TikTok Shop para criadores. | `public/jornada/scale/B09/t-s-b09-5.webp` | Como se cadastrar no TikTok Shop | Pendente (o PDF pede) | Captura real do TikTok, sem dados pessoais; indicar onde tocar |
| B09 | `t-s-b09-6` | Confira os requisitos e toque em Inscrever-se. Comece como CPF. | `public/jornada/scale/B09/t-s-b09-6.webp` | Como se cadastrar no TikTok Shop | Pendente (o PDF pede) | Captura real do TikTok, sem dados pessoais; indicar onde tocar |
| B09 | `t-s-b09-7` | Aguarde a análise do TikTok. | `public/jornada/scale/B09/t-s-b09-7.webp` | Como se cadastrar no TikTok Shop | Pendente (o PDF pede) | Captura real do TikTok, sem dados pessoais; indicar onde tocar |
| B09 | `t-s-b09-8` | Aprovada, faça a verificação de identidade e preencha os dados fiscais. | `public/jornada/scale/B09/t-s-b09-8.webp` | Como se cadastrar no TikTok Shop | Pendente (o PDF pede) | Captura real do TikTok, sem dados pessoais; indicar onde tocar |
| B09 | `t-s-b09-9` | Cadastre a conta bancária para receber. Ela precisa ser do mesmo CPF. | `public/jornada/scale/B09/t-s-b09-9.webp` | Como se cadastrar no TikTok Shop | Pendente (o PDF pede) | Captura real do TikTok, sem dados pessoais; indicar onde tocar |
| B11 | `t-s-b11-1` | Toque em Perfil > três linhas > TikTok Studio > TikTok Shop para criadores. | `public/jornada/scale/B11/t-s-b11-1.webp` | Como criar sua vitrine no perfil e adicionar produtos | Pendente (o PDF pede) | Captura real do TikTok, sem dados pessoais; indicar onde tocar |
| B11 | `t-s-b11-2` | Entre no Marketplace de afiliados. | `public/jornada/scale/B11/t-s-b11-2.webp` | Como criar sua vitrine no perfil e adicionar produtos | Pendente (o PDF pede) | Captura real do TikTok, sem dados pessoais; indicar onde tocar |
| B11 | `t-s-b11-3` | Pesquise o produto que você escolheu. Se ainda não escolheu, faça o B13 e volte aqui. | `public/jornada/scale/B11/t-s-b11-3.webp` | Como criar sua vitrine no perfil e adicionar produtos | Pendente (o PDF pede) | Captura real do TikTok, sem dados pessoais; indicar onde tocar |
| B11 | `t-s-b11-4` | Abra o produto e confira a loja, as avaliações e a comissão. | `public/jornada/scale/B11/t-s-b11-4.webp` | Como criar sua vitrine no perfil e adicionar produtos | Pendente (o PDF pede) | Captura real do TikTok, sem dados pessoais; indicar onde tocar |
| B11 | `t-s-b11-5` | Toque em Adicionar à vitrine. Alguns produtos passam por análise antes de aparecer. | `public/jornada/scale/B11/t-s-b11-5.webp` | Como criar sua vitrine no perfil e adicionar produtos | Pendente (o PDF pede) | Captura real do TikTok, sem dados pessoais; indicar onde tocar |
| B11 | `t-s-b11-6` | Volte ao seu perfil, abra a vitrine e confira se o produto está lá. | `public/jornada/scale/B11/t-s-b11-6.webp` | Como criar sua vitrine no perfil e adicionar produtos | Pendente (o PDF pede) | Captura real do TikTok, sem dados pessoais; indicar onde tocar |
| B12 | `t-s-b12-carrinho-1` | Grave o vídeo no TikTok ou toque em Carregar para subir um da galeria. | `public/jornada/scale/B12/t-s-b12-carrinho-1.webp` | Como colocar o link do produto no seu vídeo | Pendente (o PDF pede) | Captura real do TikTok, sem dados pessoais; indicar onde tocar |
| B12 | `t-s-b12-carrinho-2` | Edite e avance até a tela de publicação. | `public/jornada/scale/B12/t-s-b12-carrinho-2.webp` | Como colocar o link do produto no seu vídeo | Pendente (o PDF pede) | Captura real do TikTok, sem dados pessoais; indicar onde tocar |
| B12 | `t-s-b12-carrinho-3` | Toque em Adicionar link e escolha Produtos. | `public/jornada/scale/B12/t-s-b12-carrinho-3.webp` | Como colocar o link do produto no seu vídeo | Pendente (o PDF pede) | Captura real do TikTok, sem dados pessoais; indicar onde tocar |
| B12 | `t-s-b12-carrinho-4` | Toque em Adicionar no produto que aparece no vídeo. Tem que ser exatamente o mesmo. | `public/jornada/scale/B12/t-s-b12-carrinho-4.webp` | Como colocar o link do produto no seu vídeo | Pendente (o PDF pede) | Captura real do TikTok, sem dados pessoais; indicar onde tocar |
| B12 | `t-s-b12-carrinho-5` | Escreva o nome curto que vai aparecer no link e confirme. | `public/jornada/scale/B12/t-s-b12-carrinho-5.webp` | Como colocar o link do produto no seu vídeo | Pendente (o PDF pede) | Captura real do TikTok, sem dados pessoais; indicar onde tocar |
| B12 | `t-s-b12-carrinho-6` | Publique e confira se o carrinho laranja apareceu. | `public/jornada/scale/B12/t-s-b12-carrinho-6.webp` | Como colocar o link do produto no seu vídeo | Pendente (o PDF pede) | Captura real do TikTok, sem dados pessoais; indicar onde tocar |
| B12 | `t-s-b12-dinheiro-1` | Abra o painel do creator (TikTok Shop para criadores). | `public/jornada/scale/B12/t-s-b12-dinheiro-1.webp` | Como colocar o link do produto no seu vídeo | Pendente (o PDF pede) | Captura real do TikTok, sem dados pessoais; indicar onde tocar |
| B12 | `t-s-b12-dinheiro-2` | Confira a sua conta bancária cadastrada. | `public/jornada/scale/B12/t-s-b12-dinheiro-2.webp` | Como colocar o link do produto no seu vídeo | Pendente (o PDF pede) | Captura real do TikTok, sem dados pessoais; indicar onde tocar |
| B12 | `t-s-b12-dinheiro-3` | Veja o saldo e os prazos na área de saque. O TikTok transfere às quartas-feiras. | `public/jornada/scale/B12/t-s-b12-dinheiro-3.webp` | Como colocar o link do produto no seu vídeo | Pendente (o PDF pede) | Captura real do TikTok, sem dados pessoais; indicar onde tocar |
| B24 | `t-s-b24-1` | Abra o comentário no seu vídeo. | `public/jornada/scale/B24/t-s-b24-1.webp` | Respondendo comentários que vendem | Pendente (o PDF pede) | Tutorial do B24 pronto na Etapa 04 (`docs/SCALE_PRODUTOS_CONTEUDO_ROTINA.md`) |
| B24 | `t-s-b24-2` | Toque em Responder. | `public/jornada/scale/B24/t-s-b24-2.webp` | Respondendo comentários que vendem | Pendente (o PDF pede) | Tutorial do B24 pronto na Etapa 04 (`docs/SCALE_PRODUTOS_CONTEUDO_ROTINA.md`) |
| B24 | `t-s-b24-3` | Toque no ícone de câmera ao lado do campo de texto. | `public/jornada/scale/B24/t-s-b24-3.webp` | Respondendo comentários que vendem | Pendente (o PDF pede) | Tutorial do B24 pronto na Etapa 04 (`docs/SCALE_PRODUTOS_CONTEUDO_ROTINA.md`) |
| B24 | `t-s-b24-4` | Grave usando a pergunta como gancho, mostre o produto e termine com a chamada para o carrinho. | `public/jornada/scale/B24/t-s-b24-4.webp` | Respondendo comentários que vendem | Pendente (o PDF pede) | Tutorial do B24 pronto na Etapa 04 (`docs/SCALE_PRODUTOS_CONTEUDO_ROTINA.md`) |
| B24 | `t-s-b24-5` | Publique com o produto marcado (B12). | `public/jornada/scale/B24/t-s-b24-5.webp` | Respondendo comentários que vendem | Pendente (o PDF pede) | Tutorial do B24 pronto na Etapa 04 (`docs/SCALE_PRODUTOS_CONTEUDO_ROTINA.md`) |
| B29 | `ref-s-b29-prints` | Prints de onde ficam as métricas (telas reais do TikTok, sem dados pessoais). Quantidade definida pela equipe: extras usam `ref-s-b29-prints-2`, `-3`… | `public/jornada/scale/B29/ref-s-b29-prints.webp` | Quais métricas importam / Como ver suas métricas na prática | Pendente (o PDF pede) | Ferramenta do B29 pronta na Etapa 05 (`docs/SCALE_METAS_EVOLUCAO_PROTECAO.md`) |

## Aulas de apoio (todas pendentes)

O catálogo oficial de aulas do app tem 0 aulas. Referências do PDF (Módulo 9), com `catalogLessonId: null`:

| Aula | Blocos |
|---|---|
| Como se cadastrar no TikTok Shop | B09 |
| Como criar sua vitrine no perfil e adicionar produtos | B11 |
| Como colocar o link do produto no seu vídeo | B12 |
| Como sacar dinheiro + prazos | B12 |

Para vincular: preencher `catalogLessonId` em `LESSON_REFS` (`catalog.ts`) com o ID real. O link já leva
`?voltar=/meu-plano/scale#bloco-<ID>`, mas a tela de aula (`/aulas/[lessonId]`) **ainda não lê** esse parâmetro: o
retorno exato à tarefa fica pendente para quando as aulas existirem (não alterei o módulo de Aulas). Assistir não conclui tarefa.

## Textos de apoio do app (a validar)

Títulos curtos e “Como saber que deu certo” dos passos B02, B03, B09–B12 **não** são do PDF: foram escritos como
paráfrase do próprio passo (sem procedimento novo) e precisam de revisão da equipe (campos `title` / `expected` no
catálogo).

## Regras externas que precisam de confirmação antes da produção

- B01: procedimento para quem mora fora do Brasil (VPN) — **não publicar** sem aprovação; confirmar o que é permitido.
- B02/B03: tipo de conta (pessoal × comercial) e verificação em duas etapas.
- Limite de 1.000 seguidores para o TikTok Shop.
- B09: requisitos, documentos e passos do cadastro de afiliada; prazo de análise.
- B10: prazos e reenvio.
- B11/B12: caminhos de telas; saque e “o TikTok transfere às quartas-feiras” (não é garantia de pagamento).
- Exemplos autorizados de perfil (foto real e personagem).

## Materiais pendentes

Prints (tabela acima), as 4 aulas do Módulo 9, exemplos de foto certo/errado (real e IA), aprovação do B01, revisão
dos textos de apoio, decisões A1–A9 (`docs/MVF_SCALE_IMPLEMENTACAO.md`).

## Segurança e ativação

- Tudo segue atrás do portão do servidor (`firstAccessGate`): em produção, `/primeiro-acesso` e `/meu-plano/scale` → 404.
- **Pendência da Etapa 06:** o proxy de autenticação ainda não inclui essas rotas (pré-filtro); a persistência é só
  em memória.
- O app nunca pede senha, código, CPF, documento ou dados bancários; nada é enviado à Nina/DeepSeek automaticamente.
