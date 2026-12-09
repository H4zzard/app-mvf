# MVF SCALE — Homologação (Etapa 06, Marco 06.6)

**Situação: PREPARADO, NÃO EXECUTADO.** Nada aqui foi rodado contra um banco remoto, a Vercel ou a Kiwify. Cada passo
marcado 🔒 é um **portão**: só com autorização expressa do operador, uma operação por vez, com a evidência anotada na
§9. “PASSOU” só vale com o ambiente certo confirmado (o nome do arquivo `.env.*` **não** prova qual é o banco: confira o
*project ref* na URL do painel do Supabase).

Documentos de apoio: `SCALE_PERSISTENCIA.md` (dados), `SCALE_SEGURANCA.md` (acesso), `SCALE_GESTAO.md` (equipe),
`SCALE_INTEGRACOES.md` (conteúdo), `SCALE_LANCAMENTO.md` (depois da homologação), `SETUP_REAL_04.md` (base).

## 1. O que a homologação liga (e o que continua desligado)

| Liga | Continua desligado |
|---|---|
| Triagem, plano e progresso **persistidos** no Supabase para contas do grupo `homologacao` | Qualquer aluna fora do grupo (o portão falha fechado) |
| Gestão real (`/gestao` com alunas SCALE e atendimentos da Nina) para a equipe com papel | Painel demonstrativo (`MVF_ADMIN_DEMO`) e modo demo |
| Aviso “Homologação” com as aprovações pendentes (só para o grupo) | Modo `lancamento` (exige as três aprovações de `src/config/scale-lancamento.ts`) |
| | Convite às alunas antigas (`MVF_SCALE_LEGACY=manter`) |

## 2. Pré-requisitos (antes de qualquer portão)

1. Projeto Supabase de **homologação** separado do de produção (ref anotado; nunca copiar chaves entre ambientes).
2. Ambiente Vercel de homologação (Preview com branch própria ou projeto separado) apontando para esse Supabase.
3. Local: `npm test`, `npm run lint`, `npm run build` verdes neste commit; `git status` limpo (deploy só de commit).
4. Contas de teste **fictícias** (e-mails de teste do operador, nunca de alunas) — ver §7.
5. Migrations que JÁ estão no banco publicado: `20261121120000`, `20261126120000` (versão anterior) e — conferir —
   `20261127120000`. Verificar com `supabase/checks/nina_estado_somente_leitura.sql` (somente leitura).

## 3. Migrations — ordem e decisão (🔒 uma por vez)

| # | Migration | Necessária para | Decisão |
|---|---|---|---|
| 1 | `20261127120000_nina_2_complemento.sql` | chat real da Nina | aplicar se o check §2.5 disser que falta |
| 2 | `20261208120000_scale_persistencia.sql` | **MVF SCALE persistido e Gestão real de alunas** | 🔒 aplicar na homologação |
| 3 | `20261127150000_nina_historico_privado.sql` | TXT só equipe, leitura por coluna | decisão separada (ATIVACAO_NINA.md) |
| 4 | `20261129120000_plano_so_por_funcao.sql` | endurecer o plano antigo | decisão separada (SCALE_SEGURANCA.md §5) |
| 5 | `20261210120000_scale_reinicio_triagem.sql` | “Reiniciar triagem” de contas de teste (D178) | 🔒 depois da 2; ver `ATUALIZACAO_E_REINICIO.md` §3 |

- A SCALE **não depende** de 3 e 4: teste `scale.test.ts › ordem de aplicação na homologação` aplica a SCALE só sobre
  1 (+ base) e depois as propostas, e reaplica tudo (idempotente).
- ⚠️ `supabase db push` empurra **todas** as migrations locais pendentes (inclusive 3 e 4). Se só a SCALE estiver
  autorizada, use o **SQL Editor** com o arquivo da SCALE e depois registre:
  `supabase migration repair --status applied 20261208120000`.
- Com a CLI (somente se 1–4 estiverem todas autorizadas):
  ```bash
  supabase login
  supabase link --project-ref <REF_DA_HOMOLOGACAO>
  supabase migration list            # leitura: o que já está aplicado
  supabase db push --dry-run         # mostra o plano, não aplica
  supabase db push                   # 🔒
  ```

## 4. Supabase — passos e verificação

1. 🔒 Aplicar a migration (§3).
2. **API → Exposed schemas:** só `public` (e `graphql_public` se já estiver). **Nunca expor `private`**: as funções
   auxiliares de RLS (`has_staff_role`, `is_support_staff`) recebem um `uuid` e só são seguras porque o schema não
   está na API.
3. **Auth:** cadastro público desligado; e-mail habilitado; URLs de redirecionamento só do domínio de homologação.
4. **Verificar (somente leitura):** SQL Editor → colar `supabase/checks/scale_estado_somente_leitura.sql` → Run.

| Item | Esperado |
|---|---|
| versão do esquema SCALE | `1` |
| tabelas scale_* | `scale_plan_history, scale_records, scale_rollout, scale_team_answers, scale_triage` |
| RLS ligada | `true` |
| políticas nas scale_* | `0` (só o servidor acessa) |
| tabelas legíveis por anon/authenticated | `nenhuma` |
| funções executáveis por anon | `nenhuma` |
| funções executáveis por authenticated | só `scale_admin_detail`, `scale_admin_list`, `private.has_staff_role` |
| SECURITY DEFINER sem search_path | `nenhuma` |

## 5. Vercel (homologação) — variáveis (🔒 só o operador altera)

Valores nunca no chat nem no Git. Nomes e valores esperados:

| Variável | Homologação | Observação |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | do projeto de homologação | publicável apenas |
| `SUPABASE_SERVICE_ROLE_KEY` | do projeto de homologação | **só servidor**; obrigatória com SCALE ligado |
| `APP_BASE_URL` | https da homologação | |
| `MVF_SCALE_MODE` | `homologacao` | vazio/`desligado` = ninguém entra |
| `MVF_SCALE_LEGACY` | `manter` | `convite` só com nova decisão (D175 = manter) |
| `MVF_SCALE_ROLLOUT` | vazio | `todas` só tem efeito em `lancamento` |
| `MVF_GESTAO_MODE` | `real` | nunca junto com `MVF_ADMIN_DEMO` |
| `MVF_DEMO_MODE`, `MVF_ADMIN_DEMO`, `MVF_TRIAGEM_OFICIAL` | vazio | o preflight acusa erro fora do desenvolvimento |
| Kiwify, Nina | como em `SETUP_REAL_04.md` / `CONFIGURACAO_NINA.md` | sem mudança nesta etapa |

Conferência local, sem imprimir valores: `node --env-file=.env.homolog scripts/preflight.ts --target homologacao`
(🔒 abrir/editar `.env.homolog` exige autorização; `--remote` faz leituras públicas no Supabase — também portão).

## 6. Grupo controlado e equipe (🔒 CLIs, dry-run por padrão, auditadas)

```bash
# Equipe (papéis lidos do banco; ver matriz em SCALE_SEGURANCA.md §2)
node --env-file=.env.homolog scripts/admin-role.ts grant --email <equipe> --role admin   --actor "<operador>"            # prévia
node --env-file=.env.homolog scripts/admin-role.ts grant --email <equipe> --role admin   --actor "<operador>" --execute
node --env-file=.env.homolog scripts/admin-role.ts grant --email <equipe> --role support --actor "<operador>" --execute
# Contas de teste no grupo de homologação (precisam existir e ter acesso ativo)
node --env-file=.env.homolog scripts/scale-rollout.ts add    --email <teste> --cohort homologacao --actor "<operador>"   # prévia
node --env-file=.env.homolog scripts/scale-rollout.ts add    --email <teste> --cohort homologacao --actor "<operador>" --execute
node --env-file=.env.homolog scripts/scale-rollout.ts list
node --env-file=.env.homolog scripts/scale-rollout.ts remove --email <teste> --actor "<operador>" --execute   # desliga, não apaga
```

## 7. Plano de testes com várias contas (manual, na homologação)

Contas fictícias: **A** compradora nova no grupo · **B** compradora nova fora do grupo · **C** compradora antiga com
plano antigo, no grupo · **D** sem compra · **E** compradora no grupo que será revogada · **S** suporte · **X** expert
· **M** admin. Dois aparelhos para A (A1 celular, A2 computador).

| # | Conta | Passos | Esperado |
|---|---|---|---|
| H1 | A1 | entrar → `/primeiro-acesso` → responder até a metade → fechar a aba | “Respostas salvas na sua conta”; nada no localStorage |
| H2 | A2 | entrar no outro aparelho | retoma do mesmo ponto (cursor e respostas) |
| H3 | A1+A2 | editar a mesma resposta nos dois ao mesmo tempo | um salva; o outro vê o aviso de conflito e recarrega a versão nova (nada some em silêncio) |
| H4 | A | concluir, aceitar o aviso de dados, gerar o plano | plano aparece; Início mostra a próxima ação; Gestão mostra “entregue” |
| H5 | A | “Já fiz” em 3 tarefas → recarregar → outro aparelho | mesmo progresso nos dois; hora é a do servidor |
| H6 | A | editar resposta que muda o plano (ex.: trava) e gerar de novo | conclusões preservadas; histórico ganha nova linha |
| H7 | A | B28 pelo “Já fiz” genérico (forjando a chamada) | recusado; só `confirmProtection` conclui |
| H8 | A | derrubar a rede no meio de um salvamento | erro visível com “Tentar de novo”; nunca “salvo” falso; nada em memória fingindo |
| H9 | B | entrar | fluxo atual de sempre (SCALE desligado: fora do grupo) |
| H10 | C | entrar | plano antigo preservado (transição `manter`) |
| H11 | D | abrir `/primeiro-acesso` e `/meu-plano/scale` | sem acesso (tela de acesso indisponível) |
| H12 | E | com o plano aberto, revogar a compra (reembolso de teste **sem cobrança**, ou CLI) → clicar “Já fiz” | ação recusada no servidor; nada gravado |
| H13 | A | tentar ler dados de B (trocar IDs em chamadas, `/gestao/alunas/<id>`) | negado (sem papel) |
| H14 | S | `/gestao/alunas` → detalhe de A → `?equipe=1` | lista e detalhe sim; dados da equipe (perguntas 3–6) **negados** |
| H15 | X | `/gestao/alunas`, `/gestao/atendimentos` | alunas sim; atendimentos **negados** (expert não tem `support:history`) |
| H16 | M | detalhe de A com “Mostrar dados para a equipe” | aparece; `admin_audit_log` ganha `scale.detail.team` |
| H17 | M | conferir `admin_audit_log` (SQL Editor, leitura) | `scale.list`, `scale.detail`, `support.read` com autor e hora |
| H18 | qualquer | `/gestao/cursos` etc. no modo real | 404 (ferramentas demonstrativas não existem fora do dev) |
| H19 | — | rodar `scale_estado_somente_leitura.sql` de novo | contagens coerentes com os testes; nada exposto |

Mobile (aparelhos físicos, a registrar — **não testado nesta entrega**): iPhone Safari e Android Chrome em 360–430 px;
teclado não cobre o botão Continuar; vídeos do primeiro acesso sem autoplay; toque ≥ 44 px; sem rolagem horizontal;
voltar do sistema não perde respostas; troca de app e retorno mantém o salvamento.

## 8. Saída da homologação

Desligar sem apagar nada: `MVF_SCALE_MODE` vazio (todos voltam ao fluxo atual) ou `scale-rollout remove` por conta. Os
dados gravados ficam (RLS sem política; só o servidor lê). Nenhuma migration de rollback destrutiva.

## 9. Matriz de evidências (preencher na execução)

| Passo | Ambiente (ref) | Quem autorizou | Data | Resultado |
|---|---|---|---|---|
| §3 migration SCALE | | | | NÃO EXECUTADO |
| §4 checks | | | | NÃO EXECUTADO |
| §5 variáveis Vercel | | | | NÃO EXECUTADO |
| §6 papéis e grupo | | | | NÃO EXECUTADO |
| §7 H1–H19 | | | | NÃO EXECUTADO |
| Mobile físico | | | | NÃO EXECUTADO |
