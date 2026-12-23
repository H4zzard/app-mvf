@AGENTS.md

# App MVF — regras permanentes do projeto

Plataforma de ensino e operação da Marcas Virais Femininas (MVF) para criadoras que vendem
produtos físicos (em especial NUMI) no TikTok Shop. Brief de referência: `MVF_BRIEF_MESTRE_v1.md`
(fornecido pelo operador; não versionado aqui). Decisões em `docs/DECISOES.md`, roadmap em `docs/ROADMAP.md`.

**Princípio de produto:** a primeira pergunta da aluna é “qual é meu próximo passo?”. O Início
responde isso antes de qualquer indicador.

## Comandos

Node 24 LTS. Nesta máquina o Node foi instalado em `~/.local/node` (sem Homebrew); se `node`
não estiver no PATH, use `export PATH=~/.local/node/bin:$PATH`.

```bash
npm run dev     # servidor local (http://localhost:3000 → redireciona para /inicio)
npm run lint    # ESLint (eslint-config-next)
npm run build   # build de produção + checagem de tipos
npm test        # testes das regras puras (node --test nativo)
npm run plans:examples  # imprime os planos dos 5 perfis de exemplo
npm run kiwify -- import|reconcile   # CLI Kiwify (dry-run por padrão; ver docs/KIWIFY.md)
npm run admin:role -- grant|revoke   # papéis de equipe (dry-run por padrão; auditado)
npm run preflight -- --target development|homologacao|producao [--remote]  # checa env sem imprimir valores
npm run kiwify -- probe|grant-order  # contrato real (só leitura) / piloto por pedido (dry-run padrão)
MVF_DEMO_MODE=true MVF_ADMIN_DEMO=true npm run dev  # painel demonstrativo /gestao (só local; docs/PAINEL_ADMIN.md)
node --env-file=.env.homolog scripts/<cli>.ts …   # rodar CLIs contra homologação
MVF_DEMO_MODE=true npm run dev        # modo demo local (memória), só development
npm run dev:lan                       # demo no IP da rede local para gravar no celular (docs/GRAVACAO_MOBILE.md)
npm start       # serve o build
```

Sempre rode `npm run lint`, `npm test` e `npm run build` antes de dizer que algo está pronto. Nunca afirme
que passou sem ter rodado.

## Stack

Next.js 16 (App Router, `cacheComponents: true`), React 19, TypeScript, Tailwind CSS v4,
lucide-react. Sem shadcn/Radix por enquanto: drawer e painéis usam `<dialog>` nativo.
Esta versão do Next tem mudanças grandes — consulte `node_modules/next/dist/docs/` antes de usar
APIs (ex.: `error.tsx` recebe `retry`, `LayoutProps`/`PageProps` são globais gerados).

## Estrutura

- `src/app/(app)/` — telas internas com o shell (sidebar + header). Uma pasta por rota.
- `src/components/{layout,ui,plan,dashboard,onboarding}` — componentes; `feature-placeholder.tsx` para “Em breve”.
- `src/config/` — navegação (fonte única do menu), marca provisória e perguntas do onboarding.
- `src/types/` — contratos de dados (User, OnboardingProfile, Lesson, PlanStage, PlanTask, …).
- `src/demo/` — **fixtures de demonstração**, isoladas. Nada de dado real aqui.
- `src/lib/` — funções puras (seletores do plano, `cn`).
- Tokens de design: `src/app/globals.css` (`:root` + `@theme`). Não espalhe hex pelas páginas.
  MODO ESCURO ÚNICO DA DANI (D184, substitui D127/D128; `docs/IDENTIDADE_VISUAL.md`): tokens da §1.1 com valores
  exatos; sem tema claro, alternador ou `prefers-color-scheme`. Cor nova só se existir em `MVF_REDESIGN_DANI/design-escuro.css`
  (há teste). Texto de destaque/link = `text-accent` (nunca `text-brand` sobre o fundo); `bg-paper text-on-paper` = `.btn.light`.
  `src/app/dani.css` é GERADO (`npm run dani-css`), nunca editar à mão; ícones do protótipo em `dani-icons.ts`/`<DaniIcon>`.
  `MVF_REDESIGN_DANI/` = originais da Dani: nunca editar (SHA256SUMS), fora do deploy. Topo sem marca (só o sino).
  Sem selos de demonstração decorativos (D129): `DemoBadge` é nota discreta, só onde evita confundir simulação com realidade.
  Se o CSS novo não aparecer no dev, o cache do Turbopack está velho: pare o servidor e apague `.next`.

## Acesso e dados (Prompt 03)

- Docs: `docs/AUTH_E_ACESSO.md`, `docs/KIWIFY.md`, `docs/BANCO.md`.
- Toda operação sensível reautoriza no servidor: `getViewer()` / `authorizeMemberAction()`
  (`src/lib/auth/viewer.ts`). Proxy é só pré-filtro. Nunca `getSession()` no servidor.
- Papéis vêm do banco (`user_roles`), atribuídos por CLI ou pela Gestão (só admin, D207: nunca o próprio admin nem o
  último admin). Permissões em `src/lib/auth/permissions.ts`.
- Service role só em `src/lib/supabase/admin.ts` (server-only) e CLIs. Nunca `NEXT_PUBLIC_*`.
- Escritas da aluna: Server Action → validação → função SQL com RLS. O plano é gerado no servidor
  pelo motor; nunca aceitar plano vindo do cliente.
- Mudou schema? Nova migration em `supabase/migrations/` + teste em `supabase/tests/`.
- Módulos usados por CLI/testes (`src/lib/kiwify`, `src/lib/access`, `src/lib/config`) ficam puros:
  imports relativos `.ts`, sem `server-only`.
- Leitura de sessão em página/layout fica atrás de `<Suspense>` (Cache Components).
- Logs sem e-mail, CPF ou payload. Nada de dados reais em fixtures/testes.

## Homologação (Prompt 04)

- Docs: `docs/HOMOLOGACAO_04.md` (auditoria), `docs/SETUP_REAL_04.md` (passo a passo com portões),
  `docs/RELATORIO_PILOTO_04.md` (matriz de evidências; “PASSOU” só com o ambiente certo).
- Portões que exigem autorização explícita do operador, operação por operação: migration remota,
  e-mail real, probe/dry-run/`grant-order`/`import --execute` na Kiwify, webhook, papéis, deploy.
- `/auth/confirm` só valida o token no POST (botão). Não voltar a validar no GET.

## Demonstração mobile (Prompt 05)

- D194: SEM prévia para conta real (`MVF_PREVIEW_MODULES` removida; `canPreviewModules` não existe). Telas com dado de
  exemplo (Conquistas, Desafios, Ranking, Recompensas, Materiais, Lives sem
  agenda publicada) só no modo demo LOCAL via `DemoModule`; conta real vê “Em breve”. Funcionalidades reais (Aulas,
  Estúdio, Produtos, Virais, Perfil, Nina) decidem no servidor sem prévia. Conta real nunca recebe `DemoProvider`
  nem XP/pontos. Nunca renderizar fixture fora da demo.
- Estado da demo: `DemoProvider` + redutor puro `src/lib/demo/store.ts` (memória). Plano continua
  só no `PlanProvider`. Dados de exemplo em `src/demo/` sempre rotulados (“exemplo”, “demonstrativo”).
- Navegação (D190/D202): 7 abas — Início, Plano, Tribo, Estúdio IA, Produtos, Vídeos Virais, Perfil (`src/lib/navigation/destinations.ts`),
  menu inferior < 1024 px (`.tabs-7` em globals.css) e lateral no desktop. Aulas fica no Perfil (`PROFILE_AREA_LINKS`). Sem menu “Mais”. Rota nova precisa de destino dono (`owns`); regras em `docs/NAVEGACAO_MVF.md`.
- Telas visitadas ficam no DOM escondidas por `<Activity>`: feche sheets no `useLayoutEffect` de
  limpeza e, nos testes de navegador, considere só elementos visíveis.

## Área de membros (Prompt 06)

- Capas e banner oficiais em `public/area-membros/` (origem: `imagens-area-membros/`). Mapeamento
  capa → módulo → trilho em `src/demo/member-area.ts` e `docs/AREA_MEMBROS.md`. Não use imagens
  aleatórias: módulo sem capa usa fallback visual, nunca foto inventada.
- Logo oficial: `BRAND.logoSrc` (`/area-membros/logo-numi.jpg`).

## Catálogo de conteúdo (Prompt 09)

- Fonte única: `src/content/catalogo-oficial.json` (oficial) + `src/demo/catalog-demo.ts` (exemplo),
  acessados só pela API `catalog` (`src/lib/catalog`). Regras e preenchimento em `docs/CATALOGO.md`.
- Nunca inventar aula ou material oficial; nunca colocar URL de vídeo ou arquivo no catálogo (só referência).
- Nunca renomear ID de aula publicada; para substituir, use `lessonAliases`.
- Depois de editar o catálogo: `npm run catalog -- check`.

## Estúdio IA (Prompt 09B)

- Três ferramentas de TEXTO: `src/lib/studio/` (puro) + `src/components/estudio/`. Regras em `docs/ESTUDIO_IA.md`.
- O app nunca gera imagem, voz ou vídeo; tudo isso é feito no Google Flow. DeepSeek = só linguagem, só no servidor.
- D191: os 10 roteiros do Roteiro são escritos por IA em `src/lib/studio-ai/` (puro `prompt.ts`/`run.ts` + `server.ts`),
  mesma chave da Nina e NUNCA o prompt da Nina. Presets: base = os 13 `ANGLES` (nunca renomear/mudar ID); novos só pela
  Gestão real com ID novo e só PUBLICADOS chegam à IA (D192, `effectivePresetsForViewer`); saída validada (nada
  inventado, sem preço/link); erro mantém o resultado anterior. `src/lib/studio` e `src/components/estudio` seguem sem rede.
  `Chip` tem `max-w-full` + quebra: nunca voltar ao `whitespace-nowrap` (causava rolagem lateral no Estúdio).
- D193: Estúdio LIBERADO a toda aluna com acesso ativo (`MVF_ESTUDIO` todas|previa|desligado; `decideStudio` +
  `studioAccess()` + `<StudioGate>`), sem depender de demo/prévia. Aluna real só vê produto oficial aprovado. Estado em
  `StudioSessionProvider` (memória). Consumo da IA PERSISTENTE (`studio_ai_begin/finish`, migration `20261219120000`,
  só service_role, `requestId` por pedido); sem a migration a IA fica desligada para alunas reais (modelo local).
  Nunca limite só em memória para aluna real; registro de consumo nunca guarda texto.
- Nunca alterar a fala aprovada ao dividir em takes. Nunca inventar fatos, preços, depoimentos ou alegações nos roteiros.
- Resultado local sempre rotulado “modelo local (sem IA)”. Sem `fetch`, chave ou `NEXT_PUBLIC_*` em `src/lib/studio` e nos componentes (há teste).

## Marketplace (Prompt 11)

- Fonte única de produtos: `src/content/produtos-oficiais.json` (oficial) + `src/demo/products.ts`
  (demonstrativo), só pela API `productCatalog` (`src/lib/products`). Regras em `docs/MARKETPLACE.md`.
- Nunca inventar produto, preço, comissão, benefício ou condição de afiliação. Dado comercial só aparece
  com produto oficial aprovado e verificado; senão “A confirmar”. Demonstrativo não usa a marca NUMI.
- Marketplace → Estúdio só leva o que está cadastrado (nada comercial) e nunca altera ficha ou fala.
- “Meus produtos” não é afiliação. Depois de editar o catálogo: `npm run products -- check`.
- Produtos 2.0 (D156): preço em centavos (`amountCents`), `rating` = avaliações (nunca vendas), seção via `collections`.
  Interface da aluna SEM comissão. Portão no `marketplace/layout.tsx` (`marketplaceAccess`): aluna real vê só oficial aprovado.
- Produtos NUMI (D204): seção no topo do Explorar; link de compra e texto (D209) POR TURMA só em `src/config/numi-desconto.ts` (MVF 20% `/aluna`,
  SCALE/equipe 25% `/mentorada`), decidido no servidor (`numiOffer`); falha = link de aluna. Nunca mandar os dois links ao navegador.

## Comunidade, Lives e Suporte (Prompt 12)

- Regras em `docs/COMUNIDADE_LIVES_SUPORTE.md`. Puro: `src/lib/community`, `src/lib/events`, `src/lib/support`.
- Nunca dizer que denúncia, lembrete ou ticket foi enviado/recebido: na demo é registro local ou simulação.
- Salas Elite+/Icon e o papel de moderação na demo são SIMULAÇÃO rotulada; permissões reais só em
  `permissions.ts` (sem segunda estrutura de papéis) e verificadas no servidor.
- Evento demonstrativo nunca tem data, link ou gravação; agenda oficial em `src/content/agenda-oficial.json`.
- Tickets bloqueiam senha, código, CPF e cartão; tickets e denúncias nunca vão para o armazenamento local.
- XP da comunidade só por `participationCounts` + tetos de `XP_RULES` (sem pontos repetidos).

## Assistente MVF — suporte com IA

- Regras em `docs/SUPORTE_IA.md`. Puro: `src/lib/support-ai/` (imports relativos `.ts`); servidor: `server.ts`,
  `supabase-store.ts` (server-only); Actions em `src/app/(app)/suporte/chat/actions.ts` (reautorizam sempre).
- DeepSeek só no servidor; nenhum componente de cliente importa servidor/prompt/chave (há teste). Sem `NEXT_PUBLIC_`.
- Só documentos APROVADOS chegam às alunas; nunca inventar aula/link/política; dado sensível bloqueado antes de enviar.
- Encerramento em duas fases e idempotente; nunca dizer “salvo/arquivado” sem confirmação; nunca “atendente acionado”.
- Banco publicado recebeu a versão anterior da `20261126120000`; o complemento `20261127120000_nina_2_complemento.sql`
  precisa estar aplicado antes de ligar o chat real. Base do curso: `modulos/` (fora do Git) → `support-kb split|push` (D141).
- Busca do banco: OR de lexemas (D142). Sem botão validado, `dropButtonClaims` tira frases que prometem botão.
- Interface da aluna SEM dado técnico (provedor, modelo, tokens, ambiente, fontes) e SEM download de TXT (D144/D145):
  não devolver `meta`/`sources`/TXT ao navegador; sessão da aluna nunca usa `select *` no suporte.
  TXT só para a equipe (`support_admin_export`, rota `/api/admin/suporte/<id>/transcricao`). Migration
  `20261127150000_nina_historico_privado.sql` é PROPOSTA local (não aplicada).
- Encerramento automático só quando a mensagem INTEIRA é confirmação clara (`decideAutoClose`, D146).
- Sem resposta nos documentos: texto acolhedor `UNKNOWN_REPLY` (persona.ts) + “Falar com a equipe”; nunca falar em “base”.
  `humanizeUnknown` (engine.ts) troca frases robóticas que escaparem (D199, há teste).
- Nina 2.0: persona em `persona.ts`; provedor explícito `MVF_SUPPORT_PROVIDER` (sem troca silenciosa); botão “Abrir aula”
  só com id validado pelo servidor e arquiva antes de navegar; encerramento automático só via `decideAutoClose`.
- Ativação real: siga `docs/ATIVACAO_NINA.md` (ordem complemento → deploy → histórico privado). Verificar banco só com
  `supabase/checks/nina_estado_somente_leitura.sql` / `npm run nina:db-check` (somente leitura). Saudação só pelo servidor (D148).
- Guias do app em `src/content/nina/aplicativo.json`: mudou uma tela? atualize o guia e rode `npm run nina -- docs-stamp`.
  Setup para leigos: `docs/CONFIGURACAO_NINA.md`.

## Painel administrativo (Prompt 13A)

- `/gestao` é DEMONSTRATIVO e LOCAL: só com NODE_ENV=development + MVF_DEMO_MODE=true + MVF_ADMIN_DEMO=true
  (`MVF_DEMO_MODE=true MVF_ADMIN_DEMO=true npm run dev`). Nunca liberar em produção; negar no servidor (Proxy + layout).
- O painel não grava arquivos, banco nem navegador: edita em memória e exporta JSON/CSV validados
  pelos mesmos validadores (`parseCatalogFile`, `parseProduct`, `parseScriptsFile`). Importar só pelos CLIs, com prévia.
- “Aprovado”/“Publicado localmente” no painel não são aprovação/publicação reais. Regras em `docs/PAINEL_ADMIN.md`.
- Permissões só em `permissions.ts`; perfis do painel são simulação. Roteiros do Animador vêm de `src/lib/studio/library.ts`.

## Meu Plano 2.0 — jornada interativa

- Regras em `docs/PLANO_INTERATIVO.md`. Motor puro `src/lib/journey/` sobre `buildPlan` (nunca um segundo motor);
  catálogo-proposta em `src/demo/journey-catalog.ts`; estado único no `statusMap` do PlanProvider.
- IDs de microetapa `t-j-…` estáveis (nunca renomear); toda atividade do motor precisa de etapa (há teste).
- Microetapa não dá XP: a atividade antiga é concluída quando todas as suas etapas aplicáveis terminam.
- Aula de apoio nunca marca ação prática. “Não se aplica” nunca conta como concluída.
- Prints só reais (`src/content/jornada-prints.json` + `public/jornada/`); sem print, mostrar a pendência.

## Gamificação da demo (Prompt 07)

- Fonte única: `src/lib/demo/xp.ts` (XP, níveis, marcos, missões) e `src/lib/demo/economy.ts`
  (saldo, recompensas, ranking). Nunca some XP fora de `computeXp`; nada de contador paralelo.
- Missões exigem adesão com linha de base; resgates são únicos. Ranking nunca usa vendas/faturamento.

## Personalização

- Regras em `docs/PERSONALIZACAO.md`. O motor (`src/lib/personalization/`) é puro e determinístico:
  sem React, sem rede, sem `Date`. Módulos testados usam imports relativos `.ts` e só `import type` de `@/…`.
- IDs de atividade e de resposta são **estáveis**; nunca renomeie um ID existente (o progresso depende dele).
- Pré-requisitos só podem apontar para atividades anteriores no catálogo. Elegibilidade e alegações
  de produto nunca podem ser opcionais nem removidas.
- Store único: `PlanProvider` (`usePlan` / `useActivePlan`). Não crie estados paralelos de plano.
- A “conversa” é roteirizada: não anunciar IA generativa enquanto ela não existir.

## Proibições (inegociáveis)

1. **Nunca apresentar dado de demonstração como real.** Todo dado demo leva `DemoBadge` ou texto
   equivalente. Não exibir vendedoras, GMV, receitas, comissões, nº de membros, rankings ou
   avaliações fictícias como fatos.
2. **Nada de botão de mentirinha.** Todo botão executa ação local real ou fica desabilitado / “Em breve”.
3. **Sem links quebrados.** Rota nova no menu = página real ou `FeaturePlaceholder`.
4. **Sem persistência falsa.** Não gravar progresso ou dados de alunas em localStorage. Persistência
   real só no Supabase; o modo demo vive em memória e reinicia ao recarregar.
5. **Segurança não é visual.** Esconder item de menu não é autorização. Checar sessão e direito de
   acesso **no servidor em toda rota/Server Action restrita** e manter RLS. Falhar fechado.
6. **Segredos fora do cliente e do Git** (chaves Kiwify, IA, e-mail). Só em variáveis de ambiente do servidor.
7. **Não inventar regras do TikTok Shop**, preços, comissões ou parceiros. Na dúvida, texto
   neutro que remete às aulas/suporte oficiais.
8. **Não prometer resultado financeiro.** Falar em “possibilidade” da primeira comissão.
9. Não usar logo/fontes recortadas de capturas. Marca e nome são provisórios (`src/config/brand.ts`).
10. Não inserir nomes, fotos ou dados reais de clientes em código, fixtures ou prompts.

## MVF SCALE: roadmap final em 6 etapas (PDF de triagem)

- Documento mestre e matriz de rastreabilidade: `docs/MVF_SCALE_IMPLEMENTACAO.md`. Atualize o estado de cada requisito
  só quando estiver implementado e testado.
- Etapa 01: triagem em `src/lib/triagem/` (puro, imports `.ts`). As perguntas são fonte única com IDs estáveis; nunca
  renomeie um ID. Numeração canônica 1–21. Perguntas 3–6 só para a equipe (nunca no `planInput`).
- Pergunta pulada é “não se aplica”, nunca “Não”. Resposta inaplicável fica como rascunho e não vai ao motor.
- `/primeiro-acesso` existe só no desenvolvimento (`triagemActivation`); `/onboarding` continua sendo o fluxo de
  produção. Não ativar em produção sem as Etapas 02 e 06 e sem aprovação.
- Vídeos e aviso de dados ficam em `src/config/primeiro-acesso.ts`. Sem autoplay. Simulação de vídeo só no
  desenvolvimento. Sem percentual de conclusão inventado.
- O plano é montado por blocos B00–B30 (não existe B20), sem IA.
- Etapa 02: motor em `src/lib/plano-scale/` (puro, imports `.ts`; regras em `docs/MOTOR_PLANO_SCALE.md`). Catálogo só
  conteúdo; condições em `rules.ts`. IDs `t-s-<bloco>-<chave>` estáveis (nunca renomear). Shop liberado é DECLARADO.
  Sem XP, sem localStorage, sem IA. `/meu-plano/scale` só no desenvolvimento; persistência e proxy: Etapa 06.
- Etapa 04 (`docs/SCALE_PRODUTOS_CONTEUDO_ROTINA.md`): multiplicação só de `MULTIPLICATION_PLANS` (nunca repetir
  números); análise de produto SEM nota/aprovação; escolhas práticas em `ScaleRecord.workspace` (nunca concluem tarefa);
  atalhos só via `safePlanHref` + servidor; PostIQ sem botão enquanto `src/config/postiq.ts` não tiver https aprovado.
- Etapa 03 (`docs/SCALE_CONTA_E_TIKTOK_SHOP.md`): componentes em `src/components/plano-scale/kit/` NUNCA decidem regra
  (só leem o `plan`). Editores de foto/nome/@/bio são os MESMOS na triagem e no plano; escolhas = `setup.fields`.
  Copiar/salvar nunca conclui. Prints SCALE: `src/content/scale-prints.json`, arquivo pelo ID da tarefa. B01 retido.
- Etapa 05 (`docs/SCALE_METAS_EVOLUCAO_PROTECAO.md`): B28 confirma SÓ por `confirmProtection` (o “Já fiz” genérico é
  recusado por `guardProgressAction`); B29 = situação escolhida pela aluna (nunca limites de CTR/retenção); B26 sem
  conclusão por data; nível do B27 nunca é XP/permissão. Início SCALE só lê `scaleHomeSummary`; menu “Plano” via `navHrefFor`.
- Etapa 06 (D162–D165; `docs/SCALE_PERSISTENCIA|SEGURANCA|GESTAO|INTEGRACOES|HOMOLOGACAO|LANCAMENTO.md`):
  - Persistência SÓ pelo servidor: funções `scale_*` definer só para `service_role`; tabelas com RLS e SEM política.
    Navegador manda intenção (`parseDraft`/`parseCommand`), servidor aplica o motor com hora do servidor e revisão
    otimista. Nunca fallback silencioso para memória; nunca “salvo” sem confirmação do banco.
  - Ativação só por `decideScaleGate` (`MVF_SCALE_MODE` desligado|homologacao|lancamento + `scale_rollout` +
    `src/config/scale-lancamento.ts`). Mudar aprovação = decisão registrada. Grupo só por `npm run scale:rollout` (portão).
  - Gestão real (`MVF_GESTAO_MODE=real`): leitura com a sessão da equipe (nunca service role), papel conferido no banco
    e auditado. Perguntas 3–6 só `students:sensitive`. Nunca junto com `MVF_ADMIN_DEMO`.
  - Textos da metodologia: `src/content/scale-editorial.json` + `npm run scale-editorial -- check|diff|import`; regra/ID
    nunca pelo editorial. Schema `private` NUNCA exposto na API. Mídia paga nunca em `public/` (`.vercelignore`).
  - Migration `20261208120000_scale_persistencia.sql` é PROPOSTA local (não aplicada). Verificar banco só com
    `supabase/checks/scale_estado_somente_leitura.sql`. `db push` empurra TODAS as pendentes: ver HOMOLOGACAO §3.
  - Produção (D166–D169): vídeo sem mídia NÃO bloqueia (`videoBlockReason`) e nunca vira “assistido”. Bloco retido
    (`aguarda_aprovacao_operacional`) fica fora do plano das alunas (`previewHeld` só na memória do dev). Nota interna
    (“a validar”, “desenvolvimento”, “prévia”) só atrás de `preview`/`memoria` (há teste). Preflight e portão exigem as
    MESMAS aprovações (inclui `PRIVACY_NOTICE.status`). Nunca marcar aprovação sem confirmação do operador.
  - Porta de entrada (D170): Início, Meu Plano, etapa e `/onboarding` usam `<OnboardingGate route=…>` → `decideEntry`
    (puro). Aluna NOVA com SCALE nunca vai ao questionário antigo; aluna ANTIGA nunca é redirecionada. Falha de banco
    é erro, nunca “sem plano”; só função SCALE ausente desliga (`isMissingScaleFunction`). Teste em banco real:
    `supabase/tests/scale-entry.test.ts` (sem modo demo).
  - Textos ajustados para produção (D171) só no catálogo, sem mudar ID/condição. Privacidade (D172): inventário e
    `TEAM_ACCESS` em `legal.ts` conferidos com `permissions.ts` e o SQL; pendências legais só em `legal.ts`.
  - Decisões finais (D174/D175): metodologia aprovada; A7 = MANTER (`SCALE_LEGACY_DECISION` + `MVF_SCALE_LEGACY=manter`;
    convite só com nova decisão versionada E a variável). Canal oficial único em `COMPANY.supportChannel` (= `MVF_SUPPORT_CONTACT_URL`).
    `privacyNotice` e `LEGAL_STATUS` continuam pendentes: não aprovar sem o operador.
  - Aluna antiga = plano anterior VÁLIDO (D176); questionário sem plano inicia o SCALE. Aviso v4→v5 (D177/D180): aceite é
    CIÊNCIA, nunca consentimento genérico; base legal só depois do jurídico (`docs/PRIVACIDADE_MATRIZ.md`).
  - Nina (D173): só a FASE da jornada vai ao modelo (`src/lib/support-ai/journey.ts`); guias com `para`; VPN nunca
    chega à Nina. Guias SCALE em `rascunho` até o operador aprovar. Inventário de módulos demo:
    `docs/INVENTARIO_DEMONSTRATIVOS.md`.

## Reinício de contas de teste e atualização do app (D178–D180)

- Procedimentos em `docs/ATUALIZACAO_E_REINICIO.md`. “Reiniciar triagem” só admin E só contas de `scale_test_accounts`
  (CLI `npm run scale:test-account`, dry-run, auditado); arquiva em `scale_journey_archive`; nunca em massa.
  Migration `20261210120000_scale_reinicio_triagem.sql` é PROPOSTA local. Comandos do plano levam a revisão conhecida
  (`isStaleDevice`); nunca remover essa checagem.
- Versão do app: id DETERMINÍSTICO em `next.config.ts` (nada de relógio fora da Vercel: laço de recarga). `/api/versao`
  e `/sw.js` sem cache e fora do Proxy. SW só guarda `/_next/static`; nunca página, API, RSC ou dado da aluna.
- Atualização só pela política pura `src/lib/app-update/policy.ts`. Trabalho importante registra-se em
  `src/lib/app-update/busy.ts` (`whileBusy`/`registerBusySource`/`setBusy`) ou marca `data-mvf-unsaved` na tela.
- Mudou armazenamento no aparelho? Atualize `DEVICE_STORAGE` em `legal.ts` (há teste). Aviso de dados agora v5 (D180).
- PWA (D181/D197): manifesto em `src/config/pwa.ts`; nunca trocar `id`/`scope`. Ícones = monograma do app (quadrado inteiro
  vinho `--brand`, “MVF” branco, `any` + `maskable`, em `public/pwa/mvf-*`), NUNCA a logo da NUMI (há teste).
  Na Vercel NÃO definir `deploymentId` no config (a Skew Protection define; valor diferente aborta o build).

## Jornada da Dani — quiz, montando o plano, boas-vindas (etapa 02, D185)

- Regras e pendências em `docs/REDESIGN_DANI.md`. Puro: `src/lib/jornada-dani/` (imports `.ts`); servidor `server.ts`;
  Actions em `src/app/(app)/jornada/actions.ts`; telas em `src/components/jornada-dani/` (classes do `dani.css`).
- Quiz NOVO ≠ triagem SCALE: textos/opções/condições = protótipo (há teste lendo o HTML original). IDs = números da Dani,
  ordem real (Q13 antes de Q10). Nunca ler/converter respostas antigas. Q3–Q6/Q22 nunca entram na entrada do plano.
- `/jornada` usa o portão SCALE + migration `20261213120000_jornada_dani.sql` (PROPOSTA local). Não substitui
  `/primeiro-acesso` nem a porta de entrada sem nova decisão.
- “Montando o plano” só chega a 100% com o servidor confirmando; senão 95%; erro = “Tentar de novo”.
- Vídeos: só “assistido” pelo término real (`ended` + servidor: entrega registrada, ordem, ≥ metade da duração). Sem
  “Pular”, sem timer. V1 sem vídeo = pendência (nunca outra aula). V2/V3 ligados por título idêntico (há teste).
- Apresentação: sem `PRESENTATION_CHANNEL` nada é publicado nem anunciado como publicado.
- Prévias `?passo=`/`?simular=` e o rótulo “Só nesta sessão (desenvolvimento)” só existem na memória do dev.
- Motor (etapa 03, D186): `src/lib/jornada-dani/motor.ts` = cópia de `blocks()`/`PLANO`/`nextStep` (teste roda o código
  ORIGINAL numa sandbox e compara com a tabela 9.2). Nunca renumerar os 39 IDs. Divergência descrição × protótipo: vale o
  protótipo e entra em `DIVERGENCIAS_DANI` (há teste); nunca “corrigir” por conta própria.
- Progresso por ID estável (`DaniProgress`); nada apaga feito (banco: `progress_locked`). Comando de progresso só com
  boas-vindas concluídas; V1–V3/PRES só por término real/publicação. Mapa em `/jornada/plano` (com abas); prévia
  `?perfil=1..10&q11=sim|nao` só na memória do dev.
  Migration `20261214120000_jornada_dani_progresso.sql` é PROPOSTA local.
- Cards (etapa 04, D187): `src/content/dani-cards.json` é GERADO do protótipo (`npm run dani-cards`; nunca editar à mão).
  Molde `card-render.ts` = `renderCard` original (teste compara o HTML). Catálogo inteiro só no servidor (`cards-data.ts`).
  Prints em `public/jornada-dani/` = bytes de `assets/`. Aula: título idêntico (`CARD_LESSON_IDS`), grafia (`CARD_LESSON_SPELLING`), conteúdo com evidência (`CARD_LESSON_SEMANTIC`) e complementares (`CARD_LESSON_COMPLEMENTS`), D191. Print a mais só copiando quadro da Dani (`CARD_PRINT_ADDITIONS`, há teste). PostIQ sem link
  aprovado nunca vira link. Prévia `?card=ID`.
- Prints visíveis (D195): passo com quadro e guias do B03 nascem ABERTOS (`prints-visiveis.ts`, só no estado da tela;
  o molde continua idêntico ao protótipo) e os quadros ficam empilhados (CSS em `globals.css`, nunca carrossel).
  Validação: `docs/VALIDACAO_PRINTS_JORNADA_DANI.md`. Nunca voltar a esconder print atrás de “Quero o passo a passo”.
- Ferramentas (etapa 05, D188): `src/lib/jornada-dani/ferramentas.ts` (redutor + HTML = handlers/`renderCard` do protótipo,
  teste dispara os ouvintes ORIGINAIS) e `fase.ts` (“Mudei de fase”). Estado em `tools` (chaves do `state.chk`, só da
  lista; índices pelo card da aluna); texto = compare-and-set. B03 conclui B04–B06 só em `progress.auto` (nunca apaga
  “Já fiz”). Recalcular só no servidor (`applyPhaseChange`, `generation.fases` + 1, respostas visíveis); “Cancelar” não
  grava. Divergências em `DIVERGENCIAS_FERRAMENTAS` (há teste). Migration `20261215120000_jornada_dani_ferramentas.sql`
  é PROPOSTA local. Recomeço semanal do B36 e mentorada do B18 continuam pendentes.
- Etapa 06 (D189): pendências em `docs/REDESIGN_DANI_PENDENCIAS_FINAIS.md`, publicação em `docs/REDESIGN_DANI_PUBLICACAO.md`.
  No `lancamento`, a jornada só grava com `DANI_PRIVACY_NOTICE` aprovado (`liberacao.ts`; nunca aprovar sem o operador).
  Gestão lê a jornada por `dani_admin_detail` (migration `20261216120000`, PROPOSTA local); comerciais só admin + pedido.
  O reset SCALE NÃO toca `dani_*` e não existe reset da jornada nova. Guias da Nina da jornada nova só em
  `src/content/nina/aplicativo-dani.rascunho.json` (rascunho, literais da spec, nunca carregados; há teste).
  Verificação somente leitura: `supabase/checks/jornada_dani_estado_somente_leitura.sql`.
- D190 (produção): nome na Gestão só de fontes da aluna (nunca do e-mail); “Reiniciar jornada da Dani” (admin, arquivo,
  motivo, época `reset_count` — toda Action da jornada manda `daniEpoch()`); ciência do aviso (`dani_ack_privacy`) antes
  da 1ª pergunta; portão da jornada = SCALE sem A7; jornada só vira entrada sem `daniEntryBlockers` (V1 + canal).
  Migration `20261217120000_gestao_nomes_e_reinicio_dani.sql`. Grafia/pontuação: `CARD_LESSON_SPELLING` (há teste).

- D208: jornada LIBERADA para todas as contas reais (`DANI_RELEASE = "todas"`, abre só o portão `dani` em `resolveScaleContext`;
  o SCALE segue com o portão dele). `DANI_PRIVACY_NOTICE` aprovado pelo operador (23/12). Atalhos “Pular vídeo/apresentação”
  para todas (`DANI_SKIP_FOR_ALL`, `ctx.skip`; mesmo `testSkippedAt`, nunca assistido/publicado). `ctx.test` só para o aviso
  de teste. Perfil: “Meus planos” (turma do servidor + upgrade SCALE = convite da Gestão → Lives). `/admin` → `/gestao`.
- D196: “Reiniciar quiz” vale para QUALQUER conta (restrição = papel admin de quem executa); conta sem jornada → jornada
  vazia com `reset_count = 1`; cópia do fluxo antigo no arquivo, tabelas antigas intactas. Modo de teste POR CONTA
  (`dani_test_access`, Gestão, só admin): abre a jornada no app publicado e mostra os atalhos “… — modo de teste”, que gravam
  `testSkippedAt` (nunca assistido/publicado) e só valem com o modo ligado (`welcomeDone(s, test)`). Migration
  `20261220120000_reinicio_quiz_e_teste_jornada.sql`. Nunca mostrar atalho sem `ctx.test` decidido no servidor.

## Gestão real de produção (D192)

- Regras em `docs/GESTAO_REAL.md`. Um painel `/gestao` com `MVF_GESTAO_MODE=real`; menu = `GESTAO_NAV`
  (`src/lib/admin/gestao-nav.ts`) filtrado pelo papel REAL; cada tela usa `areaAccess(permissão)` e cada Action reautoriza.
  Sem perfil simulado. Áreas só reais (virais, jornada, lives, comunidade, auditoria) dão 404 na demo.
- Conteúdo editável = `content_items`/`content_versions` (migration `20261218120000_gestao_conteudo.sql`, só por funções
  `gestao_content_*` definer com `auth.uid()`; RLS sem política). Publicar/despublicar/importar base = só admin.
- Aluna recebe base do repositório + PUBLICADOS do banco (`src/lib/gestao-conteudo/effective.ts` puro + `published.ts`,
  sessão da aluna, nunca service role). Rascunho nunca aparece; função ausente = base. Nunca apagar item/progresso;
  IDs nunca mudam; restaurar vira rascunho. Validação = os mesmos validadores dos catálogos (`validate.ts`).
- Produtos no cliente só via `useProductCatalog()` (`ProductCatalogProvider`), nunca `productCatalog` direto em tela de aluna.
- Jornada da Dani na Gestão = inspetor somente leitura + propostas versionadas; publicar proposta é SEMPRE recusado.
- Mídia de aula = chave de objeto já existente no R2, conferida só com a credencial de leitura. Sem upload pelo painel.
- Verificação: `supabase/checks/gestao_conteudo_estado_somente_leitura.sql`.
- Tipo `card` (D193, migration `20261219130000`): só aulas complementares + prints OFICIAIS reaproveitados por card
  (`src/lib/gestao-conteudo/cards.ts`); texto/passos/aulas da Dani nunca. Links de aula dos cards = catálogo efetivo.

## Ajuda real, reembolso nos termos e grupo de avisos (D200)

- Regras em `docs/AJUDA_E_AVISOS.md`. Central (`/suporte`) e `/regras-faq` são REAIS para todas (sem `DemoModule`).
  Conteúdo só em `src/lib/ajuda/content.ts`: FAQ = guias APROVADOS da Nina + `legal.ts`; regras = `PLATFORM_RULES`.
  Cliente importa só `src/lib/ajuda/labels.ts` (há teste). Nunca inventar pergunta, prazo ou regra do TikTok Shop.
- Reembolso fica DENTRO de `/termos#reembolso`; `/reembolso` só redireciona; `LEGAL_PAGES` sem reembolso.
- Avisos da turma ficam DENTRO da Comunidade (D201), não em grupo de WhatsApp.

## Comunidade real, turmas e conta manual (D201)

- Regras em `docs/COMUNIDADE_E_TURMAS.md`. Turma (MVF/SCALE) = produto da compra ativa; fonte `src/config/turmas.ts` =
  `turma_products` da migration `20261222120000` (há teste). Nunca decidir turma por outro dado.
- Abas da Tribo (D202/D203): Lives (todas) + Avisos MVF (turmas MVF e SCALE) / Avisos SCALE (só SCALE); equipe vê os dois;
  só quem tem a tag da equipe publica. Regra de turma (D203): MVF nunca vê nada do SCALE; SCALE vê tudo do SCALE e do MVF
  (`src/lib/turmas/acesso.ts`; aulas filtradas em `effectiveCatalogForViewer`; módulos do SCALE em `SCALE_ONLY_MODULE_IDS`).
  Chat geral REMOVIDO da tela (canal fica no banco; nunca religar sem nova decisão).
  Tudo por funções `community_*` com a sessão da pessoa (nunca service role); sem a migration = “Em breve”. Demo = tela antiga.
- Gerenciar conta (D207): Gestão → Alunas → conta → “Gerenciar conta” (só admin): papéis, turma (= acesso manual com o
  produto da turma; compra SCALE nunca rebaixada), encerrar/reativar acesso MANUAL e reenviar link. Travas puras em
  `src/lib/admin/account-manage.ts`; gravação em `src/lib/contas-manuais/gerenciar.ts` (service role, auditado).
- Conta manual: Gestão → Alunas (só admin, `students:manage`), mesmo pedido sintético do `scripts/access.ts`; convite
  = link mágico do login. Exceção de service role em `src/lib/contas-manuais/server.ts` (fora de `lib/admin`, que é sem rede).

## Lives da Tribo (D202)

- Regras em `docs/COMUNIDADE_E_TURMAS.md` § Lives. Puro `src/lib/lives/rules.ts`; servidor `server.ts` (service role do
  Storage, `app-config/lives.json` + thumbs em `app-banners/lives/`); Actions em `src/app/(gestao)/gestao/lives/actions.ts`
  (lives: `content:edit`; convite do SCALE: `content:publish`; TODA Action reconfere).
- Todas veem; link de live/gravação só sai do servidor para turma SCALE ou equipe (`livesForViewer` + `canEnterLives`).
  Nunca mandar `config.lives` ao navegador. Sem acesso → convite do SCALE (link/texto só da Gestão; nunca inventar preço).
- “Ao vivo” é MANUAL (Gestão), nunca pelo relógio; selo piscando respeita “reduzir movimento”. `/lives` só redireciona.
- Votação de presença (D203, migration `20261223120000`): só turma SCALE vota e só com a live “Agendada” (Action confere
  no Storage); todas veem quem confirmou (nome + tag); nomes de quem desmarcou só para a equipe. Um botão só, “Vou participar” (D205). Funções `live_rsvp_*`.

## Notificações push (D206)

- Regras em `docs/NOTIFICACOES.md`. Puro `src/lib/notificacoes/rules.ts`; servidor `server.ts` (server-only, único com
  `web-push` e a chave privada); Actions: `src/app/(app)/notificacoes-actions.ts` (aparelho/convite) e
  `src/app/(gestao)/gestao/notificacoes/actions.ts` (disparo, só admin `notifications:send`).
- Tudo por funções `push_*` com a sessão da pessoa (nunca service role); endereços de push nunca vão ao navegador.
- Convite: UMA vez por conta (`push_prompts`), botão único + X discreto no canto superior esquerdo; nunca no primeiro
  acesso nem junto da oferta SCALE. Depois, só no Perfil. Nunca religar automaticamente quem desligou no Perfil.
- Destino do clique só aba da lista (`PUSH_APP_TARGETS`, há teste), caminho interno seguro ou https; o SW confere de novo.
- Chave privada nunca `NEXT_PUBLIC_` (há teste e preflight). Mudou coleta? `legal.ts` (há teste).

## Banners do topo (D199)

- Regras em `docs/BANNERS.md`. Puro `src/lib/banners/rules.ts`; servidor `server.ts` (server-only, único com service role
  do Storage); Actions em `src/app/(gestao)/gestao/banners/actions.ts` (TODA Action reconfere admin `content:publish`).
- Sem tabela: `app-config/banners.json` (privado) + imagens no bucket público `app-banners`. Sempre 4 posições; ligar
  exige imagem + descrição; link só `https://` ou caminho interno (`safeBannerHref`). Medidas: 1800×600 (3:1) e celular
  1200×600 (2:1), até 3 MB, conferidas pelos bytes no servidor. Auditoria com id da conta, nunca e-mail.
- Alunas: só `member` (demo sem banner); cache `"use cache"` + `updateTag(BANNERS_TAG)`. Carrossel com pausa e
  “reduzir movimento” (há teste). Editor fica em `src/components/banners/` (não em `components/gestao`, que é sem rede).

## Vídeos Virais 2.0

- Regras e passo a passo em `docs/VIDEOS_VIRAIS.md`. Catálogo oficial `src/content/virais-oficiais.json` (só metadados e
  chaves; nunca MP4 nem URL), API em `src/lib/virais` (puro) + `server.ts` (server-only). CLI: `npm run virais -- inspect|prepare|check|import|upload`.
- D198: “Modelar vídeo”, “Ver mais vídeos” e “Ver mais produtos” abrem o pop-up da PostIQ (`PostIqOfferDialog`), nunca o
  Estúdio. Opções/preços/entregáveis SÓ em `src/config/postiq-oferta.ts`, iguais ao site (há teste); D209: sem mensalidade
  (Vídeo avulso por segundo + Ateliê 1 ano, pagamento único), sem garantia.
  Links em nova aba, nada da aluna enviado. Essa oferta é separada de `src/config/postiq.ts` (B22, ainda sem link).
- Nunca inventar GMV, legenda, preço, visualização ou ranking; GMV é faturamento bruto (não lucro/comissão); publicar exige
  autorização de uso, miniatura e origem/data do GMV. Nada de nome/arroba/perfil do criador (o validador recusa).
- Reprodução só pelo ID (`requestViralPlayback`), reautorizada no servidor; bucket `videos-virais` PRIVADO e sem policy;
  nunca proxy de vídeo na Vercel. Upload ao Storage só com autorização (`--execute --confirm-project`).

## Aulas oficiais no Cloudflare R2 (D183)

- Inventário, mapa pasta→módulo, pendências e publicação: `docs/CATALOGO_AULAS_R2.md`. Os vídeos estão SÓ no bucket
  privado `mvf-aulas`: nunca procurar local, enviar, baixar inteiro, recomprimir, renomear, mover ou apagar objetos.
- Puro: `src/lib/aulas-r2/` (imports `.ts`); servidor: `server.ts` (server-only, único que importa
  `src/content/aulas-midia.json` = ID → chave no bucket; há teste). Actions em `src/app/(app)/aulas/actions.ts`.
- Navegador manda só o ID da aula; servidor reconfere sessão, `my_access`, `MVF_AULAS` (D194, padrão liberado) e o catálogo OFICIAL e
  assina GET temporário com a credencial de LEITURA. Escrita (`R2_UPLOAD_*`) nunca no app nem na Vercel (há teste).
- Área real usa `officialCatalog` (sem aulas de exemplo); a demo continua com `catalog` (exemplos). Contexto único:
  `useAulas()` (`src/components/aulas/aulas-context.tsx`). Nível/resumo/prática ausentes são omitidos, nunca inventados.
- Progresso das aulas só pelas funções `lesson_*` (migration `20261212120000_aulas_progresso.sql` é PROPOSTA local);
  verificação: `supabase/checks/aulas_estado_somente_leitura.sql`. Assistir nunca conclui tarefa do plano.
- Sistema MVF (D193): 7 aulas PostIQ do B22 (`m-sistema-mvf`, chaves NFD exatas). 82 aulas / 14 módulos com aula (Live Shop: 4 aulas, 22/12/2026).
- SCALE: `LESSON_REFS` liga só título idêntico; mudar ligação = decisão + teste `integracoes.test.ts`.
- CLI: `npm run aulas-r2 -- check|inventario [--sondar]|piloto [l-id]` (somente leitura; nunca imprime chave ou URL).

## Páginas legais (lançamento)

- `/privacidade`, `/termos`, `/reembolso`, `/cookies`: fonte única `src/config/legal.ts` (D154). Nunca inventar empresa,
  CNPJ, prazos, cobrança ou retenção: `null` aparece como “A confirmar”. Mudou coleta, cookie ou fornecedor? Atualize
  `legal.ts` (há teste comparando com o código). Rastreador opcional exige banner com recusa antes de ativar.

## Convenções

- Textos de interface em português do Brasil, tom acolhedor e direto.
- Componentes de cliente só quando precisam de estado/efeitos; páginas são Server Components finos.
- Acessibilidade: alvos de toque ≥ 40–44 px, `aria-*` em controles customizados, foco visível,
  respeitar `prefers-reduced-motion`. Testar 375 / 768 / 1440 px sem overflow horizontal.
- Ao decidir algo arquitetural, registrar em `docs/DECISOES.md`.
