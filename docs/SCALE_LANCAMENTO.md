# MVF SCALE — Plano de lançamento (Etapa 06, Marco 06.6)

**Situação: PLANO. Nada foi lançado.** Só começa depois da homologação aprovada (`SCALE_HOMOLOGACAO.md` §9 preenchida)
e da autorização expressa do operador. Cada passo 🔒 é um portão separado.

## 1. Condições para começar (todas)

- [ ] Homologação H1–H19 com evidência e sem falha aberta; mobile físico registrado.
- [ ] Aprovações em `src/config/scale-lancamento.ts` = `aprovado` (decisão registrada em `docs/DECISOES.md`).
      Situação em 09/12/2026: `firstAccessVideos` ✅ (D166); `methodology` ✅ (D174); `legacyTransition` ✅ (D175: `manter`).
- [ ] Aviso de dados (A6): proposta `proposta-2026-12-09-v4` (D177; matriz para o jurídico em `PRIVACIDADE_MATRIZ.md`) ⏳ → `PRIVACY_NOTICE.status: "aprovado"`.
      O preflight e o portão exigem as quatro.
- [ ] Decisões A1–A4, A8 confirmadas (ou mantidos os padrões registrados em `MVF_SCALE_IMPLEMENTACAO.md`).
- [ ] Aulas ligadas ou pendência aceita (11 referências), prints (39) ou pendência aceita, PostIQ (link ou sem botão).
- [x] Guias da Nina para as telas SCALE escritos (13, D173; revisados para `manter`, D175) + `docs-stamp`. Falta: aprovação do operador e importação (§6).
- [x] Porta de entrada: aluna nova vai direto ao `/primeiro-acesso` (D170).
- [ ] `npm test`, `npm run lint`, `npm run build` verdes no commit que vai para produção.

## 2. Passo a passo (17)

| # | Passo | Como | Reversão |
|---|---|---|---|
| 1 | Congelar o commit | tag do commit homologado; nada novo entra sem nova homologação | — |
| 2 | Backup | Supabase de produção: confirmar backup diário/PITR do plano; anotar o horário | — |
| 3 | 🔒 Conferir o banco de produção | `nina_estado_somente_leitura.sql` e `scale_estado_somente_leitura.sql` (leitura) | — |
| 4 | 🔒 Migration complemento da Nina (se faltar) | SQL Editor ou CLI (ver HOMOLOGACAO §3) | idempotente; sem perda |
| 5 | 🔒 Migration SCALE em produção | SQL Editor com `20261208120000` + `migration repair`, ou `db push` se tudo autorizado | tabelas novas e vazias; ficam sem uso se desligar |
| 6 | Verificar produção | `scale_estado_somente_leitura.sql`: versão 1, RLS, 0 políticas, grants corretos; schema `private` não exposto | — |
| 7 | 🔒 Papéis da equipe | `admin-role grant … --execute` (só quem precisa; matriz aprovada) | `admin-role revoke` |
| 8 | 🔒 Variáveis da Vercel (produção) | tabela §4 com `MVF_SCALE_MODE=desligado` primeiro | voltar valores |
| 9 | Preflight | `node --env-file=<arquivo de produção> scripts/preflight.ts --target producao` (sem imprimir valores) | — |
| 10 | 🔒 Deploy com SCALE **desligado** | deploy do commit congelado; alunas não veem mudança | redeploy do anterior |
| 11 | Fumaça com SCALE desligado | login, Início, Plano antigo, Nina, Kiwify (webhook de teste sem cobrança) | — |
| 12 | 🔒 Grupo piloto | `scale-rollout add --cohort lancamento --execute` para contas da equipe e poucas alunas convidadas | `scale-rollout remove` |
| 13 | 🔒 Ligar `MVF_SCALE_MODE=lancamento` | Vercel + redeploy; só o grupo entra (`MVF_SCALE_ROLLOUT` vazio) | `MVF_SCALE_MODE=desligado` |
| 14 | Acompanhar 48–72 h | Gestão real (alunas/situação), `admin_audit_log`, logs da Vercel (sem dados pessoais), Nina | passo 13 |
| 15 | Ampliar o grupo | mais contas por CLI, em ondas | `remove` por conta |
| 16 | 🔒 Abrir para todas (opcional) | `MVF_SCALE_ROLLOUT=todas`; alunas antigas continuam no plano anterior (`MVF_SCALE_LEGACY=manter`, D175) | apagar `MVF_SCALE_ROLLOUT` |
| 17 | 🔒 Convite às alunas antigas (NÃO previsto; D175 = manter) | exige nova decisão: `SCALE_LEGACY_DECISION="convite"` no Git + `MVF_SCALE_LEGACY=convite` | voltar a `manter` |

## 3. Reversão (sem migration destrutiva)

- **Desligar para todas:** `MVF_SCALE_MODE=desligado` (ou apagar) + redeploy → o portão devolve todas ao fluxo atual;
  o menu “Plano” volta a `/meu-plano`. Nenhum dado é apagado.
- **Desligar uma conta:** `scale-rollout remove --email … --execute` (marca `enabled=false`, auditado).
- **Código:** redeploy do deploy anterior na Vercel (“Promote”/“Instant Rollback”). A migration SCALE só ADICIONA tabelas
  e funções: o código anterior ignora tudo isso.
- **Banco:** nunca `drop` em produção como reversão. Se for preciso cortar o acesso do servidor, revogar o `execute` das
  funções `scale_*` (proposta de migration revisada antes), mantendo os dados.
- **Gestão real:** `MVF_GESTAO_MODE` vazio → `/gestao` some (404) sem afetar alunas.

## 4. Variáveis (nomes reais; valores nunca no Git nem no chat)

| Variável | Onde | Desenvolvimento | Homologação | Produção |
|---|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | público | opcional | projeto homolog | projeto produção |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | público | opcional | publicável homolog | publicável produção |
| `SUPABASE_SERVICE_ROLE_KEY` | **servidor** | opcional | obrigatória | obrigatória |
| `APP_BASE_URL` | servidor | `http://localhost:3000` | https homolog | https produção |
| `MVF_SCALE_MODE` | servidor | vazio (memória com demo) | `homologacao` | `desligado` → `lancamento` (passo 13) |
| `MVF_SCALE_LEGACY` | servidor | vazio | `manter` | `manter` (D175; o preflight acusa erro se divergir da decisão) |
| `MVF_SCALE_ROLLOUT` | servidor | vazio | vazio | vazio (→ `todas` no passo 16) |
| `MVF_GESTAO_MODE` | servidor | vazio | `real` | `real` |
| `MVF_DEMO_MODE` / `MVF_ADMIN_DEMO` / `MVF_TRIAGEM_OFICIAL` | servidor | `true` quando precisar | vazio | vazio |
| `MVF_SUPPORT_*`, `DEEPSEEK_*` | servidor | `CONFIGURACAO_NINA.md` | idem | idem |
| `KIWIFY_*` | servidor | `KIWIFY.md` | idem | idem |
| `MVF_SUPPORT_CONTACT_URL` | servidor | — | `https://wa.me/5548998138056` | `https://wa.me/5548998138056` (igual a `COMPANY.supportChannel`, D175) |
| `MVF_PREVIEW_MODULES` | servidor | — | conforme SETUP_REAL_04 | vazio |

O preflight (`src/lib/config/preflight.ts`) acusa: modo desconhecido, `lancamento` com aprovação pendente, SCALE sem
chave de serviço, Gestão real junto com o painel demonstrativo, demo ligado fora do desenvolvimento, `MVF_SCALE_LEGACY`
diferente da decisão A7 versionada e `MVF_SUPPORT_CONTACT_URL` diferente do canal oficial.

## 5. Checklist do dia

- [ ] Operador presente e autorização registrada para cada 🔒.
- [ ] Ref do Supabase de produção conferido na URL (não pelo nome do arquivo).
- [ ] Backup anotado (passo 2).
- [ ] Preflight sem erro (passo 9).
- [ ] Fumaça do passo 11 OK antes de ligar.
- [ ] Equipe de suporte avisada; Nina com o guia novo publicado.
- [ ] Plano de reversão (§3) aberto e com quem pode executar.

## 6. Nina: importar só os guias necessários na base real (🔒)

Depois de aprovar os textos (trocar `"status": "rascunho"` por `"aprovado"` nos 13 guias `app-scale-*` de
`src/content/nina/aplicativo.json`), rodar `npm test`, fazer o deploy e então, com o ambiente de produção carregado
(o nome do arquivo não prova o banco: confira o ref que o comando imprime):

```bash
mkdir -p ~/mvf-vazia   # pasta vazia FORA do repositório: só os guias do app entram
node --env-file=<arquivo de produção> --disable-warning=MODULE_TYPELESS_PACKAGE_JSON scripts/support-knowledge.ts \
  push ~/mvf-vazia --app --only app-scale-primeiro-acesso,app-scale-perguntas,app-scale-editar-respostas,app-scale-plano,app-scale-conta-perfil,app-scale-crescimento,app-scale-tiktok-shop,app-scale-produtos,app-scale-conteudo-rotina,app-scale-meta-nivel,app-scale-protecao-diagnostico,app-scale-inicio,app-scale-convite-plano-anterior
# prévia: deve listar 13 “novo” e “! 13 documento(s) passariam a APROVADO”. Nada é gravado.
# mesmo comando + --execute  → grava só esses 13 (o resto da base, inclusive as transcrições, fica intocado)
```

Os guias antigos não precisam ser reenviados: o filtro por jornada é feito no código (D173).
