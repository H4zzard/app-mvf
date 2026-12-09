# MVF SCALE — Persistência (Etapa 06, Marco 06.2)

Estado: **implementado e testado localmente** (PGlite + testes puros). **Nada aplicado no banco remoto.**
A migration `20261208120000_scale_persistencia.sql` é PROPOSTA LOCAL até autorização expressa.

## 1. Arquitetura (D162)

```
Navegador (scale-session.ts)                Servidor (Next)                         Banco (Supabase)
  rascunho/intenção  ──Server Action──▶  authorizeScaleAction()               scale_* (security definer,
  (nunca plano, data,                      = getClaims + my_access              search_path vazio,
   usuária ou entrada do motor)            + portão decideScaleGate             só service_role)
                                          parseDraft / parseCommand  ──rpc──▶  has_active_access + revisão
                                          motor (applyCommand, composeRecord)   RLS ligada, sem políticas
                                          hora do servidor                      nenhum privilégio p/ aluna
```

- **Quem escreve:** só o servidor. As regras do plano (B28 antes da venda, tarefa bloqueada, aplicabilidade,
  produto conhecido) existem só no motor TypeScript; uma RPC chamável pelo navegador as contornaria.
- **Quem lê:** também só o servidor. O navegador recebe apenas o estado da própria aluna (`ScaleBoot`).
- **Hora:** sempre do servidor (`new Date()` nas Actions). O `at` vindo do navegador é descartado (`parseCommand`).
- **Plano:** nunca gravado nem aceito do cliente. Grava-se a entrada validada (`plan_input`) e o plano é recalculado.
- **Sem fallback silencioso:** no modo servidor, falha → aviso visível + “Tentar de novo”. A memória só existe no
  modo `memoria` (desenvolvimento local), decidido pelo servidor.

## 2. Tabelas

| Tabela | Conteúdo | Quem acessa |
|---|---|---|
| `scale_triage` | rascunho/entrega da triagem (respostas exceto 3–6), estruturação da conta, vídeos, posição no fluxo (`cursor`), versão e hora do aviso de dados, estado da geração, `revision` | servidor |
| `scale_team_answers` | perguntas 3–6 (WhatsApp, ocupação, renda, objetivo) — separadas | servidor; equipe com permissão (Marco 06.4) |
| `scale_records` | plano ativo: `journey_id`, versões (motor, metodologia, triagem), `plan_input`, `progress`, `workspace`, `revision` | servidor |
| `scale_plan_history` | cada plano gerado (append-only) | servidor |
| `scale_rollout` | grupo controlado (homologação/lançamento gradual) | só CLI da equipe |

Todas: RLS ligada, **nenhuma política**, `revoke all` de `anon`/`authenticated`, `on delete cascade` com `auth.users`.
Limites de tamanho (`pg_column_size`) contra abuso.

## 3. Funções

| Função | Uso | Garantias |
|---|---|---|
| `scale_schema_version()` | o servidor confere antes de ligar | versão 1 |
| `scale_load(user)` | estado completo de UMA aluna | só service_role |
| `scale_save_draft(user, expected_revision, …)` | autosalvamento | matrícula ativa; revisão; 1ª gravação concorrente = conflito (sem sobrescrever); ciência do aviso nunca é apagada |
| `scale_set_generation(user, generation)` | “em andamento”/“falhou” | status validado |
| `scale_save_record(user, expected_revision, kind, …)` | plano novo (`plano`) ou progresso/espaço de trabalho (`estado`) | transação única: registro + histórico + triagem concluída; revisão; `estado` sem plano é recusado |
| `scale_admin_list(search, limit, offset)` | lista resumida para a Gestão (Marco 06.4) | sem respostas; curingas escapados; limite 100 |

Erros com nome estável: `not_authenticated`, `forbidden`, `revision_conflict` (40001), `invalid_payload`,
`record_missing`, `triage_missing`.

## 4. Concorrência e recuperação

- **Rascunho:** a tela informa a revisão lida. Conflito (outro aparelho) → o servidor devolve a versão mais nova, a
  tela mostra o aviso “Suas respostas foram atualizadas em outro aparelho…”. Nada é sobrescrito em silêncio.
- **Progresso/espaço de trabalho:** conflito → o servidor recarrega o estado mais novo e **reaplica a mesma
  intenção pelo motor** (até 3 vezes). Duas ações em aparelhos diferentes ficam as duas; se o motor não permitir mais a
  segunda, ela é recusada com o motivo. Depois de 3 conflitos: aviso, nada gravado.
- **Geração:** idempotente por `journeyId` (as mesmas respostas devolvem o plano salvo; nenhum histórico duplicado).
  O plano anterior vale até a transação confirmar. Falha → geração “falhou”, respostas preservadas, “Tentar de novo”.
  A tela “Gerando seu plano” mantém 6 s, 4 etapas, 95% de espera e 100% só com o plano salvo.
- **Recarregar / fechar / sair / outro aparelho:** o layout lê o estado gravado (`scaleShellState`) e entrega à sessão;
  a triagem reabre na mesma tela (`cursor`), a entregue reabre concluída.
- **Troca de conta na mesma aba:** a sessão é zerada (chave `owner`), nada da conta anterior aparece.
- **Replanejar:** progresso (por ID estável) e espaço de trabalho preservados (`composeRecord`); histórico acumula.

## 5. Pendente / respondido / não se aplica

- Pendente = pergunta aplicável sem resposta válida (`consolidate().pending`), recalculado no servidor na entrega.
- Não se aplica = pulada por condição; respostas guardadas que deixaram de se aplicar ficam no rascunho
  (`retainedDraft`) e **nunca** chegam ao motor.
- O rascunho guarda o que ela digitou; a entrega (`buildSubmission`) roda de novo NO SERVIDOR.

## 6. Alunas antigas (A7 — pendente)

`MVF_SCALE_LEGACY`: `manter` (decisão A7 aprovada, D175: quem tem plano antigo continua no fluxo antigo; aluna antiga = plano ativo ou questionário antigo concluído) ou `convite` (Início mostra
convite opcional; ao começar a triagem ela passa para o plano novo). Nada é migrado automaticamente; o plano antigo
continua intacto em `user_plan_snapshots`.

## 7. Arquivos

- Banco: `supabase/migrations/20261208120000_scale_persistencia.sql`; testes `supabase/tests/scale.test.ts` (34),
  `supabase/tests/scale-store.test.ts` (16).
- Puro: `src/lib/plano-scale/commands.ts` (comandos, validação de formato, ida e volta do rascunho),
  `db-store.ts` (adaptador sobre `rpc`), `activation.ts` (portão), `boot.ts` (estado inicial), `generation.ts`
  (`composeRecord`). Testes: `persistencia.test.ts` (15).
- Servidor: `src/lib/plano-scale/server.ts` (server-only), `src/app/(app)/meu-plano/scale/actions.ts`.
- Cliente: `scale-session.ts` (dois modos), `scale-presence.ts` (oferta do estado), `scale-boot-offer.tsx`,
  `sync-status.tsx`.

## 8. Migration — ficha

- **Finalidade:** persistência SCALE (acima). **Dependências:** `20261121120000` (has_active_access, profiles, auth.users).
- **Impacto:** só cria objetos; não altera nem apaga dados. Idempotente (`if not exists` / `create or replace`).
- **Aplicação (só com autorização):** ver `docs/SCALE_HOMOLOGACAO.md`.
- **Testes:** banco novo (PGlite aplica todas as migrations), reaplicação, permissões, isolamento, concorrência.
- **Verificação depois de aplicar:** `select public.scale_schema_version()` como service_role = 1; `pg_policies` sem
  linhas `scale_%`; privilégios de `authenticated` nas tabelas `scale_%` vazios.
- **Recuperação:** desligar `MVF_SCALE_MODE` volta ao fluxo atual sem tocar dados. Remover objetos exige backup e
  decisão (sem rollback destrutivo automático).
