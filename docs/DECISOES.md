# Decisões do projeto

Registro curto de decisões técnicas e de produto. Formato: data · decisão · motivo · consequência.
Lacunas do brief **não** são preenchidas com suposições irreversíveis: ficam em “Em aberto”.

## 21/11/2026 — Fundação (Prompt 01)

**D1 · Next.js 16 (App Router) + React 19 + TypeScript + Tailwind v4 + lucide-react.**
Stack sugerida no brief, versão estável atual gerada por `create-next-app`. Mantido
`cacheComponents: true` (padrão do template): todas as rotas atuais são estáticas e o Next preserva o
estado das telas entre navegações com `<Activity>`.

**D2 · Sem shadcn/ui ou Radix nesta fase.** Os únicos componentes complexos (drawer mobile e painel de
detalhes) usam `<dialog>` nativo com `showModal()`, que já entrega foco preso, Esc e backdrop. Evita
dependências enquanto não há formulários complexos. Reavaliar ao construir onboarding/admin
(Select, Combobox, Toast etc.).

**D3 · Estado do plano em memória (React Context no layout `(app)`).** Início, Meu Plano e o card de
pontos leem a mesma fonte (`PlanProvider`). Sobrevive à navegação, reinicia ao recarregar.
Proibido usar localStorage como falsa persistência. No Dia 2 o provider passa a ler/gravar no servidor
mantendo a mesma interface (`statusMap`, `setTaskStatus`, `toggleComplete`).

**D4 · Fixtures isoladas em `src/demo/` e contratos em `src/types/`.** A UI depende dos tipos, não das
fixtures. Seletores puros em `src/lib/plan.ts` (próximo passo, progresso, rotina do dia) servem a
dados reais sem mudança.

**D5 · Regra do “próximo passo”.** Primeira tarefa “em andamento”; senão a primeira pendente com
pré-requisitos cumpridos; senão a primeira pendente. Só uma tarefa “em andamento” por vez.
Pré-requisitos são recomendação de ordem e **não bloqueiam** a aluna (andamento livre).

**D6 · Trilha de exemplo com 6 etapas** (Preparação; Perfil e produto; Meu formato; Produção;
Publicação; Primeiras análises e próximos passos) e 18 tarefas para o perfil “não aparecer + avatar
de IA”. “Primeiras análises” e “Próximos passos” foram unidas para caber em 4–6 fases. Conteúdo
ilustrativo, não é o catálogo real.

**D7 · Uma rota por módulo futuro com `FeaturePlaceholder`.** Sem rota dinâmica genérica: cada
pasta será substituída pela tela real. A navegação vem de `src/config/navigation.ts` (fonte única,
com `status: "available" | "soon"`).

**D8 · Menu Gestão visível só para papel demo administrativo — apenas visual.** Seletor “Visualizar
como (demo)” no rodapé da sidebar. A rota `/admin` é acessível pela URL e diz explicitamente que a
autorização real será no servidor.

**D9 · Tokens aproximados, fontes provisórias.** Cores do brief centralizadas em `globals.css`
(não são oficiais). Títulos em Playfair Display e texto em DM Sans (Google Fonts, licença OFL) até
chegarem fontes oficiais licenciadas. Marca em texto (“MVF”) até haver logo oficial.

**D10 · Pontos de demonstração calculados localmente** (aula = 10, ação = 15, níveis fictícios),
rotulados “Simulação desta sessão” e “Regras de pontos em definição”. Regras reais ficam em aberto.

**D11 · `/` redireciona para `/inicio`** (redirect temporário em `next.config.ts`). Com login, a raiz
poderá levar à tela de acesso.

**D12 · Node 24 LTS instalado em `~/.local/node`** nesta máquina (sem Homebrew/sudo). Recomendado
instalar Node de forma permanente (instalador oficial ou nvm) antes de configurar CI/deploy.

## 21/11/2026 — Onboarding e personalização (Prompt 02)

**D13 · Motor determinístico, puro e testável.** `buildPlan(profile)` em
`src/lib/personalization/engine.ts`, sem IA, rede ou relógio. Regras resumidas em
`docs/PERSONALIZACAO.md`. Uma IA futura pode operar sobre os mesmos contratos.

**D14 · Catálogo com IDs estáveis em `src/demo/task-catalog.ts`.** As 18 atividades originais
mantiveram os IDs. Pré-requisitos só apontam para atividades anteriores no catálogo (sem ciclos),
e o motor descarta os que não entram no plano. Elegibilidade e alegações de produto estão em todo
plano e nunca são opcionais.

**D15 · Trilha de exemplo gerada pelo motor.** `src/demo/plan.ts` deixou de ter a lista fixa e
guarda um `EXAMPLE_PROFILE` (perfil 1 do prompt) + status inicial. Assim há um único caminho de
código para exemplo e plano real.

**D16 · Store único com `useReducer` (`PlanProvider`).** Modos `example` (estado inicial),
`first_access` (sem plano) e `personalized`. A interface antiga foi preservada (`plan`,
`statusMap`, `toggleComplete`, `setTaskStatus`, `resetDemo`); `plan` agora pode ser `null`.
`useActivePlan()` serve aos componentes que só renderizam com plano.

**D17 · Progresso por ID, preservado ao replanejar.** Ajustar respostas regenera o plano e mantém
o `statusMap` inteiro (inclusive de atividades que saíram), além de um histórico de mudanças
(`TaskStatusEvent`). O primeiro plano criado a partir do exemplo começa sem o progresso fictício.

**D18 · Confirmação com prévia antes de recalcular** (`diffPlans`). A criação do primeiro plano
não pede confirmação extra, porque o clique em “Criar meu plano” já é explícito.

**D19 · Sem persistência, como na fase 01.** Perfil, plano e progresso ficam só em memória.
Contratos futuros em `src/types`: `OnboardingSubmissionRecord` e `PlanProgressRecord`
(`userId`, `onboardingVersion`, `engineVersion`, `completedTaskIds`).

**D20 · “Simular primeiro acesso” é controle de demo**, na sidebar, com confirmação em dois
cliques. Não há interceptação de rota nem redirect: o dashboard continua testável. A regra real
(aluna sem onboarding → `/onboarding` após login e validação de compra) fica para a fase de backend.

**D21 · Testes com `node --test` nativo (Node 24, type stripping)**, sem nova dependência. Os
módulos testáveis usam imports relativos `.ts` e `import type` para `@/…`; por isso o tsconfig tem
`allowImportingTsExtensions`.

**D22 · Formulário com inputs nativos** (radio/checkbox/text) estilizados com `has-checked:`. O
teclado, os leitores de tela e o toque funcionam sem Radix. O foco vai para o título de cada pergunta.

**D23 · Nome preferido opcional, primeira pergunta.** Sem login real, o fallback de saudação é
“parceira” (não usamos o nome da conta demo).

## 21/11/2026 — Autenticação, Kiwify e persistência (Prompt 03)

**D24 · Supabase (Auth + Postgres) com `@supabase/ssr` 0.12.** Identidade por `getClaims()`;
autorização por `my_access()` no banco. Proxy (`src/proxy.ts`) só renova sessão e pré-filtra.
Detalhes: `docs/AUTH_E_ACESSO.md`.

**D25 · Sem cadastro público.** `signInWithOtp({ shouldCreateUser: false })`; contas nascem só de
compra verificada (webhook confirmado na API ou importação). Resposta de login sempre neutra.

**D26 · Acesso derivado de pedidos (`purchase_entitlements`, 1 linha por `order_id`).** Uma conta
por e-mail de compra; vários pedidos não duplicam conta. Revogar um pedido não afeta outro ativo.
Equipe acessa por papel (`user_roles`) atribuído só por CLI auditada.

**D27 · RLS exige acesso ativo** em toda leitura/escrita da aluna: reembolso corta o acesso aos
dados mesmo com sessão válida, sem apagar o histórico.

**D28 · Webhook usa só campos documentados** (`order_id`, `webhook_event_type`, `order_status`);
produto, e-mail e status atual vêm de `GET /sales/{id}`. Aprovação nunca é concedida sem essa
confirmação (pendente + 503 se a API cair). Reembolso/chargeback assinados revogam na hora.

**D29 · Allowlist de produtos obrigatória** (`KIWIFY_ALLOWED_PRODUCT_IDS`); vazia = nada liberado.

**D30 · Importação e reconciliação por CLI, dry-run por padrão**, retomável (`import_runs`),
idempotente, relatório sem PII. Não há endpoint público para isso.

**D31 · Persistência por Server Actions + funções SQL atômicas.** O cliente envia só respostas e IDs;
o servidor valida e gera o plano com o motor. Atualização otimista com rollback e indicador
“Salvando… / Progresso salvo”. Concorrência: tarefas por ID (última escrita vence, por tarefa);
plano com revisão esperada (`revision_conflict` → pedir recarga). Rascunho do onboarding salvo a
cada pergunta.

**D32 · Modo demo local isolado:** só `NODE_ENV=development` + `MVF_DEMO_MODE=true`; memória, sem
gravação. Sem configuração → área privada fechada (inclusive em dev). `getViewer()` chama
`connection()` para nunca congelar configuração/sessão no build.

**D33 · PGlite (dev dependency) para testar RLS** sem Docker, com stub mínimo do Supabase. Não
substitui teste no projeto real.

**D34 · Nomes de variáveis Kiwify:** `KIWIFY_CLIENT_ID` + `KIWIFY_CLIENT_SECRET` + `KIWIFY_ACCOUNT_ID`
(o OAuth documentado usa client_id/client_secret), no lugar do `KIWIFY_API_KEY` sugerido no prompt.
Token de webhook com rotação (`KIWIFY_WEBHOOK_TOKEN_PREVIOUS`).

**D35 · `/admin` sem `forbidden()`** (ainda experimental no Next 16): a página renderiza a tela 403;
a API de gestão responde 401/403.

**D36 · Correção:** diálogos `<dialog>` ignoram evento `close` atrasado (StrictMode em dev
reabria/fechava). Indicador de dev do Next movido para a direita (cobria a sidebar recolhida).

## 21/11/2026 — Ativação e homologação (Prompt 04)

- **D37 · Link mágico confirmado por POST.** `/auth/confirm` virou página com botão “Entrar”; o
  `verifyOtp` só roda na Server Action. Motivo: filtros de e-mail corporativo pré-abrem links e
  consumiam o token de uso único (mitigação recomendada pelo Supabase). O template continua com
  `token_hash`.
- **D38 · 429 do Supabase com resposta neutra.** O intervalo de 60 s só existe para contas reais;
  responder “muitas tentativas” revelava compradoras.
- **D39 · Paginação da Kiwify por `pagination.count`.** O máximo de `page_size` não é documentado;
  parar em “menos que o pedido” podia truncar a importação sem aviso. Divergências vão para revisão.
- **D40 · `kiwify probe` e `--date-style`.** O formato de `start_date`/`end_date` não é confirmado
  pela doc; o probe testa os dois formatos em uma página e imprime só a forma da resposta (sem PII).
- **D41 · `kiwify grant-order` para o piloto.** Libera até 10 pedidos escolhidos, confirmando cada um
  na API (`source = manual`). Evita importar o histórico inteiro antes de validar.
- **D42 · `npm run preflight`.** Checa presença e coerência das variáveis sem imprimir valores; com
  `--remote`, faz só leituras: `disable_signup`, leitura anônima das 9 tabelas, chave secreta,
  token OAuth e escopos da Kiwify, respostas do app publicado.
- **D43 · Ambientes.** Projetos Supabase separados para homologação e produção. A Kiwify (sem
  sandbox) fica em homologação só para leitura, `grant-order` e webhook restrito ao produto MVF.

## 21/11/2026 — Front mobile-first para demonstração (Prompt 05)

- **D44 · Módulos mock só no modo demo, decidido no servidor.** `DemoModule` chama `getViewer()`:
  na demo renderiza a tela interativa; para alunas reais, o `FeaturePlaceholder` (“Em breve”).
  Nenhum dado de exemplo é renderizado em produção.
- **D45 · Store da demo separado do plano.** `DemoProvider` (memória, redutor puro
  `src/lib/demo/store.ts`) guarda favoritos, comunidade, agenda, Estúdio e desafios. O plano
  continua só no `PlanProvider`; concluir uma aula da biblioteca marca a tarefa ligada a ela.
- **D46 · Navegação mobile.** Abaixo de 1024 px: barra inferior com Início, Plano, Aulas, Virais e
  Mais (folha com os demais módulos e os controles da demo). O drawer lateral foi removido para não
  duplicar a navegação.
- **D47 · Estúdio IA determinístico.** Modelos + `buildStudioPrompt` (puro, testado). Não há IA paga
  nem chamada ao Google Flow. Os roteiros validados entram no formato `ScriptTemplate`.
- **D48 · XP só derivado de ações da demo.** `computeXp` (puro). Sem sequência de dias (não há
  registro diário real) e sem ranking (não há resultados verificáveis).
- **D49 · Cenários de gravação.** “Nova aluna”, “Aluna com plano” e “Aluna em evolução” são gerados
  pelo motor (`src/demo/scenarios.ts`); a ação `load-scenario` do `PlanProvider` só funciona em memória.
- **D50 · `npm run dev:lan`.** Sobe o dev no IP da rede local (`-H`), sem túnel nem
  `allowedDevOrigins` amplo, e esconde o indicador de dev. A cópia tem fallback para http.

## 21/11/2026 — Área de membros estilo streaming (Prompt 06)

- **D51 · Assets oficiais em `public/area-membros/`.** Copiados de `imagens-area-membros/` com nomes
  limpos e servidos com `next/image` (otimização automática). Mapeamento em `docs/AREA_MEMBROS.md`.
- **D52 · Catálogo por módulos.** Capas oficiais = módulos, agrupados em 6 trilhos; aulas de exemplo
  distribuídas por tema (demonstrativo). Tocar um módulo abre um sheet com a lista de aulas.
- **D53 · Direção visual.** Fundo claro e quente do app + hero, “Continue assistindo” e cabeçalho da
  aula em vinho/ink escuro, para conversar com as capas. Logo oficial da NUMI na marca.
- **D54 · Busca recolhida.** A experiência principal é visual; a busca abre sob demanda.

## 21/11/2026 — Finalização do front (Prompt 07)

- **D55 · Missões com linha de base.** Participar grava o valor atual da métrica; só ações posteriores
  contam. Cada missão/marco é resgatado uma vez (`challengesClaimed`). XP é derivado de conjuntos de
  ações, então a mesma ação nunca soma duas vezes. “Diária/semanal” é tipo, não relógio (demo sem `Date`).
- **D56 · Pontos da loja = XP − resgates.** XP mede engajamento e não diminui com resgates; o saldo
  sim. Resgate simulado, único por recompensa, sem operação externa.
- **D57 · Ranking só por XP de engajamento.** Perfis de exemplo marcados e desligáveis (estado vazio).
  `buildRanking(perfis, você)` recebe dados externos — pronto para dados reais. Sem filtro por
  período até haver registros com data.
- **D58 · Materiais sem arquivo.** Nenhum arquivo real no projeto: `file: null` e aviso explícito,
  sem botão de download. Regras/FAQ marcadas como demonstrativas pendentes de revisão.

## 21/11/2026 — QA mobile e gravação (Prompt 08)

- **D59 · Restauração opcional da demo — DESLIGADA por padrão.** Interruptor “Manter ao recarregar”
  nos Controles da demo. Usa o `sessionStorage` da aba, só no `DemoProvider` e só com
  `NODE_ENV=development`.
  - O snapshot é versionado e validado campo a campo (`src/lib/demo/snapshot.ts`); se for inválido, é descartado.
  - Ele só é gravado depois que o estado restaurado foi renderizado (o StrictMode regravava o padrão).
  - Pendente de decisão do operador: a proibição 4 do `CLAUDE.md` diz que “o modo demo vive em
    memória e reinicia ao recarregar”. A regra não foi alterada. Por isso o recurso nasce desligado
    e só guarda dados fictícios quando o operador liga.
- **D60 · Primeira tela priorizada.**
  - Em `/aulas`, o hero ficou mais baixo, a busca foi para o hero e o “Continue assistindo” ficou
    compacto. Primeiro trilho: 928 → 644 px a 390×844.
  - No Início, botões lado a lado e textos mais curtos: Formação MVF de 825 → 703 px.
- **D61 · `dev:lan` robusto.** Escolhe porta livre; detecta outro `next dev` na mesma pasta (o Next 16
  só permite um) e explica em português; aquece todas as rotas e avisa falhas.
- **D62 · Copiar honesto.** Fallback para http com seleção compatível com iOS; “Copiado!” só quando
  o navegador confirma.

## 21/11/2026 — Login informa se há compra (pedido do operador)

- **D63 · Fim da resposta neutra no login (substitui D38).** A tela agora verifica no servidor, com
  a service role, se o e-mail tem compra ativa ou papel de equipe:
  - sem compra: “Não encontramos este e-mail em nenhuma compra”;
  - conta sem compra ativa: orienta procurar o suporte;
  - com compra: envia o link e confirma o envio;
  - se a verificação falhar: mensagem de erro, sem liberar nada (falha fechada).
  Trade-off aceito pelo operador: qualquer pessoa consegue checar se um e-mail comprou. Mitigação:
  limite por e-mail e por IP (em memória, por instância) e os limites do Supabase. No Vercel,
  recomenda-se regra de rate limit para `POST /login`.
- **D64 · Acesso manual auditado (`npm run access`).** Para testes e exceções aprovadas: cria a
  conta (sem e-mail) e um direito `source = manual` com pedido sintético `manual-<hash>`. Revogável;
  registra em `admin_audit_log`.

- **D65 · Prévia dos módulos para contas reais (`MVF_PREVIEW_MODULES`).** Variável de servidor:
  - valores: vazio (ninguém, o padrão), `all` ou uma lista de e-mails;
  - para quem está liberado, `DemoModule` mostra as telas com dados de EXEMPLO, sempre rotulados;
  - o `DemoProvider` fica em memória e não usa `sessionStorage` em produção;
  - plano, onboarding e progresso continuam reais no Supabase;
  - não muda autenticação, RLS nem acesso: só troca o “Em breve”.
- **D66 · Onboarding começa pelo nome.** O primeiro acesso abre direto na pergunta do nome, com a
  saudação. O nome é exigido na tela no primeiro acesso, sem “Pular” e sem “Voltar”. Ao ajustar o
  plano depois, segue opcional. O validador do servidor não mudou.

## 21/11/2026 — Catálogo de conteúdo (Prompt 09)

- **D67 · Catálogo central e tipado.** O oficial (`src/content/catalogo-oficial.json`, validado por
  `parseCatalogFile`) e o de exemplo (`src/demo/catalog-demo.ts`) são separados por `origin`.
  - As telas, o checklist e as recomendações usam a API `catalog` (`src/lib/catalog`).
  - `src/demo/member-area.ts` virou fachada de compatibilidade.
- **D68 · Mídia por referência.** O catálogo guarda provedor e ID, nunca URL; links são recusados na
  validação.
  - YouTube e Vimeo incorporam pelo ID.
  - Kiwify e arquivo próprio ficam em “integração pendente” até haver link assinado no servidor.
- **D69 · Aliases de ID.** `lessonAliases` preserva o progresso e o checklist quando uma aula oficial
  substitui a de exemplo. A rota antiga redireciona para a nova.
- **D70 · Recomendação por dados.** `recommendedFor` por módulo + `profileTags` do onboarding
  substituem a lista fixa; o comportamento anterior ficou preservado nos testes.
- **D71 · Importação por CSV** (`npm run catalog -- import-csv`), com prévia por padrão e gravação
  só com `--write`. Linhas de exemplo do modelo são recusadas.

## 22/11/2026 — Estúdio IA em três geradores de texto (Prompt 09B)

- **D72 · Três ferramentas independentes** em rotas próprias: `/estudio-ia/personagem`,
  `/estudio-ia/animar` e `/estudio-ia/roteiros`. A entrada `/estudio-ia` mostra exatamente três cards.
  A tela única anterior (`studio-view.tsx`) saiu.
- **D73 · O app só produz TEXTO.** O DeepSeek será apenas o provedor de linguagem, e imagem e vídeo
  ficam no Google Flow. Nenhum contrato carrega mídia, e “tenho imagem de referência” só muda o texto.
- **D74 · Porta `TextGenerationProvider`** (`src/lib/studio/contracts.ts`) com as operações
  `generateCharacterPrompt`, `generateAnimationPrompts` e `generateTenRecordingScripts`.
  - Hoje só existe o `localDemoTextGenerator`, determinístico e sem rede.
  - `getTextProvider()` devolve sempre o local; o remoto fica bloqueado.
  - O DeepSeek só entra no servidor, em etapa futura (`docs/ESTUDIO_IA.md`).
- **D75 · A fala aprovada é intocável.** Os takes são trechos literais do texto (teste token a token).
  A reescrita fica desabilitada até existir IA real com prévia e confirmação.
- **D76 · Roteiros só com fatos da aluna.** Ângulos aplicáveis aos dados informados, experiência
  pessoal entre colchetes e alegações avisadas (`claims.ts`). Oferta só entra com confirmação.
- **D77 · Rascunhos e fichas em memória** (`studioDrafts` e `studioCharacters` no `DemoProvider`).
  Ficam fora da restauração opcional (D59). Virais e Marketplace abrem a ferramenta certa, e o gancho
  do viral é só inspiração exibida, nunca fala.
- **D78 · Biblioteca do Animador** derivada dos modelos de exemplo (`studio-templates.ts`). Os
  100 roteiros do material de referência de terceiros **não** foram importados. `prompt-builder.ts`
  ficou preservado com os testes, mas não é mais usado pela interface.

### Marketplace NUMI (Prompt 11)

- **D79 · Catálogo de produtos tipado e único** (`src/lib/products/`, puro). O arquivo oficial é
  `src/content/produtos-oficiais.json`, validado no carregamento (inválido → build/testes falham). Os
  demonstrativos ficam em `src/demo/products.ts`. Marketplace, Animador e Roteiros leem a mesma API
  `productCatalog`: não há segundo cadastro.
- **D80 · Dado comercial só com aprovação.** Preço, comissão, afiliação, links e benefícios só aparecem
  com produto `oficial` + `approval: "aprovado"`; comissão exige fonte e data, preço exige data. Fora
  disso, “A confirmar”. Produto demonstrativo não aceita nenhum desses campos nem a marca NUMI (schema).
- **D81 · Único produto oficial registrado:** “Creme Multifuncional 3 em 1” (NUMI), identificado pela
  capa oficial do módulo. Ficou como `rascunho`, com todo o resto em branco. A capa é rotulada como arte
  da área de membros, não foto de catálogo.
- **D82 · Ponte Marketplace → Estúdio** (`studio-bridge.ts`). Roteiros recebem nome, categoria,
  descrição + características, modo de uso, restrições e (só se aprovado) benefícios, além do estilo
  escolhido. O Animador recebe nome e características. Nada comercial, nenhum corte no meio de frase, e a
  ficha e a fala do Animador nunca são alteradas (só um aviso se a fala não citar o produto).
- **D83 · Salvos ≠ Meus produtos.** Coração = `favorites.products`; “Quero divulgar” =
  `productsPromoting` (máx. 30, em memória). A interface diz que a lista não faz a afiliação no TikTok Shop.
- **D84 · Recomendações pelo onboarding** (`recommend.ts`): formato de gravação, nível, acesso ao
  NUMI e completude do cadastro. Nunca usa preço, comissão ou promessa de venda; indisponível e
  “em breve” ficam de fora.
- **D85 · Importação futura** por CSV/JSON (`npm run products -- import`), com prévia. Célula vazia não
  apaga, e mudar um dado oficial já cadastrado exige `--overwrite`. Modelo: `docs/catalogo/modelo-produtos.csv`.

### Comunidade, Lives e Suporte (Prompt 12)

- **D86 · Salas exclusivas por simulação rotulada.** Elite+ e Icon ficam bloqueadas, e a demo permite
  simular o plano (`communitySim`), nunca restaurado e sempre marcado como “não é autorização real”.
  Planos não têm hierarquia presumida. O acesso real virá do servidor e da RLS.
- **D87 · Moderação na matriz única.** Novas permissões `community:moderate` (admin, moderator) e
  `support:assign` (admin, support) em `permissions.ts`. O papel “Moderação” da demo é só visualização
  simulada; o redutor recusa decisões fora dele. Nenhuma rota administrativa nova.
- **D88 · Denúncias locais.** Uma por item, nunca do próprio conteúdo, “outro” exige observação. A
  interface diz que nada foi enviado. Ficam fora do snapshot.
- **D89 · XP da comunidade sem duplicar.** Regra única `participationCounts` (publicado, texto mínimo,
  sem repetição) e teto em `computeXp` (4 publicações e 10 comentários). Curtir e denunciar não dão XP.
- **D90 · Agenda com honestidade de datas.** Agenda oficial (`agenda-oficial.json`) vazia; exemplos
  nunca têm data, link ou gravação (validados). Fases calculadas com o relógio passado como parâmetro.
  Replay só com mídia + autorização, reaproveitando o player das aulas. Lembrete simulado.
- **D91 · Central de ajuda sem respostas inventadas.** Busca com radical simples, sinônimos e
  aproximação; recomendações só do catálogo; canais oficiais vazios até a equipe informar. Tickets
  ficam como rascunho ou simulado, com bloqueio de dados sensíveis, e não vão para o snapshot.
- **D92 · 404 real no Proxy.** Detalhes de aula e produto com ID inexistente são reescritos para um
  caminho sem rota (HTTP 404) antes da renderização, depois da pré-filtragem de sessão. A página
  mantém `notFound()` como segunda defesa.
- **D93 · `Segmented`** para 2–4 abas em uma linha (Marketplace, Lives). O botão “Publicar” da
  Comunidade usa `sticky`, porque o shell cria um bloco de contenção que quebra `position: fixed`.

### Painel administrativo demonstrativo (Prompt 13A)

- **D94 · Painel em `/gestao`, só local.** Liberado apenas com NODE_ENV=development + MVF_DEMO_MODE=true +
  MVF_ADMIN_DEMO=true (`readConfig().adminDemo`). Proxy responde 404 antes de renderizar em qualquer
  outro caso; o layout repete a checagem; o preflight acusa a flag em homologação/produção. Sem chave
  na URL e sem login fictício. O `/admin` real (Kiwify) não mudou.
- **D95 · Shell próprio** (sem a barra inferior das alunas): barra lateral no desktop, menu em painel
  no celular. Módulos do 13B aparecem como “Não implementado”, sem link.
- **D96 · Permissões de conteúdo na matriz única:** `content:edit` e `content:review` (admin, expert),
  `content:publish` (admin). “Editor de conteúdo” e “Revisor” são conceitos sem papel no banco
  (decisão e migration futuras). Perfil escolhido no painel é simulação.
- **D97 · Fluxo editorial** (`src/lib/content/editorial.ts`): rascunho → em revisão → aprovado
  (demonstração) → publicado localmente, mais arquivado. Validação obrigatória antes de avançar;
  aprovar exige conteúdo completo; editar algo aprovado volta a rascunho.
- **D98 · Edição só em memória + exportação validada.** Nada grava arquivos; JSON/CSV exportados usam
  os mesmos validadores e colunas dos CLIs (`catalog`, `products`). Importação continua manual, com
  prévia.
- **D99 · Aula oficial que substitui exemplo usa o MESMO ID** (progresso e tarefas preservados;
  nada do texto de exemplo é copiado). Aliases existentes são preservados e nunca viram ID de aula.
  Excluir mostra o impacto e exige confirmação.
- **D100 · Roteiros: contrato central `StudioScript`** + `src/content/roteiros-oficiais.json`
  (vazio). O Animador lê os da equipe “aprovados” + exemplos. Rótulo “Validado” trocado por “Roteiro
  da equipe”; “validado comercialmente” é recusado; aprovar exige autorização de uso.
- **D101 · Prévias dentro do painel.** Edições não aparecem nas telas das alunas (o catálogo é
  carregado dos arquivos); torná-lo reativo seria mudança estrutural arriscada.
- **D102 · CSV de produtos** aceita `caminho|texto|capa-oficial` (retrocompatível), para a
  reimportação não trocar o tipo da imagem.

### Meu Plano 2.0 — jornada interativa (prioritário, reunião de 23/11/2026)

- **D103 · Jornada como camada sobre o motor.** `buildPlan` continua decidindo as atividades; a
  jornada (`src/lib/journey`, pura) expande em microetapas por fase. Sem segundo motor nem segunda
  fonte de respostas; estado único no `statusMap` do PlanProvider.
- **D104 · IDs e persistência.** Microetapas `t-j-…` e sinalizadores de decisão `t-j-flag-…` no
  formato da tabela `user_task_progress`; a Server Action do plano passou a aceitá-los. Sem migration;
  `apply_onboarding` não apaga progresso (replanejar preserva).
- **D105 · XP pela atividade antiga.** Microetapa não dá XP; a atividade antiga é marcada concluída
  quando todas as suas microetapas aplicáveis terminam (regra `computeXp`, uma vez). Atividade antiga
  já concluída ⇒ microetapas concluídas (progresso histórico preservado).
- **D106 · Aprendizado × execução.** Etapas de aula = atividades de aula do motor (mesmo ID); só elas
  sincronizam com a conclusão da aula na biblioteca. Ações práticas nunca são marcadas por aula.
- **D107 · Não aplicável ≠ concluída.** Etapas fora do perfil ficam recolhidas com motivo; a decisão
  “já tenho conta” na jornada vence a resposta do onboarding e pode ser trocada.
- **D108 · Telas.** Mapa vertical (`/meu-plano`) com uma etapa “Você está aqui” e execução em rota
  própria (`/meu-plano/etapa/[id]`, 404 para ID desconhecido), uma ação por tela, botão fixo acima da
  barra inferior, “Próxima etapa” imediata e volta ao mapa posicionada na etapa (âncora). O Início
  abre direto a microetapa atual. Componentes do checklist antigo removidos (sem uso).
- **D109 · Prints só reais.** Manifesto `src/content/jornada-prints.json` (vazio) + `public/jornada/`;
  sem print, “Print desta etapa pendente de cadastro”. Nada de imagem genérica.
- **D110 · Conteúdo como proposta.** 6 fases e 57 microetapas são proposta técnica preliminar;
  procedimentos do TikTok marcados para revisão; métricas numéricas da reunião (CTR, estoque,
  conversão) não entraram como regra.

## 24/11/2026 — Navegação 2.0 e interface corporativa

- **D111 · Sete destinos, sem “Mais”.** Início, Plano, Aulas, Estúdio, Produtos, Tribo e Perfil, na
  barra inferior (< 1024 px) e na lateral (desktop), a partir de `src/lib/navigation/destinations.ts`.
  Substitui a D46. Cada rota tem um destino dono, ativo também nas subrotas (teste impede rota órfã).
- **D112 · Rótulos compactos em vez de menu extra.** Abaixo de 360 px, “IA” e “Loja” (mesma fonte de
  11 px). Nome acessível sempre contém a palavra visível (“Tribo, Comunidade MVF”, “Loja de produtos”).
- **D113 · Perfil como central.** Conta, Minha evolução (XP/nível pela mesma fonte do card de pontos +
  Desafios, Ranking, Conquistas, Recompensas), Ajuda e informações, Conta (respostas, ajustar plano,
  sair) e controles da demo no celular. Disponível para todas as contas; não mostra e-mail, categoria,
  preço ou benefício não confirmados; “Conhecer outros planos” é só “Em breve”, sem checkout.
- **D114 · Destinos de Virais, Lives, Materiais e Minhas vendas.** Virais → Estúdio (atalhos no Início e
  no Estúdio); Lives → Tribo; Materiais → Aulas; Minhas vendas → Produtos. `/mais` → `/perfil`.
- **D115 · Modo foco no App Shell.** `isAppNavHidden`: sem barra nem lateral no onboarding não concluído e
  nas rotas de `FOCUS_ROUTE_PREFIXES` (reservado para o primeiro acesso com vídeo).
- **D116 · Início por prioridade.** Próxima ação da jornada (com progresso do mesmo motor) → Para hoje e
  área de membros → Ferramentas (Virais, Estúdio) → Avisos (com Lives e Tribo) → “Precisa de ajuda?”.
  Saíram do Início: acesso rápido de 4 ícones, lista “Sua jornada” (repetia o mapa), desafios e card de
  pontos (agora no Perfil). Nenhuma funcionalidade removida.

## 24/11/2026 — Identidade visual 2.0 (vinho + nude)

- **D117 · Paleta invertida a pedido da expert.** Vinho profundo (`wine`, `wine-deep`) vira a cor da
  moldura (cabeçalho, lateral, barra inferior, login) e dos blocos de destaque (próxima ação, mapa,
  perfil); bege/off-white quente (`canvas`, `card`, `paper`) substitui o branco; bordô (`brand`) fica
  para ação; quase preto (`ink`) só pontual (blocos de prompt, cartões especiais). Tokens provisórios,
  só em `globals.css`. Contraste AA conferido por par de tokens e por auditoria no navegador.
- **D118 · Tipografia de produto.** Playfair (serifada) + DM Sans → Inter para tudo (via `next/font`,
  sem dependência nova). A classe `font-serif` foi mantida e agora aponta para Inter com espaçamento de
  título, para não tocar 90+ usos.
- **D119 · Menos “candy”.** Raios globais reduzidos (xl 10 px, 2xl 12 px, 3xl 16 px), botões e
  chips `rounded-lg`, bolhas decorativas e degradês ornamentais removidos (degradês sobre fotos
  ficaram, recoloridos em vinho, porque garantem leitura). Mapa do plano em linha do tempo reta.
- **D120 · Foco visível sobre vinho.** `.mvf-on-wine` troca o contorno de foco para o rosa de
  destaque; painéis claros dentro da moldura (`.mvf-light`) voltam ao bordô.
- **D121 · Vidro fosco bordô no celular.** Abaixo de 1024 px, cabeçalho e barra inferior usam `.mvf-glass`
  (bordô rosado `--mvf-glass` 124 32 57 a 86% + blur 14 px), com cantos de 20 px nas bordas voltadas ao
  conteúdo. Opacidade escolhida pelo pior caso (conteúdo claro por trás): texto ≥ 5,7:1, rótulo inativo
  (`on-glass-muted`) ≥ 4,6:1. Sem suporte a blur, cai para 97% de opacidade. Destino ativo da barra: cápsula
  clara em relevo e ícone 10% maior. Desktop mantém a moldura vinho sólida.

## 25/11/2026 — Correção visual: paleta restrita, topo limpo, barra flutuante

- **D122 · Só duas famílias de cor.** Bordô `#a4052d`/`#b8002e` e bege `#fffbf8`/`#f6efe0`. Todos os
  tokens são essas cores ou misturas/transparências delas (pré-calculadas em `globals.css`). Sem branco,
  rosa claro, cinza, verde ou amarelo: `success`/`warning` passam a bordô (o ícone e o texto dizem o
  estado). Classes `*-white`/`*-black` trocadas por `*-paper`/`*-wine-deep`; degradês sobre fotos e
  medalhas do ranking também. Substitui D117 (paleta) e o vidro “rosado” da D121.
- **D123 · Topo sem marca.** Removidos faixa, logo, nome, trilha e cartão do usuário do topo (também
  na lateral do desktop). Fica só o sino (e o aviso de sincronização das contas reais, funcional).
  Sair da conta e identificação ficam no Perfil.
- **D124 · Barra inferior flutuante.** Retângulo com cantos de 12 px, afastado 4–12 px das laterais e
  8 px acima da área segura, vidro bordô principal a 85% com blur 16 px; bolha ativa em vidro
  (bege 15% + borda clara). Barras fixas (Plano, Estúdio, Tribo) sobem para `5.25rem + safe area`.

## 25/11/2026 — Rolagem ao trocar de página

- **D125 · Nova rota abre no topo (regra única).** `ScrollReset` (`src/components/layout/scroll-reset.tsx`),
  montado uma vez no App Shell depois do `<main>`: mudou o pathname → `window.scrollTo(0)` instantâneo.
  Causa: quem rola é a janela, o `<Link>` do Next mantém a posição quando a nova página ainda aparece
  na viewport e as telas visitadas ficam vivas no `<Activity>`. Voltar/avançar também vão ao topo
  (`history.scrollRestoration = "manual"` + reforço após o quadro). Exceções: primeira carga e URL com
  âncora. Tocar no destino atual da barra/lateral volta ao topo.
- **D126 · Mapa só centraliza a etapa pela âncora.** Removida a “última etapa” em memória (gravada a cada
  visita, fazia qualquer ida ao Plano pular para a etapa). Agora só “Mapa” na tela da etapa
  (`/meu-plano#no-<etapa>`) posiciona o mapa; navegação normal para o Plano abre no topo.

## 25/11/2026 — Identidade visual definitiva

- **D127 · Paleta definitiva: borgonha `#800020` + off-white `#FAF9F6`.** _(SUBSTITUÍDA pela D184.)_ Substitui D117 e D122. Tokens
  semânticos em `globals.css` (todos derivados das duas cores); `success`/`warning` em borgonha. Referência:
  `docs/IDENTIDADE_VISUAL.md`. Teste `src/lib/design/palette.test.ts` barra hex/rgb fora da paleta.
- **D128 · Menu inferior congelado.** _(SUBSTITUÍDA pela D184.)_ Tokens próprios `--nav-*` com os valores aprovados (vidro 164 5 45 a
  85%, rótulos `#FFFBF8`/`#F2D9DC`, foco `#F6EFE0`) e classe `.mvf-nav`; a paleta global não o altera
  (verificado por estilo computado e teste).
- **D129 · Sem selos de desenvolvimento.** `DemoBadge` virou nota de texto discreta; removidos os selos de
  cabeçalho (Início, Plano, Aulas, Estúdio, Produtos, Tribo, Lives, Desafios, Ranking, Conquistas,
  Recompensas, Perfil, Suporte, Regras/FAQ, Materiais, Virais) e os repetidos por item (posts, lives).
  Honestidade mantida em contexto: resultado do Estúdio rotulado “modelo local (sem IA)” no próprio bloco
  de saída, “Produto demonstrativo”, “Aula de exemplo”, avisos de Lives/Marketplace/Regras, ações simuladas.

## 26/11/2026 — Assistente MVF (suporte com IA)

- **D130 · Arquitetura real, ativação por portão.** `src/lib/support-ai/` (puro) + `server.ts` (server-only) +
  Server Actions em `/suporte/chat`. Contas reais só veem o chat com `MVF_SUPPORT_AI_ENABLED=true`,
  `MVF_SUPPORT_STORE=supabase`, DeepSeek e service role. Demo: adaptador em memória por aba + modelo local
  rotulado. Detalhes e portões em `docs/SUPORTE_IA.md`.
- **D131 · DeepSeek só no servidor.** `deepseek-flash` (conferido na doc em 26/11/2026), sem raciocínio, sem
  ferramentas, `user_id` anônimo. Chave nunca `NEXT_PUBLIC_`; há teste de que nenhum cliente importa o servidor.
- **D132 · RAG textual primeiro.** Postgres FTS português (GIN) e BM25 em memória; pgvector depois (a DeepSeek
  não tem embeddings). Só documentos aprovados chegam às alunas; trechos com instruções ao modelo são descartados.
- **D133 · Conversas no banco + TXT no campo TEXT.** Mensagens individuais com `seq` único; encerramento em duas
  fases (`closing` → TXT gerado no servidor → `closed` só se a contagem bater), idempotente. Respostas do
  assistente e arquivamento só via service_role. Retenção sem prazo até política aprovada.
- **D134 · Chat em modo foco.** `/suporte/chat` entra em `FOCUS_ROUTE_PREFIXES`: barra e lateral somem pela regra
  existente, sem alterar o design congelado (D128). Altura acompanha o `visualViewport` (teclado).
- **D135 · Encaminhamento honesto.** Assuntos sensíveis oferecem “Falar com a equipe”; registra o pedido e mostra
  só canal oficial configurado (`MVF_SUPPORT_CONTACT_URL`). Nunca “atendente acionado”, protocolo ou prazo.

## 26/11/2026 — Nina 2.0

- **D136 · Nina e prompt definitivo.** Persona em `persona.ts`, prompt versionado só no servidor com o núcleo da
  equipe + proteções técnicas. Detalhes em `docs/SUPORTE_IA.md` §17 e `docs/CONFIGURACAO_NINA.md`.
- **D137 · Provedor explícito.** `MVF_SUPPORT_PROVIDER=local|deepseek`; sem troca silenciosa para o modelo local.
  Cada resposta registra provedor/modelo/tokens (meta) para comprovar a origem.
- **D138 · Botão “Abrir aula” validado pelo servidor.** O modelo só sugere `[[aula:ID]]`; o servidor valida e monta
  `/aulas/<id>`. Abrir arquiva o atendimento (motivo `abriu_aula`) antes de navegar. Alunas reais: só aulas oficiais
  e só com `MEMBER_LESSONS_LIVE`.
- **D139 · Encerramento automático só com confirmação explícita** (`decideAutoClose`), mesmo mecanismo do manual,
  motivo registrado no banco e no TXT. Assunto da equipe pendente nunca encerra sozinho.
- **D140 · Documentação do app versus código.** Guias estruturados com rotas e arquivos monitorados; teste barra rota
  inexistente e disponibilidade divergente; `npm run nina -- docs-status|docs-stamp` detecta mudanças.
- **D141 · Base do curso no banco (27/11/2026).** O operador entregou um documento único com as aulas
  (`modulos/`, fora do Git). `support-kb split` gera um arquivo por aula (aprovado pelo operador) e `support-kb push`
  grava no Supabase pela chave de serviço (prévia sem `--execute`). As aulas ainda não têm id no catálogo, então
  chegam à Nina como “sem botão no app” e o servidor remove qualquer frase que prometa botão inexistente
  (`dropButtonClaims`). Os 27 guias do app foram aprovados pelo operador e enviados com `--app`.
- **D142 · Busca do banco por qualquer palavra.** `websearch_to_tsquery` exigia todas as palavras da pergunta e quase
  nunca achava nada em perguntas naturais. Agora: lexemas da pergunta (dicionário português) unidos por OR, citados,
  ordenados por `ts_rank`; a função também devolve o `type` do documento.
- **D143 · Migration complementar `20261127120000_nina_2_complemento.sql`.** O banco publicado recebeu a versão
  anterior da `20261126120000`. O complemento é idempotente (colunas, funções novas, troca de assinaturas e busca)
  e um teste garante que “versão antiga + complemento” fica idêntico a um banco novo.
- **D144 · Interface da Nina sem dado técnico.** Cabeçalho “Nina / Suporte MVF”; sem provedor, modelo, tokens,
  ambiente ou fontes. A prova de origem fica no servidor (log `[nina]` e `meta` no banco). O navegador nem
  recebe esses campos (`ClientMessage`/`ClosedInfo` enxutos).
- **D145 · TXT privado.** A aluna não baixa a transcrição: saem o botão, as ações `exportTranscriptAction` e
  `listMyConversationsAction` e o método do repositório. No banco, leitura da aluna por coluna (migration
  `20261127150000`, proposta local). Exportação só pela equipe (`support_admin_export` + rota
  `/api/admin/suporte/<id>/transcricao`), com auditoria. Acesso aos próprios dados: procedimento administrativo.
- **D146 · Encerramento automático por mensagem inteira.** Causa do bug: o classificador achava “é só isso”,
  “consegui” ou “funcionou” em qualquer ponto da frase (“não, é só isso que aparece”). Agora a confirmação
  precisa ser praticamente a mensagem inteira, e negação/ressalva/pergunta em qualquer ponto bloqueia.
- **D147 · Sugestões de aula só com relevância.** Ids do modelo precisam ter vindo na busca da pergunta atual;
  sem eles, no máximo uma aula, com busca clara e título ligado à dúvida.

- **D148 · Saudação só pelo servidor.** `support_start_conversation` não grava mais o texto vindo do cliente
  como fala da assistente (dava para forjar “resposta da Nina” no histórico/TXT por chamada direta). A
  migration 20261127150000 tira a gravação; o repositório grava a saudação pelo service role quando a
  conversa vem vazia (funciona antes e depois da migration).
- **D149 · `support-kb push` seletivo.** Só envia documentos novos ou com texto/status diferente do banco
  (compara `text_hash`), aceita `--only` e mostra a prévia por documento e quem passaria a aprovado.
  Reenviar tudo apagava e regravava os trechos das 74 aulas sem necessidade.
- **D150 · Verificação do banco sempre somente leitura e testada.** `supabase/checks/nina_estado_somente_leitura.sql`
  (um SELECT, testado em transação READ ONLY) e `npm run nina:db-check` (projeto por arquivo, sem rede,
  ref mascarado, nunca chaves). Ordem de ativação em `docs/ATIVACAO_NINA.md`; retenção é proposta em
  `docs/RETENCAO_ATENDIMENTOS.md` (nenhum prazo nem expurgo sem aprovação).

- **D151 · Correções da auditoria de segurança (P2).** (1) Limitador do login não zera mais os bloqueios
  ao encher o mapa (poda: vencidas → nunca recusadas → recusadas mais antigas). (2) Trechos da busca do
  banco passam por `looksLikeInjection` (`chunksFromSearchRows`) e a tag `contexto_sistema` é neutralizada.
  (3) Cabeçalhos em todas as rotas: `X-Frame-Options: DENY`, `frame-ancestors 'none'`, `nosniff`,
  `Referrer-Policy`, `Permissions-Policy` (câmera/microfone/localização). CSP completa fica para depois,
  testada antes em Report-Only.
- **D152 · Plano, progresso e onboarding só pelas funções.** As três funções viram security definer com
  checagem explícita de login e acesso ativo; a aluna perde INSERT/UPDATE diretos e continua lendo
  (migration `20261129120000_plano_so_por_funcao.sql`, PROPOSTA local, aplicar com autorização).
- **D153 · /admin continua respondendo com a tela de 403 (HTTP 200).** Nenhum dado vaza (a decisão é no
  servidor). `forbidden()` exige a opção experimental `authInterrupts`; rever quando ela for estável.

- **D154 · Páginas legais públicas com fonte única e nada inventado.** `/privacidade`, `/termos`, `/reembolso` e
  `/cookies` (sem login) leem `src/config/legal.ts`: inventário real de dados, fornecedores e cookies (com teste
  contra o código) e campos da empresa/políticas `null` → “A confirmar” até validação jurídica. Links no rodapé
  de todas as telas públicas (`PublicShell`) e no Perfil. Sem banner de cookies enquanto só houver cookies
  essenciais; entrou rastreador opcional → banner com recusa antes de ativar. Preferências opcionais nunca
  pré-marcadas.

- **D155 · Vídeos Virais 2.0: catálogo oficial de vídeos reais, Storage privado e URL temporária.** A galeria de
  descrições fictícias saiu; a biblioteca lê só `src/content/virais-oficiais.json` (metadados + chaves, nunca MP4 ou
  URL). Alunas veem só `publicado` (exige autorização de uso, miniatura e origem/data do GMV); sem publicados, “Em
  breve”. O navegador manda só o ID; o servidor autoriza e assina a URL do bucket privado `videos-virais` (sem policy
  em `storage.objects`; só service role no servidor). Vídeo direto do Storage, nunca proxy na Vercel. Miniaturas
  locais em `/public` (custo e cache). Camada de mídia com provedores `supabase | local | r2` (R2 só no contrato).
  Salvos em memória da sessão. “Modelar vídeo” leva só o cadastrado; desabilitado onde o Estúdio está “Em breve”.

- **D156 · Produtos 2.0: “Produtos selecionados” com dados informados, sem comissão, liberado para alunas.** O mesmo
  catálogo (`produtos-oficiais.json` + API `productCatalog`) ganhou preço em CENTAVOS (`amountCents`; o antigo `amount`
  em reais ainda é aceito e convertido sem arredondar), `rating` (nota + nº de AVALIAÇÕES, nunca vendas), `collections`,
  `order`, `dataSource` e `infoUpdatedAt`; marca passou a ser opcional (nunca inventar). Os 5 produtos informados pela
  equipe em 04/12/2026 são `oficial`/`aprovado`, com imagem real em `public/produtos/` (originais preservados em
  `produtos/`, fora do Git). A interface da aluna não exibe comissão em lugar nenhum (o campo continua no contrato e no
  painel interno). O portão saiu do `DemoModule` para `src/app/(app)/marketplace/layout.tsx` + `marketplaceAccess()`:
  alunas reais veem só oficiais APROVADOS (demonstrativos e rascunho NUMI = 404); demo/prévia veem tudo, rotulado.
  Salvos/Meus produtos de alunas reais ficam em memória da sessão (sem localStorage), com aviso. “Criar conteúdo para
  este produto” leva ao Estúdio só nome (cortado por palavras, ≤ 60) e o que estiver cadastrado, nunca preço; onde o
  Estúdio está “Em breve”, o botão fica desabilitado.

- **D157 · MVF SCALE Etapa 01: primeiro acesso + triagem oficial, só no desenvolvimento.** A especificação é o
  PDF “FORMULÁRIO DE TRIAGEM – MVF SCALE” (19 páginas), rastreado em `docs/MVF_SCALE_IMPLEMENTACAO.md`.
  - **Onde fica:** fonte única tipada e versionada em `src/lib/triagem/` (`mvf-scale-triagem-1`), com 21 perguntas
    de IDs estáveis e 2 campos condicionais. A numeração canônica do Bloco 5 é 18–21.
  - **O que vai para o plano:** as perguntas 3–6 ficam só para a equipe e nunca entram no `planInput`. Pergunta
    pulada fica “não se aplica” e nunca vira “Não”. Respostas inaplicáveis são guardadas como rascunho e não
    chegam ao motor.
  - **Interpretações a confirmar:** objetivo (6) em texto livre; melhor dia (19) com um dia só; rótulos de
    seguidores normalizados; renda e comissão sobrepostas ficam como no PDF.
  - **Fluxo e acesso:** `/primeiro-acesso` (vídeos → transição com aviso de dados → Blocos 1–3 → estrutura da
    conta → Blocos 4–5 → revisão) existe só com `NODE_ENV=development` (demo ou `MVF_TRIAGEM_OFICIAL=true`).
    Em produção responde 404, e `/onboarding` continua intacto.
  - **Estado:** em memória, sem localStorage e sem IA. O fim é um “estado intermediário” que não afirma plano
    gerado.
  - **Alunas antigas:** política `nao_exigir` (ninguém é forçada). O plano antigo não conta como triagem nova.

- **D158 · MVF SCALE Etapa 02: motor determinístico do plano, só no desenvolvimento.** Novo motor versionado
  (`scale-motor-1`, metodologia `mvf-scale-metodologia-1`) em `src/lib/plano-scale/`, evolução do plano (não um
  terceiro motor ativo): lê só o `planInput` da triagem e não toca `buildPlan`, `PlanProvider`, `statusMap` nem XP.
  - **Catálogo × regras:** 30 blocos B00–B30 sem B20 com texto do PDF; condições nomeadas em `rules.ts`; linhas “Dev:”
    viram metadados.
  - **IDs:** tarefas `t-s-<bloco>-<chave>`, estáveis e compatíveis com `user_task_progress`; variantes (foto real × IA)
    com IDs distintos; B29 com um único ID nos dois lugares.
  - **Shop liberado** é declarado (seguidores, afiliada ou marco 1.000), nunca verificado. Sem Shop, só a Etapa 3 e
    tarefas `requiresShop` ficam bloqueadas.
  - **Armazenamento:** contrato + adaptador em memória (some ao recarregar). Sem localStorage. Persistência real e
    proxy das rotas novas: Etapa 06.
  - **Legado:** nenhuma equivalência comprovada com o plano antigo (`LEGACY_EQUIVALENCES = []`).
  - **Aulas citadas** ficam pendentes (`catalogLessonId: null`) até existirem no catálogo do app; prints pendentes.

- **D159 · MVF SCALE Etapa 03: experiência guiada de conta, perfil, crescimento e TikTok Shop (só no desenvolvimento).**
  - **Motor continua a fonte única:** componentes em `src/components/plano-scale/kit/` só leem o `plan` e disparam
    ações canônicas; extensões do catálogo são campos opcionais nos itens existentes (sem segundo catálogo).
  - **Kit do perfil:** fonte única das escolhas (nome, @, bio) = `FirstAccessState.setup.fields`; os MESMOS editores no
    primeiro acesso e no plano. No plano, editar escolhas não invalida a entrega (não mudam regra). Escolher, salvar ou
    copiar nunca conclui; “Está certo” conclui só as tarefas canônicas do item (tudo ou nada).
  - **Nome e @ separados** também no contrato (`nomeConfirmado` / `arrobaConfirmado`).
  - **B01 retido** até aprovação operacional: tarefas bloqueadas, plano segue (próxima ação pula).
  - **B09:** passo 7 é espera real (“Fui aprovada” / “Ainda em análise” = adiar); 8–9 aguardam. Nunca muda a pergunta 7.
  - **Prints:** manifesto próprio `src/content/scale-prints.json`, chave = ID estável, só `aprovado` aparece;
    inventário gerado do catálogo. **Aulas:** link só com `catalogLessonId` real (todas pendentes).
  - Títulos curtos e “Como saber que deu certo” são textos de apoio a validar pela equipe.

- **D160 · MVF SCALE Etapa 04: produtos, conteúdo e rotina (B13–B24), só no desenvolvimento.**
  - **Motor continua a fonte única;** componentes novos em `kit/` (`product-blocks`, `content-blocks`, `routine-blocks`,
    `workbench`). B23 ganhou a variante 100% IA (`semana-ia`; `semana-3` só imagem) e `awaitingApproval` (tempo da Dani).
  - **Espaço de trabalho** (`workspace.ts`) dentro do `ScaleRecord`: produto escolhido por perfil, análises (máx. 10),
    preferência de estrutura e meta diária. Nunca conclui tarefa nem dá XP; preservado ao replanejar. Dia e horas
    ficam só na triagem (nada copiado).
  - **Análise de produto** sem nota e sem aprovação: cada critério Atende / Não atende / Ainda não informado; loja só
    reprova com as duas condições do PDF; conversão = compras ÷ carrinho (conta inteira).
  - **Multiplicação:** `MULTIPLICATION_PLANS` é a fonte única; reserva = produção − meta; desenho de no máximo 32 linhas.
  - **Integrações:** atalhos validados (`safePlanHref`) com liberação decidida no servidor; Estúdio pelo `studio/seed`
    existente; volta ao bloco de origem (`returnPoint`). Categoria → Marketplace só literal (Maquiagem, Skincare).
  - **PostIQ:** `src/config/postiq.ts` com `url: null`; sem botão até https aprovado. NUMI: só produto oficial aprovado.

- **D161 · MVF SCALE Etapa 05: metas, evolução, proteção, otimização e Início (B26–B30), só no desenvolvimento.**
  - **O motor continua sendo a única fonte.**
    - O motor entrega `weeks` (B26) e `levels` (B27).
    - Componentes novos: `goal-blocks.tsx` e `protection-blocks.tsx`.
    - Regras puras em `protecao-ajuste.ts`.
    - Nenhum texto oficial copiado nas telas.
  - **B28:** a conferência dos 6 cuidados fica em `workspace.protection` e não é progresso.
    - A confirmação canônica única só vale por `confirmProtection`.
    - `guardProgressAction` recusa o “Já fiz” genérico.
    - A venda continua bloqueada pelo motor (`saleVideo`), e `applyProgress` recusa concluir tarefa bloqueada.
    - O 6º cuidado aceita “não se aplica agora”.
  - **B29:** a aluna escolhe uma das 4 situações; o app não tem limites de CTR ou retenção para vídeos.
    - A escolha fica em `workspace.diagnosis`, a mesma nas Etapas 5 e 8, com histórico.
    - O print das métricas tem o ID `ref-s-b29-prints`.
  - **B30:** a situação de vendas só muda pela triagem (perguntas 7 e 9).
    - Anotações opcionais em `workspace.optimizations`.
    - A calculadora é a mesma do B23.
  - **Início:** a mesma página, sem segunda página inicial.
    - O servidor decide (`triagemActivation`, só no desenvolvimento) e o painel só aparece se há plano na aba (`scale-presence`).
    - O painel é carregado sob demanda.
    - Tudo vem de `scaleHomeSummary(plan)`; a porcentagem vem de `progressPercent`, a mesma do mapa.
    - “Continuar” leva a `?tarefa=`, validado por `resolvePlanTarget`, que não abre tarefa bloqueada.
  - **Menu “Plano”:** leva a `/meu-plano/scale` só com portão + plano na aba (`navHrefFor`); o visual não mudou; sem redirecionamento automático.
  - **Propostas complementares de UX** (atalhos, anotações, resumo no Início) estão marcadas como tal em `docs/SCALE_METAS_EVOLUCAO_PROTECAO.md`.

- **D162 · MVF SCALE Etapa 06: persistência só pelo servidor e portão de ativação no servidor.**
  - **Escrita e leitura só pelo servidor.** Funções `scale_*` são `security definer`, `search_path` vazio e liberadas
    só para `service_role`; tabelas com RLS ligada, sem políticas e sem privilégio para `anon`/`authenticated`.
    - Motivo: as regras do plano (B28, tarefas bloqueadas, aplicabilidade, produto conhecido) existem só no motor
      TypeScript; uma RPC chamável pelo navegador as contornaria.
    - O servidor reautoriza a aluna (`authorizeScaleAction` = `authorizeMemberAction` + portão) e as funções
      conferem de novo `private.has_active_access`.
  - **O navegador manda intenções, não estado.** `parseDraft`/`parseCommand` validam o formato; o plano é montado no
    servidor a partir das respostas GRAVADAS; a hora é sempre a do servidor.
  - **Concorrência otimista por revisão.** Rascunho em conflito devolve a versão mais nova com aviso; progresso e
    espaço de trabalho em conflito são reaplicados sobre o estado novo pelo motor (até 3 vezes). Nada sobrescrito em
    silêncio; sem fallback para memória.
  - **Portão `decideScaleGate` (puro) em vez de só `NODE_ENV`.** `MVF_SCALE_MODE=homologacao` liga só para contas em
    `scale_rollout`; `lancamento` exige também todas as aprovações de `src/config/scale-lancamento.ts` e do aviso de
    dados. Sem a migration na versão certa ou sem chave de servidor: desligado.
  - **Alunas antigas (A7 pendente):** `MVF_SCALE_LEGACY=manter` (padrão) ou `convite` (opcional, nunca forçado).
  - Detalhes: `docs/SCALE_PERSISTENCIA.md`.

- **D163 · Gestão real: um painel, dois modos; leitura com a sessão da equipe e auditoria no banco.**
  - `/gestao` real só com `MVF_GESTAO_MODE=real` + Supabase; nunca junto com o painel demonstrativo (as ferramentas
    demo respondem 404 no modo real; as telas reais dizem “só na operação real” no modo demo).
  - Três barreiras: modo real → `can()` com papel do banco → função SQL confere o papel de novo (`private.has_staff_role`)
    e grava `admin_audit_log`. Leitura com a sessão da equipe, nunca service role (o banco precisa saber quem leu).
  - Permissões novas `students:read` (admin, support, expert) e `students:sensitive` (admin: perguntas 3–6, com clique
    explícito e auditoria própria). Matriz a aprovar (A10). Detalhes: `docs/SCALE_GESTAO.md`.

- **D164 · Metodologia: texto separado de regra; publicação por arquivo aprovado.**
  - Estrutura (blocos, IDs, condições) só no código com teste. Textos em `src/content/scale-editorial.json`, aplicados
    só com `status: "publicado"`, `approvedBy` e `basedOn` = `METHODOLOGY_VERSION`.
  - Sem edição direta em produção: painel demonstrativo exporta → `npm run scale-editorial -- diff` →
    aprovação registrada → `import --write` → testes → deploy. Motivo: rastreabilidade pelo Git e nenhuma regra
    alterável por formulário.

- **D165 · Mídia privada do primeiro acesso e `.vercelignore`.**
  - Vídeos do primeiro acesso podem ser `provider: "privado"` (bucket + caminho validado); o servidor gera URL
    assinada de 1 h só depois do portão. Nada pago em `public/`.
  - `.vercelignore` exclui `modulos/`, `produtos/`, `public/media-local/` e `.env*` também num deploy pela CLI (teste
    compara com o `.gitignore`).
  - Preflight conhece `MVF_SCALE_MODE`/`MVF_SCALE_LEGACY`/`MVF_SCALE_ROLLOUT`/`MVF_GESTAO_MODE` e falha em
    `lancamento` com aprovação pendente. Homologação e lançamento: `docs/SCALE_HOMOLOGACAO.md`, `docs/SCALE_LANCAMENTO.md`.

- **D166 · Vídeos do primeiro acesso sem mídia não bloqueiam (APROVADO pelo operador em 09/12/2026).**
  - Enquanto boas-vindas e Tribo estiverem com `source: null`, a aluna continua normalmente
    (`videoBlockReason`): nada de reprodução exigida, o status fica “pendente” (nunca vira “assistido”)
    e as telas seguem no fluxo com “Este vídeo estará disponível em breve · Você pode continuar normalmente.”
  - Sem controles de simulação nem mensagem técnica fora do desenvolvimento (a simulação continua só com
    `allowVideoSimulation`, que é falso no modo persistido; o servidor rebaixa “simulado” para “pendente”).
  - Com a mídia cadastrada, vale a regra `completion` configurada (`livre` ou `ate_o_fim`).
  - `SCALE_APPROVALS.firstAccessVideos = "aprovado"`.

- **D167 · Alunas antigas: convite opcional, nada do fluxo anterior muda (PROPOSTA, aguarda aprovação final).**
  - Com `MVF_SCALE_LEGACY=convite`, quem tem plano antigo e nenhum dado SCALE vê no Início o cartão
    “Conheça o novo plano de ação” (opcional). Sem aceitar, tudo continua como antes.
  - Ao montar o plano novo, o Início e o menu “Plano” passam a mostrar o MVF SCALE, e “Ver o meu plano
    anterior” (Início e Meu Plano) leva a `/meu-plano`, que continua funcionando com o plano e o progresso antigos.
  - Preservados sem alteração: matrícula, papéis, respostas e plano antigos (`onboarding_submissions`,
    `user_plan_snapshots`), progresso (`user_task_progress`, de onde vem o XP). Teste no banco: o fluxo SCALE
    completo não muda nenhuma tabela fora de `scale_*`. Favoritos, conquistas e aulas assistidas não têm
    gravação real hoje (só a demo em memória), então não há o que migrar nem perder.
  - O progresso antigo NÃO é copiado para o plano novo (estruturas e IDs diferentes; nada é deduzido).
  - `SCALE_APPROVALS.legacyTransition` continua `aguardando_aprovacao` até o operador confirmar.

- **D168 · Revisão da metodologia para produção: o que não está aprovado não chega à aluna, sem travar o resto.**
  - Blocos com `editorial: "aguarda_aprovacao_operacional"` (hoje só o B01, VPN) ficam FORA do plano das alunas
    por padrão (`buildScalePlan` sem `previewHeld`): não aparecem, não contam no progresso, não viram referência.
    Só a prévia do desenvolvimento em memória os mostra, bloqueados e rotulados.
  - Notas internas (“A validar antes da produção…”, “a validar”, “Ambiente de desenvolvimento…”) só na prévia;
    a aluna vê um aviso neutro (`EXTERNAL_RULES_NOTE`: regras do TikTok mudam, confira no TikTok e nas aulas
    oficiais). Teste estático impede nota interna sem condição de prévia nas telas da aluna.
  - Materiais ausentes continuam indisponíveis sem bloquear: aula sem ID = “Ainda não disponível no app”; print
    sem arquivo = imagem de apoio “em breve”; PostIQ = “Em breve” (sem botão). Nada inventado.
  - Continua para o operador aprovar (`methodology`): os 12 blocos com `externalReview`, os 5 `texto_pdf_a_validar`
    (B21, B23, B28, B29, B30) e as interpretações registradas em `devNotes` (`docs/MVF_SCALE_IMPLEMENTACAO.md`).

- **D169 · Aviso de uso de dados: proposta de texto (aguarda aprovação).**
  - `PRIVACY_NOTICE.version = "proposta-2026-12-09"`, `status: "aguardando_aprovacao"`. Descreve só o que existe:
    perguntas, finalidade, guarda na conta, acesso restrito e auditado da equipe, correção por “Editar respostas”.
    Não menciona prazo de retenção, base legal, exclusão nem canal específico (ainda `null` em `legal.ts`).
  - O preflight passou a exigir também essa aprovação no modo `lancamento` (igual ao portão).
  - Substituída pela versão `proposta-2026-12-09-v2` (D172).

- **D170 · Porta de entrada das telas do plano com o MVF SCALE (autorizada pelo operador em 09/12/2026).**
  - Regra pura `decideEntry` (`src/lib/plano-scale/entry.ts`), aplicada no servidor por `guardPlanEntry` em Início,
    Meu Plano, etapa antiga e `/onboarding` (`<OnboardingGate route=…>`).
  - SCALE persistido + aluna NOVA (sem questionário nem plano antigo): sem plano SCALE → `/primeiro-acesso` (retoma o
    rascunho ou a montagem); com plano SCALE → Início personalizado; Meu Plano/etapa antigos → `/meu-plano/scale`;
    `/onboarding` → `/inicio`. Ela nunca é obrigada a responder o questionário antigo.
  - Aluna ANTIGA: nada é redirecionado (convite voluntário; plano anterior sempre acessível; o cartão do Início vira
    “Continue o seu plano de ação” quando há rascunho).
  - SCALE desligado/memória, sem matrícula, revogada ou anônima: comportamento anterior intacto.
  - Falha de consulta (banco, rede, tempo) SOBE como erro; só “função SCALE ausente” (`PGRST202`/`42883`) desliga
    (`isMissingScaleFunction`). Antes, qualquer erro em `scale_schema_version` desligava o SCALE em silêncio.
  - Contexto extraído para `resolveScaleContext` (puro, dependências injetadas) e testado contra Postgres com todas as
    migrations (`supabase/tests/scale-entry.test.ts`): sessão por `my_access()`, fluxo antigo lido com RLS como a aluna.

- **D171 · Adequações editoriais para produção (autorizadas pelo operador em 09/12/2026; `methodology` continua pendente).**
  - Só TEXTO no catálogo estrutural; IDs, condições, itens e progresso iguais (teste `adequacoes.test.ts`).
  - B02/B03: tipo de conta como recomendação do método (não requisito universal); segurança preservada.
  - B07: marco de 1.000 e meta de 7 dias mantidos; “não garante a liberação”.
  - B09/B10/B11: caminhos como referência que pode mudar; sem garantia de aprovação, prazo ou elegibilidade
    (o B09 não promete mais print ao lado).
  - B12: removida a afirmação sobre pagamento às quartas; texto: “Veja o saldo e os prazos na área de saque do TikTok Shop.”
  - B13: critérios exatos como “critérios do método MVF (não são exigências do TikTok)”.
  - B16: sem R$ 10 mil de GMV como requisito; condições da marca e da campanha (publicação, prazo, reembolso).
  - B28: seis cuidados e confirmação mantidos; “diminuem o risco, mas não garantem que não haverá punição”.
  - Ortografia (B21 “você”, B25, B17, roteiro de 30 dias) sem mudar sentido. B01 e o exemplo da Dani seguem ocultos.
  - Interpretações preservadas: B21 uma tarefa por formato; multiplicação como consulta/planejamento; B29 determinístico;
    B30 “aguardando resultado” sem vendas.

- **D172 · Privacidade da jornada SCALE (texto pronto; `privacyNotice` e `LEGAL_STATUS` NÃO aprovados).**
  - `DATA_INVENTORY` cobre triagem, perguntas 3–6, nome/@/bio, aceite, vídeos, plano e progresso, workspace (análises,
    diagnóstico, anotações), histórico e registro de consultas. `TEAM_ACCESS` = matriz atual (admin/suporte/expert
    veem respostas do plano e a comissão; perguntas 3–6 só admin; consultas auditadas), conferida por teste com
    `permissions.ts` e com o SQL. A página explica que renda pessoal e comissão têm regras diferentes.
  - Pendências legais só em `legal.ts` (novo `POLICIES.rightsResponseTime`; nada de `value={null}` nas páginas).
  - Aviso `proposta-2026-12-09-v2` (nova versão: a ciência anterior deixa de valer). O canal de contato é o da política.
  - Preflight: aviso em produção enquanto `COMPANY.supportChannel` estiver vazio ou diferente de
    `MVF_SUPPORT_CONTACT_URL`; `MVF_PREVIEW_MODULES=all` em produção passou a ser ERRO (não mascarar módulo incompleto).

- **D173 · Nina conhece o MVF SCALE com contexto mínimo.**
  - O servidor calcula só a FASE (`antigo`, `convite`, `triagem`, `scale`, `desconhecido`) e se há plano anterior,
    com a mesma leitura da porta de entrada. Nada de resposta da triagem, nome, comissão, renda ou anotações vai à
    DeepSeek. Falha de leitura → “desconhecido” (a Nina pergunta qual tela a aluna vê).
  - Guias com `para: "plano_antigo" | "scale"`: a busca entrega à Nina só os da jornada da aluna; trechos sobre VPN
    (B01 retido) nunca chegam ao modelo. System prompt, identidade, provedor e histórico privado sem mudança.
  - 13 guias SCALE novos em `aplicativo.json`, em `rascunho` até o operador aprovar; carimbo `docs-stamp` atualizado.
    Importação no banco real só pelo comando com prévia (`docs/SCALE_LANCAMENTO.md`).

- **D174 · Metodologia SCALE APROVADA e dados oficiais da empresa (operador, 09/12/2026).**
  - `methodology: "aprovado"` em `src/config/scale-lancamento.ts`: a D171 foi aprovada oficialmente. Textos, regras,
    IDs, condições e progresso preservados; B01 (VPN) e o exemplo da Dani continuam ocultos. D166 segue aprovada.
  - `legacyTransition` (D167) CONTINUA pendente; `privacyNotice` e `LEGAL_STATUS` continuam em rascunho. O lançamento
    SCALE segue bloqueado pelo portão e pelo preflight até essas aprovações.
  - `legal.ts`: razão social DG Empreendimentos Digitais LTDA, nome comercial Inva Educação, CNPJ, endereço completo
    (Av. Paulista, 1636, São Paulo/SP), acesso de 12 meses, reembolso em 7 dias pelo canal informado (e-mail).
  - WhatsApp informado NÃO publicado: aguarda confirmação do nono dígito (`supportChannel` = null, sem link). Resolvido na D175.
  - Encarregado (DPO) não definido; nenhuma dispensa declarada. Continuam “A confirmar”: prazo de resposta a
    direitos, retenções (conta, conversas, após reembolso), bases legais, transferência internacional, modelo de
    cobrança, foro, uso de conteúdo e regulamento de prêmios. Teste em `legal.test.ts`.
  - Guias SCALE da Nina conferidos com a D171; seguem `rascunho` (sem aprovação automática nem importação remota).

- **D175 · Decisões finais de lançamento (operador, 09/12/2026): canal oficial, cobrança e alunas antigas = MANTER.**
  - Canal oficial: WhatsApp +55 (48) 99813-8056, `https://wa.me/5548998138056` (`COMPANY.supportChannel`), o MESMO para
    atendimento e pedidos sobre dados (`COMPANY.privacyChannel`). Não é apresentado como canal do encarregado (que
    segue indefinido). Produção: `MVF_SUPPORT_CONTACT_URL=https://wa.me/5548998138056` (o preflight compara). Supera a
    pendência do número na D174. Reembolso continua pelo e-mail informado.
  - Cobrança (`POLICIES.billingModel`): pagamento único, com possibilidade de parcelamento, sem renovação automática;
    acesso de 12 meses; reembolso em 7 dias. Integração Kiwify sem mudança.
  - **A7 = manter (substitui a proposta de convite D167).** `legacyTransition: "aprovado"` com
    `SCALE_LEGACY_DECISION = "manter"` (versionado em `scale-lancamento.ts`). Quem tem o plano anterior (plano ativo OU
    questionário antigo concluído) continua nele, sem convite, sem cartão e sem migração; aluna nova elegível vai direto
    ao `/primeiro-acesso`. Dados anteriores e registros SCALE já existentes são preservados (quem já tem SCALE continua
    acessando, sem convite). O convite segue implementado, mas só liga com a decisão versionada E
    `MVF_SCALE_LEGACY=convite` (a variável sozinha não muda nada; o preflight dá erro em produção se divergir).
  - Aviso de dados `proposta-2026-12-09-v3` com o canal confirmado (a ciência da v2 deixa de valer); continua
    `aguardando_aprovacao`. `LEGAL_STATUS.draft` continua `true`. O lançamento segue bloqueado só pelo `privacyNotice`.
  - Nina: guia `app-scale-convite-plano-anterior` reescrito para `manter` (ID preservado); a nota da fase “plano
    anterior” proíbe oferecer convite, troca ou migração. Guias seguem `rascunho`; nada importado.

- **D176 · Classificação das alunas com o SCALE liberado (A7 = manter), corrige a régua da D175.**
  - Aluna antiga = tem plano anterior VÁLIDO (snapshot ativo). Mesma régua no portão (`hasLegacyPlan`, servidor), na
    porta (`isLegacyStudent`) e na Nina (`journeyOf`). A D175 contava também “questionário antigo sem plano”: desfeito.
  - Plano anterior válido → continua no plano anterior (portão desligado; nada redirecionado).
  - Plano SCALE → continua no SCALE. Triagem SCALE incompleta → retoma em `/primeiro-acesso` (aluna antiga com
    rascunho preservado: nada forçado, plano anterior intacto).
  - Questionário antigo respondido SEM plano → inicia o SCALE (vai ao `/primeiro-acesso`, nunca volta ao questionário
    antigo); o questionário fica guardado. “Ver o meu plano anterior” só aparece com plano GRAVADO (`savedPlan`).
  - Aluna nova → `/primeiro-acesso`. Falha de banco continua sendo erro, nunca “sem plano”. Sem convite.
  - Testes: `entry.test.ts` (regra pura) e `supabase/tests/scale-entry.test.ts` (Postgres com todas as migrations).

- **D177 · Perguntas 3–6 obrigatórias (decisão empresarial, opção B) e aviso de dados v4 (PROPOSTA).**
  - Decisão EMPRESARIAL do responsável: WhatsApp, ocupação, faixa de renda pessoal e objetivo principal continuam
    obrigatórios, conforme a metodologia; restritos à administração; fora do motor do plano. Finalidades:
    acompanhamento individual, compreensão do contexto profissional e financeiro, identificação das expectativas.
    Não usar para publicidade nem enviar à DeepSeek sem finalidade e base legal próprias.
  - Isso NÃO é validação jurídica: necessidade da coleta e base legal estão em `docs/PRIVACIDADE_MATRIZ.md` §2.
  - Aviso `proposta-2026-12-09-v4` em seções: obrigatoriedade, finalidade por grupo (motor × administração),
    guarda, quem vê, registro de consultas, direitos e canal oficial. O aceite é CIÊNCIA (“Li e entendi…”), nunca
    consentimento genérico. Sem base legal, prazo, porte ou transferência internacional. `privacyNotice` pendente.

- **D178 · “Reiniciar triagem” só para CONTAS DE TESTE (Gestão, admin).** Migration PROPOSTA
  `20261210120000_scale_reinicio_triagem.sql` (não aplicada).
  - Lista `scale_test_accounts` mantida só por CLI (`npm run scale:test-account`, dry-run, auditada). Conta fora da
    lista: o banco recusa (`not_test_account`), inclusive para admin. Sem reinício em massa.
  - `scale_admin_reset_preview` / `scale_admin_reset_triage`: sessão da equipe, papel admin conferido no banco,
    auditadas; transação única, trava por conta e revisões esperadas da prévia (repetição/concorrência = conflito).
  - Arquiva triagem, perguntas 3–6 e plano SCALE em `scale_journey_archive` (sem acesso pela API; recuperável por SQL)
    e devolve a conta ao início do primeiro acesso (vídeos, aviso, todas as perguntas, estrutura, geração).
  - Preserva: conta Auth, compra, papéis, grupo, plano anterior, histórico de planos SCALE, Nina, outras alunas.
  - Aparelho antigo: a revisão da triagem só cresce; o plano novo começa acima do arquivado (`base_revision`);
    comando com revisão antiga (ou sem revisão, código antigo) é recusado com o estado atual; a aba descarta o
    rascunho local ao ver a marca de reinício (`resetMark`). Rascunho com pergunta removida é limpo ao restaurar.

- **D179 · Versão do app, service worker e atualização automática.**
  - Identidade do build DETERMINÍSTICA: Vercel = id do deployment; fora dela `local-<commit>` (ou `MVF_BUILD_ID`).
    Nada de horário fora da Vercel (o config é avaliado mais de uma vez: causaria laço de recarga). `deploymentId`
    ligado (assets `?dpl=`, recarga completa se o servidor mudou), exceto no desenvolvimento.
  - `/api/versao` (build + versões de dados, sem sessão) e `/sw.js` com `no-store`, fora do Proxy.
  - SW só guarda `/_next/static/*` em `mvf-static-<build>`; navegação sempre na rede (página curta sem internet);
    nada de API/RSC/páginas/Gestão/Nina. Versão nova espera a página (`SKIP_WAITING`); ao ativar, apaga só
    caches `mvf-*` antigos. Interruptor `MVF_SW=desligado` (SW que se remove).
  - Política pura (`src/lib/app-update/policy.ts`): aplica ao abrir, ao navegar, em segundo plano e no botão;
    em uso só avisa; adia com gravação/geração/envio/vídeo/texto não salvo; uma recarga por versão por aba (sem
    laço); ChunkLoadError recarrega no máximo 1× a cada 5 min. Perfil → “Sobre o aplicativo”.
  - Não existe manifest: o app instalado é um atalho da tela inicial. Criar manifest (modo app) é decisão separada.

- **D180 · Aviso de dados v5 (PROPOSTA): obrigação ≠ necessidade técnica.** `proposta-2026-12-10-v5`: todas as
  perguntas são obrigatórias para concluir o primeiro acesso (D177 mantida); o plano usa só as respostas do plano;
  as perguntas 3–6 não mudam o plano. Regra de ciência inalterada. `privacyNotice` continua pendente.

- **D181 · Instalação (PWA) e compatibilidade com a Skew Protection.**
  - Manifesto em `src/config/pwa.ts` (`id` e `scope` `/` fixos, standalone, `#800020` e `#FAF9F6`, abre em `/inicio`).
  - Ícones 192, 512 e Apple 180: a logo oficial apenas redimensionada.
  - iPhone com `statusBarStyle: "default"`: layout inalterado.
  - Na Vercel o `next.config` não define `deploymentId`: a Skew Protection injeta `NEXT_DEPLOYMENT_ID`, e um valor
    diferente aborta o build. A versão do app segue esse id.
  - Login por link no iPhone instalado: validar no aparelho. Um login por código é uma decisão separada, não tomada.

- **D182 · Gestão → Alunas lista todas as contas autorizadas.**
  - Causa: `scale_admin_list` só trazia contas com `scale_triage` ou `scale_records`; acesso manual, equipe e contas de
    teste sem triagem não apareciam, e o detalhe/“Reiniciar triagem” ficava inalcançável.
  - Base autorizada (`private.gestao_account_ids`): direito em `purchase_entitlements` (qualquer origem e situação),
    papel de equipe (admin, expert, support, moderator, partner), conta de teste, grupo controlado ou jornada SCALE.
    Nunca todo o Auth; uma linha por conta. Papel `student` sozinho não entra.
  - `scale_admin_accounts(busca, filtro, limite, deslocamento)`: filtros todas/compradoras/manual/equipe/teste/inativas;
    “compradoras” só origem Kiwify (manual nunca conta como venda). Busca antes da paginação. `scale_admin_list` mantém
    a assinatura e delega. Mesmos papéis e auditoria; detalhe ganha o resumo de acesso. Reinício inalterado.
  - Migration `20261211120000_gestao_contas_autorizadas.sql` (proposta local). Sem ela a tela avisa, nunca mostra lista parcial.

- **D183 · Aulas oficiais hospedadas no Cloudflare R2 (bucket privado `mvf-aulas`).**
  - Fonte dos vídeos: o bucket (inventário somente leitura em `docs/CATALOGO_AULAS_R2.md`). Nada local, sem upload, sem
    recompressão, sem renomear objetos. Pasta = módulo (nome idêntico); título = nome do arquivo (sem “ - Formação MVF”);
    ordem pela numeração das transcrições do curso (arquivos não têm número) — A CONFIRMAR pela equipe.
  - 71 aulas no catálogo oficial (`l-…`, IDs estáveis). Fora até decisão: pasta “Sistema MVF” (7) e 1 arquivo sem nome.
  - Chave do objeto só no manifesto `src/content/aulas-midia.json`, importado só por `src/lib/aulas-r2/server.ts`
    (server-only). O navegador manda o ID da aula; o servidor reconfere sessão, acesso ativo (`my_access`: compra,
    liberação manual ou equipe), o portão e o catálogo oficial, e assina um GET temporário (15 min–2 h) com a
    credencial de LEITURA. O vídeo vai do R2 direto ao aparelho (HTTP Range); nada passa pela Vercel nem pelo SW.
  - Portão `MVF_AULAS_MODE` desligado (padrão) | equipe | liberado; a prévia `MVF_PREVIEW_MODULES` também vê. Demo local
    só toca vídeo real com `MVF_AULAS_DEMO_REAIS=true` (development). Demo continua com as aulas de exemplo.
  - Área real: só módulos com aula oficial; nível/resumo/prática não informados são omitidos (nada inventado).
  - Progresso (posição, % assistido, concluídas, favoritas, recentes) no Supabase por funções `lesson_*` (RLS sem
    política; identidade da sessão). Gravado a cada ~30 s tocando, ao pausar, terminar e sair. Não conclui tarefa do plano.
    Migration `20261212120000_aulas_progresso.sql` é PROPOSTA local; sem ela a tela avisa que não está salvando.
  - SCALE: só 5 referências com título idêntico ligadas (`LESSON_REFS`); 4 propostas aguardam a equipe; 2 sem aula.
  - Fornecedor novo (Cloudflare) e dado novo (progresso das aulas) declarados em `legal.ts`; aviso de dados segue pendente.

## Em aberto (não decidir sem o operador/expert)

- MVF SCALE: decisões A1–A11 de `docs/MVF_SCALE_IMPLEMENTACAO.md` ainda abertas e a aprovação do aviso de dados
  (`privacyNotice`), única aprovação pendente do lançamento (D175).
- Pendências jurídicas, separadas (D177): ver `docs/PRIVACIDADE_MATRIZ.md` §3. Para aprovar o aviso: texto v5 (D180),
  necessidade e base legal das perguntas 3–6, aceite como ciência.

- Assistente MVF: autorizar a migration do suporte (portões A–E em `docs/SUPORTE_IA.md`), política de
  retenção das conversas, canal humano oficial e aprovação dos guias/base do curso.

- Restauração da demo ao recarregar (D59): manter como opcional, ligar por padrão (exige ajustar a
  proibição 4 do `CLAUDE.md`) ou remover.

- Nome comercial, logo, fontes e tokens oficiais.
- Regras de pontos, níveis, recompensas e salas Elite+ / Icon (Icon inclui Elite+?).
- Regras de convivência, moderação, agenda real de lives, política de gravações e canais oficiais de suporte.
- Criar os papéis “Editor de conteúdo” e “Revisor” no banco (ou mapear para `expert`)?
- Metodologia oficial da jornada (fases, microetapas, procedimentos do TikTok, prints e aulas de apoio).
- Catálogo real de aulas/atividades e revisão das regras do motor pela expert (o atual é demo).
- Migração/hospedagem das aulas hoje na Kiwify (direitos, arquivos-fonte, player).
- Comissões NUMI e integração com TikTok Shop.
- Fornecedor de dados de vídeos virais e custo.
- Permissões finas por cargo (owner, admin, expert, suporte, moderação, parceiros).
- Suporte, moderação, notificações, LGPD (consentimento, exportação/exclusão, retenção).
- Data da primeira venda do MVF (início da importação) e lista final de produtos que dão acesso.
- Política para `refund_requested`/`pending_refund` (hoje: mantém o acesso até `refunded`).
- Provedor de SMTP, domínio de envio e domínio do app.

## 12/12/2026 — Redesign da Dani, etapa 01/06 (fundação escura e navegação)

- **D184 · Identidade escura única da Dani e menu de cinco abas.** Substitui D127 (paleta borgonha/off-white) e
  D128 (menu inferior congelado). Fonte de verdade: `MVF_REDESIGN_DANI/` (originais intactos, conferidos pelo
  `SHA256SUMS.txt`; fora do deploy pelo `.vercelignore`). Em divergência entre texto e protótipo vale o protótipo.
  - Só modo escuro: tokens da §1.1 com os valores exatos em `globals.css`, `color-scheme: dark`, sem alternador e sem
    consulta ao tema do sistema. Os nomes semânticos antigos (`bg-canvas`, `bg-card`, `text-fg`…) apontam para os tokens
    da Dani, para toda tela receber a identidade sem mudar de layout. Texto de destaque e link = `--accent-text`
    (`text-accent`); `--brand` fica para botão, progresso, borda e destaque; `.btn.light` = `bg-paper text-on-paper`.
  - Componentes: `src/app/dani.css` é GERADO de `design-escuro.css` (`npm run dani-css`), escopado em `.dani`, sem a
    moldura do protótipo (telefone, barra de status simulada, “Tela/Testar caso”, Claro/Escuro, notas, “Todos os cards”).
    Únicas mudanças: `.ring` → `.pring` e keyframes `dani-*` (colidiam com o Tailwind). Ícones: cópia literal do
    `ICONS` do protótipo (`src/lib/design/dani-icons.ts`). Teste compara tudo com os originais e recusa cor fora do CSS da Dani.
  - Tipografia: Plus Jakarta Sans 400–800 via `next/font` (servida pelo app, sem chamada ao Google no navegador); corpo
    15 px / 1,45; foco 3 px em `--accent-text`.
  - Navegação: cinco abas — Início, Plano, Aulas, Estúdio IA, Perfil — no menu inferior (`.tabs/.tab`, largura toda) e
    na lateral do desktop. Produtos e Tribo saíram das abas e ficam no Perfil (`PROFILE_AREA_LINKS`, mesmos rótulos e
    rotas); `/marketplace`, `/minhas-vendas`, `/comunidade` e `/lives` pertencem ao Perfil.
  - PWA: `theme_color`/`background_color` = `--bg`; barra do iPhone “black”; `id`/`scope` e atualização intactos.
  - Telas não desenhadas pela Dani (login, aulas, estúdio, suporte, gestão…) só trocaram cores/fonte; estrutura igual.

## 13/12/2026 — Redesign da Dani, etapa 02/06 (quiz, montando o plano, boas-vindas)

- **D185 · Jornada da Dani em rota própria, mesmo portão do SCALE, sem mudar a entrada das alunas.** Quiz (§3),
  “Montando seu plano” (§4), três vídeos obrigatórios e apresentação (§5) em `/jornada` (tela cheia, coluna de 400 px
  como o celular do protótipo). Fonte de verdade: protótipo; textos, opções, condições e tempos são cópia literal e há
  teste comparando com o código dele (todas as combinações de Q7/Q8/Q9/Q13/Q10).
  - Quiz novo ≠ triagem SCALE: módulo próprio `src/lib/jornada-dani/` (versão `dani-quiz-1`), tabelas próprias
    (`dani_journeys`, `dani_team_answers`). Nada da triagem antiga é lido, convertido ou apagado.
  - Portão = `getScaleContext` (memória só no dev local; persistido só com grupo autorizado) + migration
    `20261213120000_jornada_dani.sql` (PROPOSTA local, não aplicada). Sem ela, 404. `/primeiro-acesso`, `/onboarding` e
    a porta de entrada (D170) continuam iguais até o mapa (etapa 03) existir; trocar a entrada = nova decisão.
  - Persistência (A.1, parte desta etapa): respostas com data de cada atualização, cursor do quiz, entrada validada do
    plano, vídeos (entregue/assistido, hora do servidor) e rascunho da apresentação. Q3–Q6 e Q22 em tabela separada e
    nunca na entrada do plano. Mesmo modelo da D162 (RLS sem política, funções definer só `service_role`, revisão otimista).
  - Geração: o servidor valida TODAS as respostas e monta a entrada do motor (`DaniPlanInput`: caminho + respostas
    visíveis que mudam o plano). A tela só chega a 100% com essa confirmação; sem ela para em 95%; erro = “Tentar de novo”.
    Depois de gerado, o quiz trava (editar = “Mudei de fase”, etapa 05).
  - Vídeos: V2 = `l-tribo-das-senhoras`, V3 = `l-decisao-para-se-tornar-uma-senhora` (título idêntico à §12.1, URL
    assinada do R2 pelo mesmo caminho das aulas, com o portão `MVF_AULAS_MODE`). V1 sem vídeo no bucket: pendência
    visível, nunca outra aula, nunca “assistido”. “Assistido” só pelo `ended` real; na conta real o servidor exige a
    entrega registrada, a ordem V1→V2→V3 e ao menos metade da duração do manifesto. Sem “Pular”; saltos à frente são desfeitos.
    Para os cards V1–V3, assistir aqui É a conclusão (spec §5), diferente da regra geral das aulas.
  - Apresentação: texto, exemplo e validação literais; sem canal definido (§5/§13) o botão não publica e a tela diz que
    nada foi publicado (`PRESENTATION_CHANNEL = null`). Só o rascunho é gravado.
  - Dev (memória): nada é gravado; “Só nesta sessão (desenvolvimento)” no lugar de “Salvo na sua conta”. Prévia
    `?passo=video-1|video-2|video-3|apresentacao` (abre a tela sem marcar nada) e `?simular=demora|erro` (95%/erro).

## 13/12/2026 — Redesign da Dani, etapa 03/06 (motor, quatro caminhos e mapa personalizado)

- **D186 · Motor do plano da Dani = cópia de `blocks()` do protótipo; divergências com a tabela 9.2 vão para a Dani.**
  Motor puro `src/lib/jornada-dani/motor.ts` (sem IA, sem relógio, sem rede): mesmas respostas + mesmo “Cheguei a
  1.000” = mesmo plano. Reproduz o protótipo linha a linha (lista `PLANO[caminho]` + acréscimos a/b/c + condições de
  cada card; fase = a da lista; ordem = fase e posição). Teste executa o `blocks()`/`nextStep()` ORIGINAIS numa sandbox
  e compara as 5.184 combinações de respostas que mudam o plano, com e sem “Cheguei a 1.000” (10.368 planos); compara também cada um dos
  10 perfis × Q11 DIRETO com a tabela 9.2 (lida da spec) e com `plano-por-perfil.html` (que concordam entre si).
  - Precedência usada (regra das próprias instruções da entrega): “em divergência entre descrição e protótipo, vale o
    protótipo e avise a Dani”; o Prompt 03 repete: “se houver discrepância, siga o HTML e registre para a Dani”.
    Divergências encontradas (todas registradas em `DIVERGENCIAS_DANI` e testadas): B13 no perfil 8 (tabela não tem; a
    própria matriz põe em “Para você decidir”); ordem na fase TikTok Shop (B39 e B31/B35) e na fase Produto (B13 antes
    de B11/B32/B33); “Cheguei a 1.000” marca só o B07 como feito (a §6 diz B02–B06/B37 também); B29 “Importante para
    você” pela Q10 (a §6 diz trava/Q20). Nenhuma foi “corrigida” por conta própria.
  - IDs originais dos 39 cards (V1–V3, PRES, B01…B42 com lacunas); nunca renumerar. Metadados do mapa (fase, título,
    tempo, meta) literais do protótipo/§11; o conteúdo dos cards é da etapa 04.
  - Geração (etapa 02) agora roda o motor no SERVIDOR: sem plano válido não há “plano pronto”; grava a versão do motor
    (`dani-motor-1`) e a lista calculada só como registro. O mapa sempre recalcula a partir da entrada validada.
  - Progresso por ID estável (`DaniProgress`: feitos, “Fazer depois”, “Cheguei a 1.000”, histórico), separado de
    qualquer registro antigo. Nenhum comando apaga feito; o banco também recusa (`progress_locked`). Comandos de
    progresso exigem plano gerado E boas-vindas concluídas (3 vídeos assistidos + apresentação publicada): o mapa não é
    atalho para pular vídeo/apresentação. V1–V3/PRES só pelo término real/publicação, nunca por “concluir”.
  - Mapa em `/jornada/plano` (com as abas, como no protótipo; o quiz/vídeos seguem em tela cheia). Conta real só entra
    com as boas-vindas concluídas; `/jornada` redireciona para o mapa depois disso. Cheguei a 1.000 funciona (servidor).
    Abrir card e “Mudei de fase” mostram só o topo da tela + “Em breve” (molde dos cards = etapa 04; recálculo = 05).
  - Prévia local dos 10 perfis só na memória do dev (`/jornada/plano?perfil=1..10&q11=sim|nao`, opcionais `q2=nao`,
    `q15=sim`, `k1=1`, `feitos=`, `depois=`). Nunca marca V1–V3/PRES; não existe na conta real.
  - Migration `20261214120000_jornada_dani_progresso.sql` (coluna `progress`, `dani_save` com `p_progress`, versão 2):
    PROPOSTA local, não aplicada. A entrada das alunas reais continua igual (sem migração automática de ninguém).
  - Borda da caixa “Revisão de métricas da semana”: o protótipo usa uma cor que não existe no `design-escuro.css`
    (fallback de `--accent`, token inexistente). Pela D184 nenhuma cor nova entra: usa `--brand`. Pendência para a Dani.
- **D187 · Os 39 cards da Dani são GERADOS do protótipo (não digitados) e desenhados pelo mesmo molde do `renderCard`.**
  Catálogo `src/content/dani-cards.json` gerado por `npm run dani-cards` (`scripts/dani-cards.ts` →
  `src/lib/jornada-dani/cards-build.ts`): executa o `blocks()` ORIGINAL do `prototipo-plano-mvf.html` em sandbox para
  as 5.184 combinações de respostas que mudam o plano × “Cheguei a 1.000” × tela de revisão, variando as respostas
  livres, e guarda o estado inicial de cada card (títulos, textos com o HTML do protótipo, passos, prints com círculo,
  checklist, aulas). Nada foi redigido, resumido ou corrigido. Eixos de variação descobertos e provados (mesma chave ⇒
  mesmo conteúdo em todas as execuções): Q11 (B03, B04, B05), nome com sobrenome (B05), Shop liberado (B09, B18, B21),
  categorias (B13), “o que tem em casa” (B14), menos de 1.000 (B16), caminho (B19), horas (B41), dia (B23), meta (B26).
  Respostas livres entram por sentinelas trocadas e escapadas no servidor.
  - Molde: `src/lib/jornada-dani/card-render.ts` = `renderCard`/`tarefa`/`guia`/`resumoRegras` do protótipo; o teste
    compara o HTML com o `renderCard` ORIGINAL em mais de 5 mil telas (10 perfis × Q11 × “Cheguei a 1.000” × 6 estados:
    inicial, passos feitos, passo a passo aberto, regras abertas, checklist marcado, concluído) — idênticos.
  - Adaptações do app (só estas): ferramentas da etapa 05 (Anexo A) visíveis no estado inicial mas DESABILITADAS com
    “Em breve” (B03, B05, B06, B07 marco, B13/B15/B32/B33 calculadora, B18 aluna/mentorada, B26, B29, B35 “Já sei”,
    B37, B41 seletor); o controle “Só no protótipo, para testar” do B18 não vai ao app; PostIQ sem link aprovado
    (spec §13, `src/config/postiq.ts`) = botão desabilitado + aviso; aulas → aula oficial do R2 só por título idêntico
    (23 dos 44 títulos; os outros 21 “Em breve”, nunca outra aula); “Falar com o suporte” → `/suporte/chat`; “Abrir o Estúdio
    IA” → `/estudio-ia`; rodapé fixo acima do menu de abas (< 1024 px); colunas do B41 encolhem em 375 px.
  - O catálogo inteiro fica no servidor (`cards-data.ts`, server-only); a aluna recebe só a versão das respostas dela.
  - “Já fiz ✓”/“Fazer depois” = contratos da etapa 03 (conta real: só com confirmação do banco). Card aberto por
    botão-link que não é do plano dela não grava nada (o contrato recusa) e só volta à origem. V1–V3/PRES: player e
    apresentação reais; checklist desabilitado enquanto não houver término real/publicação. Passos e checklist marcados
    ficam só na tela até a etapa 05 (Anexo A.1).
  - Botão-link (A.12): abre o card de destino com as respostas DA ALUNA (o protótipo usa as respostas fixas da tela de
    revisão `allBlocks`, ferramenta de QA) e “Voltar {origem}” com os rótulos exatos do protótipo; B19 → B21 para quem
    não quer aparecer. Card do plano mostra a posição no plano; card fora do plano, a do catálogo (como o protótipo).
  - Prints: as 88 imagens (`IMG` 86 + `PRINTS` 2) copiadas byte a byte para `public/jornada-dani/` (conferido contra o
    base64 embutido no protótipo e contra `assets/`).
  - Prévia local dos 39 cards e de todas as versões alcançáveis pelos perfis só na memória do dev
    (`/jornada/plano`, índice “Os 39 cards”; `?card=ID`). Nunca marca vídeo nem publica apresentação.
- **D188 · Etapa 05 da Dani: ferramentas do Anexo A, persistência por aluna, metas e “Mudei de fase”, copiadas do
  JavaScript do protótipo.** Redutor puro `src/lib/jornada-dani/ferramentas.ts` (+ `fase.ts`) com as constantes
  literais do protótipo (`BIOS`, `ROTEIRO`, `MULT`, `ACOES`, `PERGUNTAS`, diagnóstico, calculadora); o teste executa os
  ouvintes ORIGINAIS de `click`/`input` do `prototipo-plano-mvf.html` em sandbox com sequências aleatórias e compara
  estado, conclusões automáticas, “Cheguei a 1.000”, toast e o HTML (mais de 3 mil telas, 20 combinações perfil × Q11).
  - Estado por aluna em `dani_journeys.tools` (chaves do `state.chk` do protótipo, só as da lista); `progress.auto`
    separado do `done` imutável (B03 conclui/volta B04–B06 sem apagar “Já fiz”). Navegador manda intenção; servidor
    valida (sessão, acesso, portão, boas-vindas, card e limites da aluna, revisão otimista; texto compare-and-set).
  - “Mudei de fase”: recálculo pelo motor da etapa 03 só no servidor, com as respostas visíveis; `generation.fases` + 1
    é a única forma de mudar `plan_input` (trava no banco); histórico com Entraram/Saíram; nada de progresso é apagado.
    “Mudar minha meta” zera só as 4 semanas. Item 0 do B07 liga/desliga o “Cheguei a 1.000” (como o protótipo).
  - Onde descrição e protótipo divergem vale o protótipo, exceto quando ele apagaria um feito ou se contradiz; as nove
    divergências ficam em `DIVERGENCIAS_FERRAMENTAS` para a Dani (nada decidido em nome dela).
  - Migration `20261215120000_jornada_dani_ferramentas.sql` (coluna `tools`, versão 3, `dani_save` com `p_tools`):
    PROPOSTA local, não aplicada. Entrada das alunas reais inalterada; nenhuma migração automática.
- **D189 · Etapa 06 da Dani: validação integral e preparação da publicação (sem publicar).**
  - Validação: suíte completa, 46 rotas × 375/390/768/1440 com o sistema em modo claro (app sempre escuro), jornada no
    navegador (7 caminhos do quiz, geração, boas-vindas, 39 cards, ferramentas), motor original em sandbox, banco local.
  - Trava de privacidade própria da jornada: no modo `lancamento`, `/jornada` só grava com `DANI_PRIVACY_NOTICE`
    aprovado (`src/lib/jornada-dani/liberacao.ts`); homologação segue o portão SCALE. Aprovar = decisão do operador.
  - Gestão lê a jornada nova por `dani_admin_detail` (sessão da equipe, admin/support/expert; Q3–Q6/Q22 só admin com
    pedido explícito; auditado `dani.detail`/`dani.detail.team`), no cartão “Jornada da Dani (nova)”, separado do SCALE.
    Migration `20261216120000_jornada_dani_gestao.sql` é PROPOSTA local. Não existe reinício da jornada nova (o reset
    SCALE D178 não toca `dani_*`): pendência com autorização própria.
  - Guias da Nina para a jornada nova: rascunho separado (`src/content/nina/aplicativo-dani.rascunho.json`), só frases
    literais da especificação, não carregados; a Nina continua sem fase “jornada da Dani” (decisão de arquitetura pendente).
  - Correções: Gestão atrás de `<Suspense>`; chips do Estúdio → Roteiros sem estouro em 375 px.
  - Publicação, migrations, variáveis, rollback: `docs/REDESIGN_DANI_PUBLICACAO.md`; pendências:
    `docs/REDESIGN_DANI_PENDENCIAS_FINAIS.md`; privacidade: `docs/PRIVACIDADE_JORNADA_DANI.md`. Nada remoto foi executado.

- **D190 · Finalização para produção (autorizada pelo operador em 12/12/2026).** Substitui a navegação da D184 e
  ajusta D178/D185/D189 nos pontos abaixo. Aprovações jurídicas NÃO foram registradas (continuam pendentes).
  - **Sete abas** (autorização expressa): Início, Plano, Aulas, Estúdio IA, Produtos, Vídeos Virais, Perfil, nesta
    ordem, no menu inferior e na lateral. Rotas de sempre (`/marketplace`, `/videos-virais`); Tribo continua no Perfil.
    Estilo escuro da Dani; Produtos/Vídeos Virais usam os ícones que já tinham (o protótipo não tem ícone para eles);
    no celular “Virais” (nome acessível “Vídeos Virais”) e “Estúdio” abaixo de 400 px. Validado em 320–1440 px.
  - **Nomes na Gestão**: nome = o que a aluna informou (Q1 da jornada → triagem SCALE → perfil → questionário antigo →
    metadados da conta); nunca do e-mail; a compra não guarda nome. Sem nome: e-mail + “nome ainda não informado”.
    Busca usa o mesmo nome, antes da paginação. Migration `20261217120000_gestao_nomes_e_reinicio_dani.sql`.
  - **Reiniciar jornada da Dani** (≠ “Reiniciar triagem SCALE”, que continua só para contas de teste): só admin,
    conta real ou de teste, uma por vez, motivo + confirmação, revisão da prévia; arquiva tudo em
    `dani_journey_archive` antes de limpar; auditado (`dani.reset`). `reset_count` = época: aba/aparelho anterior ao
    reinício é recusado (todas as Actions da jornada mandam a época).
  - **Ciência do aviso de dados antes da 1ª pergunta**: texto = proposta de `docs/PRIVACIDADE_JORNADA_DANI.md` §3
    (versão `dani-aviso-1`, rotulada “Texto em revisão” enquanto pendente); grava versão + hora do servidor
    (`dani_ack_privacy`, só servidor); sem ela nenhuma Action grava. `DANI_PRIVACY_NOTICE` segue
    `aguardando_aprovacao`: no `lancamento` a jornada continua fechada (D189).
  - **Transição**: portão da jornada = portão SCALE sem a regra A7 “manter” (alunas antigas também entram; nada antigo é
    lido, convertido ou apagado). A jornada vira PORTA DE ENTRADA de todas (`decideEntry`, fato `dani`) só quando pode ser
    concluída (`daniEntryBlockers`: V1 com vídeo E canal da apresentação definidos). Hoje os dois faltam: a entrada
    atual continua (funcional). Sem laços (teste com todos os estados).
  - **Aulas**: 2 vínculos de card com diferença só de grafia/pontuação (`CARD_LESSON_SPELLING`: B29 “…por quê”, B16
    “…gratuita”); diferenças de palavra continuam pendentes. V1 continua ausente no R2 (inventário 12/12: 79 vídeos).

- **D191 · Estúdio IA sem rolagem lateral, roteiros escritos por IA, prints conferidos e aulas ligadas pelo conteúdo
  (12/12/2026, autorização expressa do operador).**
  - **Responsividade (causa real):** o `Chip` compartilhado (`src/components/ui/chips.tsx`) tinha `whitespace-nowrap` +
    `shrink-0`. No Animador (`/estudio-ia/animar`, destino de “Enviar ao Animador” e dos virais de formato avatar), os
    chips de produto com nome longo (até 394 px) alargavam a página para 427 px num celular de 320 px: o navegador
    encolhia a tela inteira (barra inferior desproporcional) e liberava rolagem lateral. Correção na origem: o chip
    tem `max-w-full` e quebra o texto (`overflow-wrap:anywhere`); rótulo curto continua numa linha. Sem
    `overflow-x: hidden`. Validado em 320/360/375/390/414/430/768/1440 px (176 checagens + geração por IA).
  - **Roteiros por IA:** os 13 presets do Roteiro (`ANGLES` de `recording-scripts.ts`) continuam iguais (nome, ordem,
    regras de aplicação, estrutura). Cada preset vira a estrutura obrigatória da IA (`src/lib/studio-ai/prompt.ts`:
    molde, orientações de gravação, aviso e o roteiro do modelo local como referência de estrutura, nunca para copiar).
    “Gerar 10 roteiros com IA” = um por preset aplicável (mesma lista do modelo local); “Gerar outra versão” = mesmo
    preset e produto, evitando o texto anterior. A DeepSeek é a MESMA conta/chave/modelo da Nina (`DEEPSEEK_*`), mas
    com instruções próprias (nada de prompt, persona, base ou histórico da Nina). Só no servidor (Server Action com
    `getViewer` + mesma regra de acesso da página; viral recarregado pelo ID). Saída validada: nada de alegação, preço,
    desconto ou link que a aluna não informou; preset/campos/limites conferidos; variação parecida demais é recusada;
    uma nova tentativa só para o que foi recusado. Erro = mensagem + “Tentar de novo”, resultado anterior intacto.
    Limites: 1 geração por vez por aluna, 4/min e 40/dia por aluna (memória da instância), 8 simultâneas, timeout 60 s,
    `max_tokens`. Desligar: `MVF_ESTUDIO_AI=desligado`. Sem a chave, o modelo local rotulado continua.
    Personagem e Animador continuam com o modelo local (sem IA). O acesso ao Estúdio NÃO mudou (demo + prévia
    `MVF_PREVIEW_MODULES`); abrir para todas as alunas é outra decisão.
  - **Prints (conferência visual das 88 imagens):** todas as associações do protótipo conferem (imagem, círculo e
    ordem). Reaproveitados 3 prints da Dani, copiados literalmente, em passos que pediam exatamente aquilo e estavam
    sem imagem (`CARD_PRINT_ADDITIONS`): B19 e B40 passo 1 (a lupa, quadro do B07) e B39 passo 6 (vendas no painel,
    print do B31). Dúvidas visuais registradas em `docs/REDESIGN_DANI_PENDENCIAS_FINAIS.md` (§D191), sem mexer nos
    originais (100/100 SHA256).
  - **Aulas:** além do título idêntico (D187) e da grafia (D190), 9 referências da Dani ligadas pelo CONTEÚDO
    (`CARD_LESSON_SEMANTIC`, evidência por transcrição/inventário) e aulas complementares do catálogo oficial por card
    (`CARD_LESSON_COMPLEMENTS`, rotuladas “Aula complementar”, depois das da Dani). Texto dos cards intacto. Continuam sem
    aula: V1 “Como o curso funciona”, “Seu desconto exclusivo”, “Materiais para parceiras NUMI” e as 7 aulas PostIQ
    (vídeos no R2 em `Sistema MVF/`, sem módulo no catálogo: decisão do operador).

- **D192 · Gestão demonstrativa vira Gestão REAL de produção (12/12/2026, autorização expressa do operador).**
  - **Um painel só** em `/gestao` (`MVF_GESTAO_MODE=real`), com o layout do painel demonstrativo e 12 áreas
    (`GESTAO_NAV`): Visão geral, Alunas, Cursos e aulas, Produtos NUMI, Vídeos Virais, Roteiros e presets, Jornada da
    Dani, Revisar e publicar, Lives, Comunidade, Atendimentos da Nina, Auditoria. Menu filtrado pelo papel real do banco;
    sem perfil simulado. Nova permissão `audit:read` (só admin). O painel demonstrativo segue só no desenvolvimento.
  - **Camada de conteúdo** (`20261218120000_gestao_conteudo.sql`): `content_items` + `content_versions`, RLS sem
    política, 13 funções definer (`auth.uid()`, auditadas). Estados rascunho/pendente/publicado/despublicado/erro;
    revisão otimista; restaurar = rascunho; descartar nunca apaga publicado; base do repositório importada por admin,
    idempotente, sem sobrescrever edição. Publicar/despublicar = só admin; expert edita.
  - **Sobreposição** base do repositório + publicados do banco, lida com a sessão da aluna (nunca service role); sem a
    migration o app se comporta exatamente como antes (só a base). Ligada em Aulas (inclusive mídia do R2 por chave
    existente), Produtos, Vídeos Virais, Roteiros com IA e Lives.
  - **Presets (substitui a regra “os 13 ANGLES, nunca criar” da D191):** os 13 originais mantêm ID/nome/estrutura;
    a equipe pode acrescentar instruções/exemplo, despublicar ou publicar presets NOVOS (ID novo). Só publicados chegam à
    IA, como dado delimitado; até 4 novos entre os 10.
  - **Jornada da Dani** substitui “Metodologia SCALE” no menu (histórico SCALE continua em `/gestao/metodologia`):
    inspetor somente leitura do código que monta os planos + propostas versionadas. Publicar proposta é sempre
    recusado: quiz, fórmulas, cards e planos só mudam por nova versão do motor, publicada explicitamente.
  - **Comunidade:** não há backend real de posts/denúncias; a área diz isso e não inventa conteúdo. Canal de apresentação
    continua indefinido. **Visão geral:** números do banco (`gestao_overview`): alunas autorizadas separadas em Kiwify ×
    acesso manual (manual nunca é venda), equipe e contas de teste fora; SCALE, Dani, Nina e conteúdo.
  - **Sem upload pelo painel:** vídeos de aula já estão no R2 (só chave + conferência de leitura); MP4 de viral pelo CLI.
  - Produção: migration 20261218120000 depende de 1, 6–8 e 10–13 (todas já presentes no projeto publicado, conferido
    pela lista de funções da API) e precisa ser aplicada manualmente no SQL Editor (sem acesso SQL nesta máquina).
    Procedimento em `docs/GESTAO_REAL.md` §4.

- **D193 · Estúdio IA liberado para todas as alunas com acesso ativo + controle persistente de consumo + Gestão
  concluída (13/12/2026, autorização expressa do operador).**
  - **Liberação:** `MVF_ESTUDIO` (`todas` = padrão | `previa` | `desligado`), decidida no servidor por
    `decideStudio` (`src/lib/studio-ai/gate.ts`) + `studioAccess()` (sessão real + `my_access`). Não depende mais de
    `MVF_DEMO_MODE` nem de `MVF_PREVIEW_MODULES`; sem lista de e-mails. Aluna real vê só produtos OFICIAIS APROVADOS
    (escopo `publicado`), nunca fixture. Estado da sessão do Estúdio em memória (`StudioSessionProvider`), sem
    localStorage. Marketplace → Estúdio e Virais → Modelar funcionam para alunas reais. Personagem e Animador continuam
    texto local rotulado “modelo local (sem IA)” (o app nunca gera imagem/voz/vídeo).
  - **Consumo persistente** (`20261219120000_estudio_ia_consumo.sql`, PROPOSTA local): `studio_ai_usage` (RLS sem
    política, sem texto/briefing/e-mail) + `studio_ai_begin/finish` (só `service_role`, trava consultiva global,
    atômico entre instâncias): 1 por vez, 4/min e 40/dia por aluna (dia de São Paulo), duplicado por `request_id`,
    8 simultâneas e 3000/dia globais, pausa automática após 5 recusas de chave/saldo/limite do provedor em 10 min,
    reserva esquecida expira em 180 s, retenção de 90 dias. Limites por `MVF_ESTUDIO_AI_*`, presos a faixas seguras no
    SQL. Para alunas reais a IA só liga quando a migration existe (`usageStoreReady`); antes disso o Estúdio funciona com
    o modelo local rotulado. Erro do banco = recusa (falha fechada), nunca limite em memória para aluna real.
  - **13 presets** conferidos um a um com geração real (DeepSeek): 13/13 válidos, produto citado, sem preço/link.
  - **Sistema MVF:** os 7 vídeos de `Sistema MVF/` no R2 são as 7 aulas PostIQ do B22. Evidência: títulos idênticos
    (sem o sufixo “ - Formação MVF”) e a ordem do card; durações conferidas pela leitura assinada. Novo módulo
    `m-sistema-mvf` (capa: banner oficial, por não haver capa própria), IDs `l-postiq-…`, títulos exatamente como no card.
    Nenhum objeto do bucket foi alterado. PostIQ continua SEM link (A6).
  - **Gestão:** novo tipo `card` (`20261219130000_gestao_conteudo_cards.sql`, PROPOSTA local): aulas complementares e
    prints oficiais reaproveitados por card, validados (aula existe no catálogo efetivo, print ∈ arquivos da Dani, passo
    com título exato), versionados e publicados só por admin. Texto, passos, quiz e motor da Dani continuam intocáveis.
    Os links de aula dos cards passam a usar o catálogo EFETIVO. Visão geral mostra o consumo agregado do Estúdio.
    Corrigido o campo de lista do editor (quebra de linha).
  - **Privacidade:** `legal.ts` descreve o texto do Estúdio enviado à DeepSeek (não armazenado) e o registro de consumo
    (90 dias). Isso é inventário, NÃO aprovação: `privacyNotice`, `LEGAL_STATUS` e `DANI_PRIVACY_NOTICE` seguem pendentes.
  - **Validação em produção (13/12/2026, migrations 20261219120000/130000 aplicadas pelo operador):** conta de teste
    dedicada (acesso manual, sem papel) e conta admin de teste (papel concedido e revogado pelo CLI, auditado). Falha
    encontrada e corrigida: com `MVF_PREVIEW_MODULES=all` em produção, a aluna comum via produtos de EXEMPLO no Roteiro.
    Agora toda conta real usa o escopo `publicado` no Estúdio (com ou sem prévia), o Estúdio ignora produto fora do
    próprio catálogo e o Marketplace só oferece o envio para produto que o Estúdio aceita (“Só produtos oficiais”).
    `/privacidade` passou a citar o Estúdio IA na frase de tratamento fora do Brasil (descrição, não aprovação).

- **D194 · Produção sem dependência demonstrativa (13/12/2026, autorização expressa do operador).**
  - `MVF_PREVIEW_MODULES` deixou de existir no código (`canPreviewModules` removida). Em produção ela estava `all`, o que
    entregava telas de exemplo (Comunidade, Lives, XP/ranking, Central do Suporte) a todas as alunas reais.
  - Conta real nunca recebe `DemoProvider`; `DemoModule` mostra exemplo só no modo demo LOCAL; Perfil não mostra XP/nível
    a conta real (regras de pontos não definidas). Telas sem dado real: “Em breve” honesto.
  - Aulas: nova `MVF_AULAS` (vazio = liberado | equipe | desligado). A antiga `MVF_AULAS_MODE` (padrão desligado) não tem
    efeito: a área real não pode voltar a “Em breve” porque a prévia saiu. Estúdio: `MVF_ESTUDIO=previa` vira `equipe`
    (papéis de equipe). Produtos: conta real sempre escopo `publicado`. Menu: Aulas, Estúdio IA e Suporte “disponíveis”
    (o servidor continua decidindo cada tela). Preflight: variáveis antigas viram aviso “sem efeito”.

- **D195 · Prints da Dani dentro de cada atividade (13/12/2026, correção obrigatória pedida pelo operador).**
  - **Causa real:** (1) em produção a jornada da Dani continua fechada (portão SCALE/Dani desligado: `/jornada` = 404);
    as alunas reais usam o plano anterior (`/onboarding` → Meu Plano), cujo `jornada-prints.json` não tem prints. (2) Na
    jornada da Dani, os 77 quadros dos passos e os 8 dos guias do B03 só apareciam depois de tocar “Quero o passo a
    passo” (fechado por padrão, como no protótipo). (3) Aberto, o guia era um carrossel lateral: só o 1º quadro aparecia
    e o 2º/3º ficavam escondidos à direita. (4) As associações da Gestão (D193) NÃO removem prints (só acrescentam em
    passo sem imagem), mas o inspetor da Gestão não listava os prints de cada passo.
  - **Correção:** `src/lib/jornada-dani/prints-visiveis.ts` (puro): passo com quadro nasce ABERTO (`effectiveHow`), o
    mesmo para os guias do B03 (`effectiveQhow`); a aluna ainda pode fechar; passo marcado como feito recolhe (como no
    protótipo). CSS em `globals.css` empilha os quadros (sem carrossel; aviso “Arraste para o lado” oculto). O molde
    `card-render.ts`, o HTML do protótipo, os textos, legendas, anéis e as 88 imagens (bytes) não mudaram. Inspetor da
    Gestão passa a listar, por passo, os prints efetivos (originais + D191 + associação publicada).
  - Sem migration, sem mudança de banco. Validação e tabela completa: `docs/VALIDACAO_PRINTS_JORNADA_DANI.md`.
  - A jornada continua fechada em produção até a decisão do operador (V1, canal de apresentação, aviso de privacidade):
    as alunas reais NÃO veem estes prints enquanto isso.

- **D196 · “Reiniciar quiz” de qualquer conta e modo de teste da jornada por conta (13/12/2026, pedido do operador).**
  - **Causa do botão ausente:** as funções da D190 estavam no banco de produção, mas `dani_admin_reset` só reiniciava conta
    que JÁ tinha jornada da Dani; como a jornada está fechada em produção, `dani_journeys` tinha 0 linhas e o cartão mostrava
    “não há o que reiniciar”, sem botão, para todas as contas.
  - **Reiniciar quiz** (Gestão → Alunas → conta, logo abaixo de “Acesso”): qualquer conta (real, Kiwify, manual, antiga, nova,
    equipe, admin, teste). Quem restringe é o PAPEL de quem executa (admin, no servidor e no banco). Mostra nome e e-mail, o que
    reinicia e o que fica, pede motivo e confirmação. Migration `20261220120000_reinicio_quiz_e_teste_jornada.sql`: conta sem
    jornada → cria a jornada vazia com `reset_count = 1` (revisão da prévia = 0); com jornada → arquiva e limpa (como D190).
    Sempre guarda no arquivo uma CÓPIA do questionário antigo e do plano anterior ativo. As tabelas antigas NÃO são alteradas:
    enquanto a jornada nova não estiver liberada para a conta, ela segue no plano anterior; liberada, o quiz oficial vira a
    porta de entrada (regra D190). Aba antiga recusada pela época (`reset_count`). Nunca em massa; nenhuma conta foi reiniciada
    na implantação.
  - **Modo de teste por conta** (`dani_test_access`, só admin, motivo, auditado; lido pelo app com service role e o `userId`
    da sessão): a conta abre a jornada no app publicado, independente de `MVF_SCALE_MODE`, do modo demo e da antiga
    `MVF_PREVIEW_MODULES`, e vê “Pular vídeo — modo de teste” (V1–V3, na ordem, mesmo sem vídeo) e “Continuar — modo de teste”
    (apresentação). O servidor grava `testSkippedAt` à parte: nunca `watchedAt`, nunca `publishedAt`, nada publicado na
    comunidade. Os pulos só valem com o modo LIGADO; desligado, vídeos e apresentação voltam a ser obrigatórios (nada apagado).
    Faixa fixa “Modo de teste ativo… use só respostas fictícias”. Ligar exige confirmar que é conta dedicada de teste: o aviso
    de dados da jornada (`DANI_PRIVACY_NOTICE`) continua PENDENTE e não foi aprovado. V1 sem vídeo continua pendente (nenhum
    vídeo provisório foi colocado no lugar).
  - Ajuste da validação em produção (13/12/2026): a aba aberta antes do reinício já era recusada (nada gravado), mas com a
    mensagem do aviso de dados, porque o reinício também limpa a ciência. As Actions da jornada agora conferem a época
    (`staleEpoch`) ANTES do aviso e respondem “Sua jornada foi reiniciada pela equipe. Recarregue a página…” (há teste).
- **D197 · Ícone do app instalado = monograma MVF, não a logo da NUMI (17/12/2026, pedido do operador).**
  - Substitui a parte de D181 que fazia os ícones a partir de `logo-numi.jpg`. O app é da MVF: ao instalar e ao abrir, nada
    de logo da NUMI.
  - Desenho: o mesmo monograma das telas de entrada (`PublicShell`): quadrado inteiro no vinho `--brand` (`#b3173b`),
    opaco, sem borda ou transparência, e “MVF” em branco, Plus Jakarta Sans 800 (a fonte do app), centralizado e dentro da
    área segura (≈ 59% da largura). Gerado no Chrome com a fonte do build; 192, 512, Apple 180 e favicon 16/32/48.
  - Manifesto com `purpose: "maskable"` além de `any`: o Android recorta no formato do aparelho em vez de encolher o ícone
    sobre fundo branco (eram as “rebarbas brancas”). Nomes de arquivo novos (`mvf-*`) para não reaproveitar cache.
  - `BRAND.logoSrc` (logo da NUMI) continua só onde é conteúdo da NUMI (área de membros); `id`/`scope` não mudaram.
- **D198 · Pop-up de assinatura da PostIQ em Vídeos Virais e Produtos (17/12/2026, pedido do operador).**
  - “Modelar vídeo” (card e player) e “Ver mais vídeos” (fim da lista de Vídeos Virais) e “Ver mais produtos” (fim de
    Produtos selecionados) abrem o pop-up da PostIQ, a IA de vídeos com avatar da MVF, que é um aplicativo à parte com
    assinatura. “Modelar vídeo” deixa de levar ao Estúdio. A página do produto continua com “Criar conteúdo” → Estúdio.
  - Janela centralizada (`<dialog>` nativo, nunca tela cheia): no celular os planos ficam um abaixo do outro e o conteúdo
    rola por dentro; do tablet em diante, lado a lado. Fecha no `useLayoutEffect` de limpeza (telas em `<Activity>`).
  - Planos = os do site postiq.com.br conferidos em 17/12/2026: Essencial R$ 69,99, Avançado R$ 129,90 (recomendado),
    Escala R$ 249,90, só mensal; valor vira saldo consumido por segundo de vídeo. Sem anual/trimestral, sem desconto e
    sem garantia de 7 dias (o site não oferece); rodapé “cancele quando quiser, sem multa”. Benefícios “mais vídeos
    virais” e “mais produtos” confirmados pelo operador. Fonte única `src/config/postiq-oferta.ts` (há teste).
  - Os botões são só links (`/cadastro`, `/login`) em nova aba: nenhum dado da aluna vai para a PostIQ.
- **D199 · Banners do topo do Início e das Aulas, editados na Gestão (22/12/2026, pedido do operador).**
  - Carrossel de até 4 slides (retângulo de cantos arredondados, 3:1; 2:1 no celular só quando todos os slides ligados têm
    versão de celular). Cada slide: imagem própria, descrição obrigatória para ligar, clicável opcional (link `https://`
    em nova aba ou caminho interno), lugar (Início/Aulas), período opcional e ordem. Só admin (`content:publish`).
  - **Sem tabela nova:** não há acesso SQL nesta operação e a migration exigiria colar no SQL Editor. A configuração vive
    em `app-config/banners.json` (bucket privado) e as imagens no bucket público `app-banners`, ambos criados pelo
    Storage com service role. Exceção consciente à regra da Gestão real “nunca service role”: a escrita só acontece em
    Action que reconfere o papel admin do banco, e a auditoria vai para `admin_audit_log` com o id da conta.
  - Imagem enviada direto ao Storage por URL assinada; o servidor confere tipo pelos bytes, até 3 MB e proporção
    (1800×600 / 1200×600) antes de usar. Alunas veem em até 1 minuto (cache com `updateTag`). Detalhes: `docs/BANNERS.md`.
  - Nina: resposta para o que não está nos documentos aprovados passa a ser a frase pedida pela equipe (“Essa informação
    eu não tenho por aqui no momento. Mas não se preocupe! …”) e aponta “Falar com a equipe” (o botão aparece). O
    servidor troca qualquer frase sobre “minha base”/“base de conhecimento” que escapar (`humanizeUnknown`); “base” de
    maquiagem não é tocada. Sem canal oficial, não promete contato.
- **D200 · Ajuda real para as alunas, reembolso dentro dos termos e grupo de avisos (22/12/2026, pedido do operador).**
  - Central de ajuda, Perguntas frequentes, Regras da plataforma e Orientações de acesso deixam de ser “Em breve” e
    passam a ter conteúdo REAL para todas (sem `DemoModule`): perguntas = guias aprovados da Nina + dados confirmados em
    `legal.ts`; regras = 6 combinados de uso pedidos pelo operador; Central = Nina + WhatsApp oficial + atalhos. Os
    tickets simulados da demo não foram levados para a conta real (não existe central de tickets real).
  - Reembolso vai para DENTRO dos Termos de uso (seção `#reembolso`), sem item próprio nos menus; `/reembolso` redireciona
    (links antigos continuam funcionando). Termos também deixam de dizer que só o plano e a Nina estão disponíveis.
  - Guias da Nina atualizados: Central de ajuda e FAQ agora “todas”; Aulas e “continuar assistindo” corrigidos para
    “todas” (as aulas estão liberadas desde a D194; o teste ainda tratava o portão das aulas como demonstração).
  - Grupo de avisos por produto comprado (MVF ou SCALE) no Início e na Central: configuração em
    `src/config/grupos-avisos.ts`, aguardando os links e os IDs dos produtos do operador (até lá, não aparece).
    Detalhes: `docs/AJUDA_E_AVISOS.md`.
- **D201 · Comunidade real com avisos por turma, tag SCALE e conta manual pela Gestão (22/12/2026, pedido do operador).**
  - Turmas: **MVF** = produto Kiwify `73e13b60-f6cb-11f0-ad0a-a7eee4c88b39`; **MVF SCALE** (Acompanhamento) =
    `3b23cf60-e512-11f0-85d7-73a1fe40d39f` (links do painel da Kiwify enviados pelo operador). Turma = produto da compra
    ATIVA; quem tem os dois é SCALE. Fonte única `src/config/turmas.ts`; o banco tem a mesma tabela `turma_products` (há teste).
  - Os grupos de avisos NÃO são WhatsApp (substitui a parte de grupo da D200): ficam DENTRO da Comunidade, em abas.
    “Chat geral” para todas; “Avisos MVF” só turma MVF; “Avisos SCALE” só turma SCALE; a equipe vê as três. Só admin e
    especialista publicam aviso. No chat, quem é da turma SCALE leva a tag **SCALE** ao lado do nome; equipe, “Equipe MVF”.
  - Banco: migration `20261222120000_comunidade_e_turmas.sql` (tabelas com RLS e sem política; funções `community_*`
    definer com `auth.uid()`; ocultar nunca apaga e moderação vai para a auditoria; 8 mensagens/minuto; envio idempotente).
    Aplicada pelo operador no SQL Editor; sem ela a Comunidade continua “Em breve” (nunca um chat vazio como real).
  - Nome na comunidade = escolhido pela própria aluna na primeira mensagem (2 a 40, sem e-mail/link). Sem foto (pendente).
    Mensagem com senha/código/CPF/cartão é recusada. Atualização a cada 10 s com a tela aberta; nada no aparelho.
  - Conta manual pela Gestão → Alunas (só admin, `students:manage`): nome, e-mail, turma e “Enviar convite” (o mesmo link
    mágico do login, `shouldCreateUser: false`). Grava o MESMO pedido sintético do CLI `scripts/access.ts`, com o
    produto da turma; repetir o e-mail atualiza nome/turma e reativa acesso revogado. Exceção consciente à regra “Gestão
    nunca usa service role” (criar conta no Auth exige a chave de serviço): Action reconfere o papel admin do banco e
    audita com o id da conta. Contas manuais antigas (`product_id = manual`) ficam sem turma até a equipe salvá-las de novo.
  - Atenção: `KIWIFY_ALLOWED_PRODUCT_IDS` hoje só tem o produto MVF; para compras do SCALE darem acesso automático, o
    operador precisa incluir o ID do SCALE na Vercel. Detalhes: `docs/COMUNIDADE_E_TURMAS.md`.
- **D202 · Tribo na barra, Aulas no Perfil, sem chat geral e Lives exclusivas do SCALE (22/12/2026, pedido do operador).**
  - Menu: a aba Aulas dá lugar à **Tribo** (`/comunidade`, que também é dona de `/lives`); **Aulas** vai para o Perfil,
    onde a Tribo ficava (mesma rota `/aulas`). Substitui a parte de “Tribo no Perfil” da D190.
  - O **chat geral** sai da Tribo (substitui essa parte da D201). O canal continua no banco, sem leitura nem escrita pelo
    app (sem migration nova). A Tribo agora tem: Lives (todas) e os avisos da turma.
  - **Lives** ativadas para contas reais: cadastro direto em Gestão → Lives (sem rascunho/publicação, para dar para marcar
    “Ao vivo agora” na hora), com thumb 16:9, links e situação manual. Ao vivo = selo AO VIVO piscando no canto superior
    direito da thumb e aviso no Início. Todas veem; só a turma MVF SCALE e a equipe recebem o link. As demais veem o
    convite do SCALE com desconto de aluna (link e texto cadastrados por um admin; sem link → WhatsApp oficial).
  - Armazenamento como os banners (D199): `app-config/lives.json` + `app-banners/lives/`, auditado. O tipo de conteúdo
    `live` da D192 deixa de ser mostrado às alunas (só havia uma live, despublicada). Detalhes: `docs/COMUNIDADE_E_TURMAS.md`.
- **D203 · O que cada turma vê, avisos só da equipe, e-mail no Perfil e votação de presença nas lives (22/12/2026, pedido do operador).**
  - Turma **MVF** não vê nada do SCALE (nem Avisos SCALE, nem módulos/aulas do SCALE). Turma **MVF SCALE** vê TUDO do
    SCALE e do MVF (os dois canais de avisos e todas as aulas). Equipe vê tudo. Sem turma = como MVF.
    Aulas: `effectiveCatalogForViewer` já sai filtrado (`src/lib/turmas/acesso.ts`, módulos em `SCALE_ONLY_MODULE_IDS`,
    hoje `m-acompanhamento-scale`); a reprodução usa o mesmo catálogo, então aula do SCALE não toca para a MVF.
  - Avisos: só quem tem a tag da equipe (admin, especialista, suporte, moderação) publica; aluna nunca escreve. O chat
    geral fica fechado no banco (só a equipe lê o histórico; ninguém escreve).
  - Perfil mostra o e-mail da conta conectada embaixo do nome (lido da sessão no servidor).
  - Votação de presença nas lives agendadas: só a turma SCALE vota (Vou / Não vou, pode mudar); todas veem quem confirmou
    com a tag SCALE ao lado do nome; nomes de “Não vou” só para a equipe; a equipe vê tudo na Tribo e em Gestão → Lives.
    Votação fecha quando a live sai de “Agendada” (a Action confere no Storage).
  - Migration `20261223120000_turmas_e_votacao_lives.sql` (tabela `live_rsvps` com RLS sem política; funções definer com
    `auth.uid()`). Precisa ser aplicada pelo operador; sem ela os avisos seguem a regra antiga e a votação não aparece.
  - Live Shop (mesmo dia): 4 vídeos da pasta “Live Shop” do bucket viram as aulas do módulo `m-live-shop` (já existente,
    trilho Formação, conteúdo do MVF → visível às duas turmas). Títulos e ordem = nome numerado do arquivo; duração medida
    no vídeo (sondagem somente leitura). Catálogo passa a 82 aulas / 14 módulos com aula.
- **D204 · Produtos NUMI no topo de Produtos, com desconto por turma (22/12/2026, pedido do operador).**
  - O Creme Multifuncional 3 em 1 passa a **aprovado** no catálogo do repositório (decisão do operador), com a foto oficial
    enviada (`public/produtos/numi-creme-multifuncional-3em1.webp`, recorte quadrado da original em `produtos/`). Descrição,
    preço e benefícios continuam não informados (nada inventado). O rascunho dele na Gestão, se existir, não foi tocado.
  - Explorar ganha a seção **Produtos NUMI** acima de “Produtos selecionados”, para todas as alunas, com o botão “Comprar
    com X% off” (loja oficial em nova aba). Detalhe do produto NUMI tem o mesmo botão.
  - Link por turma, decidido no servidor (`marketplaceAccess` → `numiOffer`, `src/config/numi-desconto.ts`): turma MVF ou
    sem turma → `https://usenumi.com.br/aluna` (20%); turma MVF SCALE e equipe → `https://usenumi.com.br/mentorada` (25%).
    Falha ao ler a turma → link de aluna (nunca o do SCALE). Só o link da própria turma vai ao navegador.
- **D205 · Votação de presença com um botão só (22/12/2026, pedido do operador).** Na live agendada, o “Não vou” sai: fica
  só “Vou participar”, que vira “Presença confirmada” e, tocado de novo, desmarca (grava `going = false`, sem migration
  nova). Regras da D203 mantidas: só a turma SCALE vota; todas veem quem confirmou com a tag; quem desmarcou só a equipe vê.
- **D206 · Notificações push para quem tem o app (22/12/2026, pedido do operador).**
  - Web Push padrão (VAPID + service worker): chega com o app fechado. iPhone só com o app instalado (iOS 16.4+).
  - Convite UMA vez por conta ao entrar no app (alunas e equipe): botão único “Aceitar notificações”; recusar = X
    pequeno, discreto, no canto superior esquerdo (pedido do operador; mantém nome acessível e alvo de 44 px). Depois,
    só pelo Perfil (Conta → Notificações, por aparelho).
  - Só admin dispara (`notifications:send`, Gestão → Notificações): título, mensagem, destino (aba da lista, caminho
    do app ou https externo) e público (todas, turma MVF, turma SCALE, equipe; teste para mim). Auditado.
  - Banco: migration `20261224120000_notificacoes_push.sql` (tabelas com RLS sem política, funções `push_*` com
    `auth.uid()`; endereços só saem para o servidor na sessão do admin). Chaves `MVF_PUSH_PUBLIC_KEY` /
    `MVF_PUSH_PRIVATE_KEY` na Vercel. Biblioteca `web-push` 3.6.7. Inventário e fornecedor em `legal.ts`.
    Detalhes: `docs/NOTIFICACOES.md`.
- **D207 · Gerenciar contas pela Gestão (23/12/2026, pedido do operador).** Em Gestão → Alunas → conta, o cartão
  “Gerenciar conta” (só admin, `students:manage`) dá e tira papéis da equipe (admin, suporte, moderação, especialista),
  muda a turma (MVF ↔ SCALE), encerra ou reativa o acesso MANUAL e reenvia o link de acesso. Substitui “papéis só por
  CLI” (o CLI continua valendo). Travas: ninguém tira o próprio admin; o último admin nunca sai (conferido de novo
  depois de gravar); compra SCALE ativa na Kiwify não é rebaixada; compras da Kiwify não são encerradas por aqui (seguem
  o pedido). Mudar a turma = acesso manual ativo com o produto da turma (mesmo pedido sintético da D201). Gravação com a
  chave de serviço (mesma exceção da D201) em `src/lib/contas-manuais/gerenciar.ts`, admin reconferido em cada
  chamada, auditoria com o id de quem fez (`role_grant`, `role_revoke`, `turma_set`, `manual_access_*`,
  `invite_resend`). Sem migration nova. No mesmo dia, a pedido do operador no chat, uma conta recebeu admin pelo CLI.
- **D208 · Jornada da Dani para todas, Gestão para a equipe e “Meus planos” (23/12/2026, pedido do operador).**
  - **Aprovação do operador (no chat, 23/12/2026):** perguntado sobre o aviso de uso de dados da jornada, o operador
    respondeu “pode aprovar tudo”. `DANI_PRIVACY_NOTICE.status` = `aprovado` (texto `dani-aviso-1`, sem mudança). O aviso
    v5 do SCALE (`PRIVACY_NOTICE`) e `LEGAL_STATUS` NÃO foram alterados (não fazem parte desta liberação).
  - **Jornada para todas (`DANI_RELEASE = "todas"`, `src/config/jornada-dani.ts`):** a jornada nova abre para TODA conta
    real com acesso ativo, sem depender de `MVF_SCALE_MODE`, grupo `scale_rollout` ou do modo de teste
    (`resolveScaleContext` abre só o portão `dani`; o SCALE continua com o portão dele). A jornada ainda confere a própria
    migration (`dani_schema_version`) e a ciência do aviso. Vale a porta de entrada da D190 para novas e antigas (nada
    antigo é convertido ou apagado). `"portao"` volta à regra anterior.
  - **Atalhos para todas (`DANI_SKIP_FOR_ALL = true`):** enquanto o V1 não existe e o canal da apresentação não foi
    definido, toda aluna vê “Pular vídeo” e “Pular apresentação” (o operador pediu manter os atalhos do teste em
    produção). É o MESMO registro do D196 (`testSkippedAt`): nunca vira “assistido” nem “publicado”. O modo de teste da
    equipe continua existindo só para o aviso de respostas fictícias e os textos “— modo de teste”.
  - **Gestão para a equipe:** “Gestão da equipe” no Perfil levava à tela antiga `/admin` (só a saúde da Kiwify). Agora
    `/admin` manda para `/gestao` quem tem a Gestão real; o item deixou de ser “Em breve”.
  - **Meus planos (Perfil):** “Conhecer outros planos — Em breve” virou o cartão “Meus planos”: mostra a turma confirmada
    no servidor (MVF ou MVF SCALE, `community_me`). Turma MVF vê “Upgrade para o MVF SCALE” com desconto de aluna, usando o
    MESMO link e texto cadastrados na Gestão → Lives (convite do SCALE); sem link, leva ao canal oficial. Nenhum preço ou
    percentual inventado.
  - Telas “Em breve” (Conquistas, Desafios, Ranking, Recompensas, Materiais, Minhas Vendas): ficam como estão (decisão do
    operador), até haver regras e conteúdo reais.
- **D209 · Texto da NUMI por turma e PostIQ sem mensalidade (23/12/2026, pedido do operador).**
  - NUMI: o card e o detalhe do produto mostram a chamada e a descrição enviadas pelo operador, por turma
    (`src/config/numi-desconto.ts`): MVF “Use seu cupom de 20% exclusivo de aluna! 💛”, SCALE/equipe “Use seu cupom de
    25% exclusivo de mentorada! 💛”, e a descrição 3 em 1 (firmeza, celulite e estrias, age durante o sono). Texto da
    marca fornecido pelo operador; links e percentuais da D204 sem mudança.
  - PostIQ: o site (conferido em 23/12/2026) trocou os planos mensais por “Vídeo avulso” (R$ 0,96 por segundo; Ultra
    Realismo R$ 1,20/s; começa com R$ 20,00 no Pix em `/comecar`) e “Ateliê por 1 ano” (R$ 197,00, pagamento único, 12
    meses, não renova sozinho; 25 fotos com IA/mês acumulando, Fornada diária ilimitada sem crédito, ranking, ganchos,
    Raio-X e aulas; vídeo com avatar cobrado à parte; botão em `/atelier/painel/plano`). Pop-up e guias da Nina
    atualizados; sem badge, desconto ou garantia. “Mais vídeos virais” e “mais produtos” seguem como benefícios
    confirmados pelo operador em 17/12/2026.
