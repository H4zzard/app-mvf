# Redesign da Dani — preparação da publicação (etapa 06, D189)

**Situação: PREPARADO, NÃO EXECUTADO.** Nada foi aplicado em banco remoto, nada foi configurado na Vercel, nenhum
commit/push/deploy. Cada passo 🔒 exige autorização expressa do operador, uma operação por vez. O nome de um arquivo
`.env.*` não prova qual é o banco: o projeto Supabase usado pela **Vercel Production** precisa ser confirmado pelo
operador (ref na URL do painel) antes de qualquer migration definitiva. Este documento não presume que `.env.homolog`
aponta para produção.

## 1. Migrations

### 1.1 Lista completa (ordem de aplicação = ordem do nome do arquivo)

| # | Arquivo | Finalidade | Depende de | Situação remota (fonte) |
|---|---|---|---|---|
| 1 | `20261121120000_mvf_acesso_e_persistencia.sql` | Base: acesso Kiwify/manual, papéis, perfis, plano antigo, auditoria | — | **Confirmada no banco publicado** (`SCALE_HOMOLOGACAO.md` §2.5; `ATIVACAO_NINA.md`) |
| 2 | `20261126120000_suporte_ia.sql` | Nina (conversas, base) | 1 | **Banco publicado tem a versão ANTERIOR** deste arquivo (`ATIVACAO_NINA.md`; CLAUDE.md) |
| 3 | `20261127120000_nina_2_complemento.sql` | Complemento da Nina 2.0 (`close_reason`, `actions`) | 2 | Registrada como **não aplicada** (`ATIVACAO_NINA.md`); `SCALE_HOMOLOGACAO.md` §2.5 diz “conferir” → **desconhecida** até rodar `nina_estado_somente_leitura.sql` |
| 4 | `20261127150000_nina_historico_privado.sql` | Histórico da Nina só para a equipe | 2, 3 | **Não aplicada** (proposta; `ATIVACAO_NINA.md`) |
| 5 | `20261129120000_plano_so_por_funcao.sql` | Endurecer o plano antigo (escrita só por função) | 1 | **Desconhecida** (proposta; decisão separada em `SCALE_SEGURANCA.md` §5) |
| 6 | `20261208120000_scale_persistencia.sql` | MVF SCALE persistido, portão `scale_rollout`, Gestão real | 1 | Proposta local, **não aplicada** (CLAUDE.md) |
| 7 | `20261210120000_scale_reinicio_triagem.sql` | “Reiniciar triagem” de contas de teste (D178) | 6 | Proposta local, **não aplicada** (D178) |
| 8 | `20261211120000_gestao_contas_autorizadas.sql` | Gestão lista TODAS as contas autorizadas (D182) | 1, 6, 7 | Proposta local, **não aplicada** (D182) |
| 9 | `20261212120000_aulas_progresso.sql` | Progresso das aulas do R2 (D183) | 1 | Proposta local, **não aplicada** (D183) |
| 10 | `20261213120000_jornada_dani.sql` | Jornada da Dani: quiz, geração, vídeos, apresentação; Q3–Q6/Q22 em tabela separada (D185) | 1 | Proposta local, **não aplicada** |
| 11 | `20261214120000_jornada_dani_progresso.sql` | Progresso do mapa (feito, depois, Cheguei a 1.000, histórico) (D186) | 10 | Proposta local, **não aplicada** |
| 12 | `20261215120000_jornada_dani_ferramentas.sql` | Ferramentas do Anexo A, Mudei de fase, versão 3 (D188) | 10, 11 | Proposta local, **não aplicada** |
| 13 | `20261216120000_jornada_dani_gestao.sql` | Gestão lê a jornada nova (auditado; comerciais só admin) (D189) | 6, 8, 10–12 | Proposta local, **não aplicada** |

Todas são incrementais (só criam/substituem funções e acrescentam tabelas/colunas); nenhuma apaga dado existente; não há
script de reversão (a reversão é desligar o portão — §4). Todas são testadas localmente em PGlite (`supabase/tests/`).

### 1.2 O que cada funcionalidade exige

| Funcionalidade | Migrations |
|---|---|
| App atual (login, acesso, plano antigo) | 1 (já aplicada) |
| Chat real da Nina | 2 (versão atual) + 3, e 4 antes de ligar para alunas (`ATIVACAO_NINA.md`) |
| MVF SCALE persistido / Gestão real | 6 (+7 para o reinício de teste, +8 para a lista completa) |
| Progresso das aulas do R2 | 9 |
| Jornada da Dani persistida (`/jornada`) | 6 (portão SCALE) + 10 + 11 + 12 — o app só liga com `dani_schema_version() = 3` |
| Gestão lendo a jornada da Dani | 13 (sem ela a tela avisa “migration não aplicada”) |

### 1.3 Como aplicar (🔒, uma por vez)

- ⚠️ `supabase db push` empurra **todas** as pendentes (inclusive 4 e 5, que têm decisão própria). **Não usar.**
- Por arquivo, no SQL Editor do projeto confirmado, na ordem da tabela, depois registrar:
  `supabase migration repair --status applied <versão>` (só leitura da lista antes: `supabase migration list`).
- **Antes e depois** de cada grupo, rodar as verificações SOMENTE LEITURA (um SELECT cada, nenhum dado de aluna):
  - `supabase/checks/nina_estado_somente_leitura.sql` (2–4)
  - `supabase/checks/scale_estado_somente_leitura.sql` (6–7)
  - `supabase/checks/aulas_estado_somente_leitura.sql` (9)
  - `supabase/checks/jornada_dani_estado_somente_leitura.sql` (8, 10–13) — nova nesta etapa, testada antes/durante/depois
- Expor na API só o schema `public` (nunca `private`).

## 2. Variáveis da Vercel

**Nada abaixo foi conferido na Vercel** (sem acesso). A coluna “hoje” só repete o que os documentos registram; conferir
com `npm run preflight -- --target producao` no ambiente certo (o preflight nunca imprime valores).

| Variável | Uso | Valores permitidos | Validação controlada | Lançamento | Nova nesta reformulação? |
|---|---|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | cliente Supabase | URL https / chave pública | projeto confirmado | idem | não |
| `SUPABASE_SERVICE_ROLE_KEY` | servidor (SCALE, jornada, Nina) — secreta | chave | obrigatória | obrigatória | não |
| `APP_BASE_URL` | links de e-mail | https do domínio | domínio da validação | domínio oficial | não |
| `KIWIFY_WEBHOOK_TOKEN` (+`_PREVIOUS`), `KIWIFY_ALLOWED_PRODUCT_IDS`, `KIWIFY_CLIENT_ID/SECRET/ACCOUNT_ID` | compras — secretas | conforme `KIWIFY.md` | inalteradas | inalteradas | não |
| `MVF_SCALE_MODE` | portão SCALE **e da jornada da Dani** | `desligado` \| `homologacao` \| `lancamento` | `homologacao` (só o grupo `scale_rollout`) | ver §3 | não |
| `MVF_SCALE_ROLLOUT` | abrir para todas | vazio \| `todas` | vazio | vazio (abrir é decisão) | não |
| `MVF_SCALE_LEGACY` | alunas antigas | `manter` \| `convite` | `manter` | `manter` (D175) | não |
| `MVF_GESTAO_MODE` | Gestão real | vazio \| `real` | `real` | `real` | não |
| `MVF_AULAS_MODE` | aulas do R2 (inclui V2/V3 das boas-vindas) | `desligado` \| `equipe` \| `liberado` | `equipe` ou `liberado` | `liberado` | não (D183) |
| `R2_ACCOUNT_ID`, `R2_ENDPOINT`, `R2_BUCKET_NAME`, `R2_READ_ACCESS_KEY_ID`, `R2_READ_SECRET_ACCESS_KEY` | leitura do R2 — secretas | credencial de LEITURA | obrigatórias com aulas ligadas | idem | não (D183) |
| `MVF_SUPPORT_*`, `DEEPSEEK_*` | Nina | `CONFIGURACAO_NINA.md` | conforme ativação da Nina | idem | não |
| `MVF_SUPPORT_CONTACT_URL` | canal oficial | `https://wa.me/5548998138056` | idem | idem | não |
| `MVF_PREVIEW_MODULES` | prévia de módulos | vazio \| `all` \| e-mails | conforme teste | vazio | não |
| **Nunca em produção** | `MVF_DEMO_MODE`, `MVF_ADMIN_DEMO`, `MVF_TRIAGEM_OFICIAL`, `MVF_AULAS_DEMO_REAIS`, `R2_UPLOAD_*`, `NEXT_PUBLIC_*` com segredo | — | vazias | vazias | — |

**A jornada da Dani não tem variável própria.** Ela usa o portão SCALE e, a mais, exige a migration na versão 3 e, no
modo `lancamento`, o aviso de uso de dados da jornada aprovado (`DANI_PRIVACY_NOTICE` em `src/config/jornada-dani.ts`;
o preflight avisa `DANI_PRIVACY_NOTICE` enquanto estiver pendente). Não há modo demonstrativo em produção: a prévia
`?perfil=`/`?card=` e o modo memória só existem com `NODE_ENV=development`.

## 3. Ordem de publicação

1. 🔒 Operador confirma o projeto Supabase da Vercel Production (ref) e autoriza commit + push desta entrega.
2. 🔒 Deploy com tudo como está hoje (`MVF_SCALE_MODE` desligado ou ausente). Efeito para alunas reais: só o visual
   escuro e as 5 abas (D184). `/jornada` responde 404 (falha fechada). Nada muda na entrada.
3. 🔒 Verificações somente leitura (§1.3) no banco confirmado.
4. 🔒 Migrations na ordem da §1.1, só as autorizadas, uma por vez, com a verificação antes/depois.
5. 🔒 Validação controlada: `MVF_SCALE_MODE=homologacao`, contas de teste no grupo (`npm run scale:rollout`, dry-run
   primeiro), `MVF_AULAS_MODE=equipe`, `MVF_GESTAO_MODE=real`. As contas do grupo acessam `/jornada` pelo endereço
   (a porta de entrada não muda). Checklist da §5.
6. **Bloqueado até as pendências da Dani/equipe**: V1 sem vídeo e canal da apresentação indefinido impedem concluir as
   boas-vindas → o mapa real não abre para ninguém (por desenho, nunca simulado).
7. 🔒 Lançamento (`lancamento`) só com: aprovações SCALE + aviso v5, aviso da jornada da Dani aprovado, V1 e canal
   definidos, decisão de transição das alunas (como a jornada nova vira porta de entrada) — **nenhuma dessas foi tomada**.

## 4. Rollback

- **Desligar a jornada nova e o SCALE para todas:** `MVF_SCALE_MODE=desligado` (ou apagar) + redeploy → `/jornada`
  404 e todas voltam ao fluxo atual. Nada é apagado; o que foi gravado fica no banco.
- **Só a jornada da Dani no lançamento:** manter/voltar `DANI_PRIVACY_NOTICE.status = "aguardando_aprovacao"` (commit)
  → `/jornada` 404 no modo `lancamento`, o SCALE continua.
- **Gestão real:** `MVF_GESTAO_MODE` vazio → `/gestao` 404, sem afetar alunas.
- **Aulas:** `MVF_AULAS_MODE=desligado` → “Em breve”; o bucket nunca é tocado.
- **Código:** Vercel “Instant Rollback” para o deploy anterior. As migrations são aditivas: código antigo ignora as
  tabelas/funções novas. Não há reversão de migration (não apagar tabelas com dados de alunas).
- **Visual (D184):** só pelo rollback de código (não existe tema claro nem alternador, por decisão).

## 5. Checklist de validação em produção (com conta real do grupo — nunca afirmar sem fazer)

- [ ] Login por link mágico; `/auth/confirm` só valida no POST; sessão persiste; sair funciona.
- [ ] Compradora Kiwify, conta manual e equipe entram; conta revogada/reembolsada cai em `/acesso-indisponivel`.
- [ ] 5 abas (Início, Plano, Aulas, Estúdio IA, Perfil); Produtos e Tribo pelo Perfil; tudo escuro com o celular em modo claro.
- [ ] Aluna antiga fora do grupo: nada mudou além do visual (mesmo plano, mesmo progresso).
- [ ] Conta do grupo: `/jornada` mostra o quiz; respostas sobrevivem a recarregar e a outro aparelho; Q3–Q6/Q22 só na Gestão (admin).
- [ ] Geração: 100% só com confirmação do servidor; erro → “Tentar de novo” sem perder respostas.
- [ ] V2/V3 tocam do R2; “Assistido” só no fim real; V1 mostra “Vídeo ainda não disponível”; sem “Pular”.
- [ ] Apresentação: rascunho salvo; nada “publicado” enquanto não houver canal.
- [ ] Gestão: a conta de teste aparece; detalhe mostra “Jornada da Dani (nova)” separada do SCALE; comerciais só admin com pedido; auditoria registrada.
- [ ] Aulas: abre, toca, retoma, favorita, conclui; assistir não conclui tarefa do plano.
- [ ] PWA: instala, ícone da logo, fundo escuro; atualização não interrompe gravação; offline mostra a página própria.
- [ ] Nina: responde só com guias aprovados (os guias da jornada nova estão em rascunho e NÃO são usados).
- [ ] Testes em iPhone e Android FÍSICOS (até hoje só navegador de computador com emulação).
