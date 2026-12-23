# Gestão real de produção (D192)

Um único painel em `/gestao`, operado com `MVF_GESTAO_MODE=real` + Supabase. O layout visual é o do painel
demonstrativo (sidebar no desktop, menu em folha no celular), mas **nenhum perfil é simulado**: o menu e cada tela vêm do
papel real (`user_roles`), conferido no servidor (layout + tela + Server Action) e de novo no banco (funções definer
auditadas). O painel demonstrativo continua existindo SÓ no desenvolvimento (`MVF_DEMO_MODE=true MVF_ADMIN_DEMO=true`);
as áreas novas (Vídeos Virais, Jornada da Dani, Lives, Banners, Comunidade, Auditoria) não existem na demo (404).

## 1. Áreas e permissões

Fonte única do menu: `src/lib/admin/gestao-nav.ts` (`GESTAO_NAV`). Permissões: `src/lib/auth/permissions.ts`.

| Área | Rota | Permissão | Quem |
|---|---|---|---|
| Visão geral | `/gestao` | `admin:access` | toda a equipe |
| Alunas | `/gestao/alunas` | `students:read` | admin, suporte, expert (perguntas 3–6 só `students:sensitive`; reinícios só admin) |
| Cursos e aulas | `/gestao/cursos` | `content:edit` | admin, expert |
| Produtos NUMI | `/gestao/produtos` | `content:edit` | admin, expert |
| Vídeos Virais | `/gestao/virais` | `content:edit` | admin, expert |
| Roteiros e presets | `/gestao/roteiros` | `content:edit` | admin, expert |
| Jornada da Dani | `/gestao/jornada` | `content:edit` | admin, expert (histórico SCALE em `/gestao/metodologia`) |
| Revisar e publicar | `/gestao/alteracoes` | `content:edit` | admin, expert |
| Lives | `/gestao/lives` | `content:edit` | admin, expert |
| Banners (D199) | `/gestao/banners` | `content:publish` | só admin |
| Comunidade | `/gestao/comunidade` | `community:moderate` | admin, moderação |
| Atendimentos da Nina | `/gestao/atendimentos` | `support:history` | admin, suporte |
| Auditoria | `/gestao/auditoria` | `audit:read` | só admin |

**Publicar, despublicar e importar a base = só admin** (`content:publish`). O expert edita, salva rascunho, restaura
versões e descarta rascunhos; a publicação fica na fila “Revisar e publicar”.

## 2. Camada de conteúdo (migration `20261218120000_gestao_conteudo.sql`)

- Tabelas `content_items` (um registro por item: `kind` + `item_id`, estado, versão publicada, rascunho, último erro,
  revisão) e `content_versions` (histórico imutável: base, rascunho, descartar, publicar, despublicar, restaurar,
  erro). RLS ligada e **nenhuma política**; tabelas revogadas de `anon`/`authenticated`. Tudo passa por funções
  `SECURITY DEFINER` com `search_path = ''` que conferem o papel via `auth.uid()` e gravam `admin_audit_log`.
- Tipos: `modulo`, `aula`, `midia` (aula → chave no bucket privado), `produto`, `viral`, `preset`, `live`, `dani` e
  `card` (D193, migration `20261219130000_gestao_conteudo_cards.sql`).
- Estados exibidos: Rascunho · Alteração pendente · Publicado · Despublicado · Erro de publicação.
- Concorrência: toda escrita leva a revisão conhecida; revisão velha é recusada (“outra pessoa alterou”).
- Restaurar uma versão vira **rascunho** (nunca publica sozinho).
- Descartar: item nunca publicado deixa de existir; item publicado só perde o rascunho. **Nada é apagado** do histórico,
  e nenhuma operação remove aula, produto, viral, preset ou progresso.
- “Importar base” (`gestao_content_seed`, só admin): copia o JSON do repositório para o banco com os mesmos IDs;
  idempotente; **nunca sobrescreve** o que a equipe já editou. Importar não muda o que as alunas veem.

### Como a aluna recebe o conteúdo (sobreposição)

`src/lib/gestao-conteudo/effective.ts` (puro) + `published.ts` (servidor): base do repositório → itens PUBLICADOS no
banco substituem pelo ID → item importado e despublicado some → item novo publicado entra. Rascunho nunca aparece.
Leitura com a SESSÃO da aluna (`content_published`, exige acesso ativo; nunca service role). Função ausente (migration
não aplicada) → só a base, como antes. Erro transitório → última sobreposição boa da instância. Catálogo inválido depois
da sobreposição → base (o painel recusa publicar algo que invalide o catálogo).

Ligações: Aulas (`effectiveOfficialCatalog`/`effectiveCatalogForViewer`; mídia por `effectiveAssets`), Produtos
(`ProductCatalogProvider` + `effectiveProductCatalog`), Vídeos Virais (`catalogFor`), Roteiros com IA
(`effectivePresetsForViewer`), Lives (`effectiveLivesForViewer` → `OfficialLives`).

## 3. Regras por área

- **Cursos e aulas**: base 78 aulas / 13 módulos com aula (D193: + Sistema MVF). IDs nunca mudam (campo bloqueado depois de criado). Capa só
  entre as imagens oficiais existentes. Vídeo = chave de um objeto que JÁ está no bucket privado `mvf-aulas`; o botão
  “Conferir no bucket” usa a credencial de LEITURA (GET assinado + Range), nunca envia, move ou apaga. Sem upload pelo
  painel (as chaves `R2_UPLOAD_*` nunca entram no app).
- **Produtos**: publicar exige os mesmos validadores do catálogo; publicar aprova a ficha (`aprovado`, origem oficial).
  Campo comercial vazio continua “A confirmar”. Despublicar não apaga a ficha nem quebra referências.
- **Vídeos Virais**: os 9 publicados entram pela base. Publicar exige autorização de uso, miniatura e origem/data do GMV
  (validador do catálogo). Envio de MP4 continua pelo CLI `npm run virais -- upload` (autorizado, bucket privado).
- **Presets**: os 13 originais mantêm ID, nome e estrutura (`BASE_PRESETS`); podem ganhar instruções da equipe e exemplo
  de estilo, ou ser despublicados. Presets NOVOS ganham ID novo. Só presets PUBLICADOS chegam à IA, sempre como dado
  delimitado (instrução da equipe ≠ texto da aluna; a aluna nunca altera instruções). Até 4 presets novos entre os 10.
- **Jornada da Dani**: inspetor SOMENTE LEITURA (quiz, perfis, caminhos, fases, 39 cards, prints, aulas, pendências),
  lido do mesmo código que monta os planos. Propostas de alteração são versionadas (`kind = dani`), mas **publicar é
  sempre recusado**: aplicar exige nova versão validada do motor, publicada explicitamente no app, sem recalcular planos
  nem apagar progresso.
- **Associações dos cards (D193, `kind = card`, ID = card em minúsculas, ex.: `b22`)**: aulas COMPLEMENTARES (até 6,
  do catálogo oficial efetivo, rotuladas “Aula complementar”, depois das aulas da Dani) e prints OFICIAIS da Dani
  reaproveitados (até 6; arquivo ∈ `DANI_PRINT_KEYS`, passo com título exato, descrição 3–120). Publicar substitui as
  complementares do card; despublicar volta à base (`CARD_LESSON_COMPLEMENTS`). Texto, passos e aulas da Dani nunca
  mudam por aqui. Os links de aula dos cards usam o catálogo EFETIVO (aula publicada pela Gestão já vale nos cards).
- **Reiniciar quiz (D196)**: Alunas → conta → cartão “Reiniciar quiz”, para QUALQUER conta, só admin. Mostra nome, e-mail,
  jornada da Dani e fluxo anterior; pede motivo e confirmação; arquiva (com cópia do questionário/plano anteriores) e deixa o
  quiz oficial pendente para o próximo acesso em que a jornada estiver liberada para a conta.
- **Teste completo da jornada (D196)**: cartão logo abaixo; liga/desliga por conta (motivo; ligar exige confirmar conta
  dedicada de teste com respostas fictícias). Ligado: a conta abre `/jornada` no app publicado e vê “Pular vídeo — modo de
  teste” e “Continuar — modo de teste”. Desligar restaura a regra obrigatória da Dani.
- **Lives**: data/hora em Brasília, link https, reprise só com autorização de uso. Sem live publicada, a aluna continua
  vendo a tela atual (demo/“Em breve”).
- **Comunidade** (D201): chat geral + avisos por turma reais; moderação no próprio chat (“Ocultar”, auditado). Ver `docs/COMUNIDADE_E_TURMAS.md`.
- **Alunas → Adicionar aluna manualmente** (D201, só admin, `students:manage`): nome, e-mail, turma e convite por link mágico.
- **Auditoria**: `admin_audit_log` filtrado por prefixo, paginado; só admin. Não mostra payload de aluna.

### Gerenciar conta (D207, só admin)

Em **Alunas → conta → Gerenciar conta** (ou o botão “Gerenciar” da lista):

| Ação | O que faz | Trava |
|---|---|---|
| Dar/remover papel | Admin, Suporte, Moderação, Especialista em `user_roles` | Nunca o próprio admin; nunca o último admin |
| Turma MVF / SCALE | Acesso manual ativo com o produto da turma | Compra SCALE ativa na Kiwify não é rebaixada |
| Encerrar/reativar acesso manual | `access_state` do pedido `manual-…` | Compras da Kiwify seguem o pedido |
| Reenviar link de acesso | Mesmo envio do login (`signInWithOtp`, sem criar conta) | Limite de e-mails do Supabase |

Tudo pede confirmação, reconfere o papel admin no servidor e vai para a auditoria com o id de quem fez.
Adicionar uma conta nova continua no formulário “Adicionar aluna manualmente”, no topo da lista.

## 4. Ativação em produção

1. Confirmar o projeto Supabase usado pela Vercel Production (ref na URL do painel).
2. Rodar `supabase/checks/gestao_conteudo_estado_somente_leitura.sql` (antes: “ausente”).
3. SQL Editor → colar `supabase/migrations/20261218120000_gestao_conteudo.sql` → executar (uma vez; é incremental, não
   apaga nada). Nunca `db push`. Opcional: `supabase migration repair --status applied 20261218120000`.
4. Rodar a verificação de novo (13 de 13 funções, RLS ligada, 0 políticas, anon “não”).
5. Na Vercel: `MVF_GESTAO_MODE=real`, `MVF_ADMIN_DEMO` ausente, `MVF_DEMO_MODE` ausente.
6. Aplicar também, na ordem, `20261219120000_estudio_ia_consumo.sql` (consumo do Estúdio; checagem
   `supabase/checks/estudio_ia_estado_somente_leitura.sql`) e `20261219130000_gestao_conteudo_cards.sql` (tipo `card`;
   depende da 20261218120000).
6b. (D196) Aplicar `20261220120000_reinicio_quiz_e_teste_jornada.sql` (depende da 20261217120000): “Reiniciar quiz” para
   qualquer conta e modo de teste da jornada por conta. Conferir com `supabase/checks/jornada_dani_estado_somente_leitura.sql`
   (item 13: “presente · RLS ligada · aluna lê a autorização? não”).
7. Entrar como admin → em cada área (Aulas, Módulos, Produtos, Virais, Presets, Associações dos cards) clicar “Importar base”. Nada muda para
   as alunas até alguém publicar uma alteração.

Sem o passo 3 o app funciona como antes: alunas veem o conteúdo do repositório e cada área da Gestão mostra “migration
pendente” no lugar dos editores.

## 5. Testes

- `supabase/tests/gestao-conteudo.test.ts` (PGlite, migrations reais): rascunho/publicar/despublicar/histórico,
  restaurar, concorrência, descartar, erro de publicação, base idempotente, permissões (suporte, moderação, aluna,
  anônimo, tabela direta), visão geral e auditoria, ponta a ponta com as 78 aulas reais (progresso intacto) e a
  verificação somente leitura antes/depois da migration.
- `src/lib/gestao-conteudo/gestao-conteudo.test.ts`: sobreposição, validação, normalização, base, lives, presets.
- `src/lib/admin/gestao-real.test.ts`: Proxy por área, `areaAccess`, menu por papel.
- `supabase/tests/seguranca.test.ts`: as 13 funções novas na lista de definers com `auth.uid()` (+ `studio_ai_admin_summary`).
- `supabase/tests/estudio-ia-consumo.test.ts`: limites, concorrência, duplicado, pausa, expiração, permissões.
