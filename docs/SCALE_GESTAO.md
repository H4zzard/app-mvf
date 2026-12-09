# MVF SCALE — Gestão administrativa (Etapa 06, Marco 06.4)

Estado: implementado e testado localmente. A operação real só liga com `MVF_GESTAO_MODE=real` + Supabase (não
configurado em nenhum ambiente remoto nesta entrega).

## 1. Um painel, dois modos (`/gestao`)

| | Demonstrativo (já existia) | Operação real (novo) |
|---|---|---|
| Liga com | `NODE_ENV=development` + `MVF_DEMO_MODE=true` + `MVF_ADMIN_DEMO=true` | `MVF_GESTAO_MODE=real` + Supabase configurado |
| Quem entra | sessão de demo local | equipe com `admin:access` (papel lido do banco) |
| Telas | Visão geral, Cursos e aulas, Produtos, Roteiros, **Metodologia SCALE**, Revisar e exportar | Visão geral, **Alunas (MVF SCALE)**, **Atendimentos da Nina** (cada uma só com a permissão própria) |
| Dados | exemplo, em memória; exporta JSON | reais, lidos pelas funções auditadas com a sessão da equipe |
| Grava | nada (CLIs importam, com prévia) | nada (só leitura nesta etapa) |

- Sem sessão: o Proxy responde 404 real antes de renderizar qualquer coisa (`denyAnonymousGestao`, 09/12/2026).
- Decisão no servidor: Proxy (`denyAdminDemoRequest`) → layout (`gestaoMode`) → cada tela (`gestaoViewer(permissão)`)
  → banco (papel conferido de novo + `admin_audit_log`). No modo real as ferramentas demonstrativas respondem 404;
  no modo demo as telas reais dizem “só existe na operação real” (nunca mostram dado de exemplo como aluna).
- Leituras reais usam a SESSÃO da equipe (nunca service role), para o banco saber quem leu.

## 2. Alunas (MVF SCALE) — `students:read`

- Lista: busca por e-mail/nome (curingas escapados, até 80 caracteres), 20 por página. Mostra só resumo: situação da
  triagem, se tem plano, acesso ativo, grupo controlado, última atualização. Cada listagem é auditada (`scale.list`).
- Detalhe (`/gestao/alunas/<id>`, auditado `scale.detail`): plano RECALCULADO pelo motor a partir das entradas
  gravadas (progresso, próximo passo, versão da metodologia e aviso se for anterior à atual), respostas da triagem que
  montam o plano (com os rótulos oficiais), versão/hora da ciência do aviso de dados, histórico de planos.
- Perguntas 3–6 (WhatsApp, ocupação, renda, objetivo): só `students:sensitive` (admin) E clique explícito
  (“Mostrar dados para a equipe”, `?equipe=1`), auditado à parte (`scale.detail.team`). O banco recusa para os outros
  papéis mesmo que alguém monte a URL.

## 3. Atendimentos da Nina — `support:history`

- Lista (50 mais recentes) com filtros de situação, início do código e pedido de atendimento humano.
- Detalhe: só autor, texto e hora (`toStaffMessages`); provedor, modelo, tokens, fontes e botões internos nunca são
  exibidos. Leitura auditada pelo banco (`support.read`).
- TXT: só de atendimento encerrado, pela rota já existente `/api/admin/suporte/<id>/transcricao` (permissão no app e
  no banco, auditada, `no-store`). A aluna continua sem TXT e sem dado técnico.

## 4. Metodologia — texto separado de regra

- Estrutura (blocos, itens, IDs `t-s-…`, condições, tabelas, opções, aulas): só no código (`catalog.ts` =
  `STRUCTURAL_BLOCKS`, `rules.ts`), com teste. A equipe NUNCA muda regra pelo painel.
- Texto: `src/content/scale-editorial.json` (`schema`, `version`, `status`, `basedOn`, `approvedBy`, `texts`). Edita só
  título de bloco e texto/subtítulo de item pela chave estável (`B04`, `B04:foto`). Texto puro: sem HTML, sem link,
  sem caractere de controle, limites de tamanho, marcadores `{nome}`/`{dia}`/… preservados.
- Ciclo: `rascunho → em_revisao → aprovado → publicado`. Só `publicado` + `approvedBy` + `basedOn` = versão atual entra
  no plano (`applyEditorial`, determinístico). Hoje: versão 0, rascunho, vazio (nada muda).
- Fluxo: painel demonstrativo **Metodologia SCALE** (edita em memória, valida ao vivo, mostra o original, exporta
  `scale-editorial-vN.json` em revisão) → `npm run scale-editorial -- diff arquivo.json` (prévia antes/depois) →
  aprovação registrada em `docs/DECISOES.md` → arquivo com `status: "publicado"` e `approvedBy` →
  `npm run scale-editorial -- import arquivo.json --write` (só sem erro e com versão maior) → `npm test` → deploy.
- Versões: cada publicação sobe `version`; o Git guarda o histórico; o registro das alunas guarda a versão da
  metodologia com que o plano foi montado e a Gestão mostra quando ela é anterior.

## 5. Aulas, produtos e vídeos virais (reuso, sem catálogo novo)

| Conteúdo | Fonte única | Edição | Regras mantidas |
|---|---|---|---|
| Aulas | `src/content/catalogo-oficial.json` | painel “Cursos e aulas” (demo) → `npm run catalog -- check/import` | nunca inventar aula; nunca URL de vídeo; `lessonAliases` |
| Produtos | `src/content/produtos-oficiais.json` | painel “Produtos” (demo) → `npm run products -- import` | sem comissão na interface; preço em centavos; “A confirmar” |
| Vídeos virais | `src/content/virais-oficiais.json` | `npm run virais -- prepare/check/import` | sem nome/@ de criador (validador); GMV com origem/data; bucket privado |

## 6. Auditoria

`admin_audit_log` (só leitura/gravação pelo banco; a equipe não altera — teste): `scale.list`, `scale.detail`,
`scale.detail.team`, `support.read`, `support.export`, papéis (`admin:role`).

## 7. Pendências

- Aprovar a matriz de permissões (docs/SCALE_SEGURANCA.md §2).
- Ações de escrita da equipe sobre a jornada (ex.: replanejar por ela, mover de grupo) não foram implementadas: só CLI
  para o grupo controlado (`scale_rollout`) — ver docs/SCALE_HOMOLOGACAO.md.
