-- =====================================================================
-- MVF SCALE — verificação SOMENTE LEITURA do estado do banco (cole no SQL Editor do Supabase).
-- É um único SELECT: não cria, não altera e não apaga nada. Não devolve respostas, e-mails,
-- planos nem chaves — só nomes, contagens, versões e permissões.
-- Testada localmente contra as migrations (supabase/tests/scale.test.ts).
-- Leia o resultado com docs/SCALE_HOMOLOGACAO.md §4.
-- =====================================================================
with
tbl as (
  select c.oid, c.relname, c.relrowsecurity
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind = 'r' and c.relname like 'scale\_%'
),
fn as (
  select p.oid, p.proname, p.oid::regprocedure::text as sig, p.prosecdef,
         exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%') as pinned
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where (n.nspname = 'public' and p.proname like 'scale\_%') or (n.nspname = 'private' and p.proname = 'has_staff_role')
),
checks(ord, item, valor) as (
  select 1, 'projeto (banco atual)', current_database() || ' · confira o ref na URL do painel (o nome do arquivo .env não prova o ambiente)'
  union all
  select 2, 'migration 20261208120000 registrada',
    case when to_regclass('supabase_migrations.schema_migrations') is null then 'tabela ausente (aplicada pelo SQL Editor não fica registrada)'
         else coalesce((xpath('/row/v/text()', query_to_xml(
           'select count(*) as v from supabase_migrations.schema_migrations where version = ''20261208120000''', false, true, '')))[1]::text, '0') end
  union all
  select 3, 'versão do esquema SCALE (esperado: 1)',
    case when to_regprocedure('public.scale_schema_version()') is null then 'ausente (migration não aplicada)'
         else coalesce((xpath('/row/v/text()', query_to_xml('select public.scale_schema_version() as v', false, true, '')))[1]::text, '?') end
  union all
  select 4, 'tabelas scale_*', coalesce((select string_agg(relname, ', ' order by relname) from tbl), 'nenhuma')
  union all
  select 5, 'RLS ligada em todas as scale_* (esperado: true)', coalesce((select bool_and(relrowsecurity)::text from tbl), 'n/a')
  union all
  select 6, 'políticas nas scale_* (esperado: 0)', (select count(*)::text from pg_policies where schemaname = 'public' and tablename like 'scale\_%')
  union all
  select 7, 'tabelas scale_* legíveis por anon/authenticated (esperado: nenhuma)',
    coalesce((select string_agg(relname, ', ') from tbl where has_table_privilege('anon', oid, 'select') or has_table_privilege('authenticated', oid, 'select')), 'nenhuma')
  union all
  select 8, 'funções executáveis por anon (esperado: nenhuma)', coalesce((select string_agg(sig, ', ' order by sig) from fn where has_function_privilege('anon', oid, 'execute')), 'nenhuma')
  union all
  select 9, 'funções executáveis por authenticated (esperado: só scale_admin_* e has_staff_role)',
    coalesce((select string_agg(sig, ', ' order by sig) from fn where has_function_privilege('authenticated', oid, 'execute')), 'nenhuma')
  union all
  select 10, 'SECURITY DEFINER sem search_path fixo (esperado: nenhuma)', coalesce((select string_agg(sig, ', ') from fn where prosecdef and not pinned), 'nenhuma')
  union all
  select 11, 'grupo controlado (só contagem por grupo/ativo)',
    case when to_regclass('public.scale_rollout') is null then 'n/a'
         else coalesce((xpath('/row/v/text()', query_to_xml(
           'select string_agg(cohort || case when enabled then ''/ativo='' else ''/desligado='' end || n, '', '' order by cohort) as v from (select cohort, enabled, count(*) n from public.scale_rollout group by 1, 2) s', false, true, '')))[1]::text, 'vazio') end
  union all
  select 12, 'triagens por situação (só contagem)',
    case when to_regclass('public.scale_triage') is null then 'n/a'
         else coalesce((xpath('/row/v/text()', query_to_xml(
           'select string_agg(status || ''='' || n, '', '' order by status) as v from (select status, count(*) n from public.scale_triage group by 1) s', false, true, '')))[1]::text, 'nenhuma') end
  union all
  select 13, 'planos gravados / histórico (só contagem)',
    case when to_regclass('public.scale_records') is null then 'n/a'
         else coalesce((xpath('/row/v/text()', query_to_xml(
           'select (select count(*) from public.scale_records) || '' / '' || (select count(*) from public.scale_plan_history) as v', false, true, '')))[1]::text, '0') end
  union all
  select 14, 'papéis da equipe (só contagem)', coalesce((select string_agg(role || '=' || n, ', ' order by role) from (select role, count(*) n from public.user_roles group by 1) s), 'nenhum')
  union all
  select 15, 'reinício de contas de teste, D178 (contas de teste / jornadas arquivadas)',
    case when to_regclass('public.scale_test_accounts') is null then 'ausente (migration 20261210120000 não aplicada)'
         else coalesce((xpath('/row/v/text()', query_to_xml(
           'select (select count(*) from public.scale_test_accounts) || '' / '' || (select count(*) from public.scale_journey_archive) as v', false, true, '')))[1]::text, '0') end
  union all
  select 16, 'migration 20261210120000 registrada',
    case when to_regclass('supabase_migrations.schema_migrations') is null then 'tabela ausente (aplicada pelo SQL Editor não fica registrada)'
         else coalesce((xpath('/row/v/text()', query_to_xml(
           'select count(*) as v from supabase_migrations.schema_migrations where version = ''20261210120000''', false, true, '')))[1]::text, '0') end
  union all
  select 17, 'colunas de proteção do reinício (record_revision_floor, base_revision)',
    (select count(*)::text from information_schema.columns where table_schema = 'public'
       and ((table_name = 'scale_triage' and column_name = 'record_revision_floor') or (table_name = 'scale_records' and column_name = 'base_revision'))) || ' de 2'
  union all
  select 18, 'gestão de contas autorizadas, D182 (função scale_admin_accounts)',
    case when to_regprocedure('public.scale_admin_accounts(text, text, integer, integer)') is null then 'ausente (migration 20261211120000 não aplicada)' else 'presente' end
)
select item, valor from checks order by ord;
