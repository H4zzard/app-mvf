-- =====================================================================
-- Jornada da Dani (D185–D189) + Gestão de contas autorizadas (D182) — verificação SOMENTE LEITURA.
-- Cole no SQL Editor do Supabase ANTES e DEPOIS de aplicar as migrations 20261211120000, 20261213120000,
-- 20261214120000, 20261215120000, 20261216120000 e 20261217120000. Um único SELECT: não cria, não altera e não apaga nada.
-- Não devolve dados de ninguém — só existência de tabelas/funções, RLS, permissões, versão e contagens agregadas.
-- Testada localmente contra as migrations (supabase/tests/jornada-dani.test.ts).
-- =====================================================================
with
checks(ord, item, valor) as (
  select 1, 'projeto (banco atual)', current_database() || ' · confira o ref na URL do painel (o nome do arquivo .env não prova o ambiente)'
  union all
  select 2, 'D182 gestão de contas autorizadas (20261211120000)',
    case when to_regprocedure('private.gestao_account_ids()') is null or to_regprocedure('public.scale_admin_accounts(text,text,integer,integer)') is null
         then 'ausente (migration 20261211120000 não aplicada)' else 'presente' end
  union all
  select 3, 'tabela dani_journeys',
    case when to_regclass('public.dani_journeys') is null then 'ausente (migration 20261213120000 não aplicada)'
         else 'presente · RLS ' || (select case when relrowsecurity then 'ligada' else 'DESLIGADA' end from pg_class where oid = to_regclass('public.dani_journeys')) end
  union all
  select 4, 'tabela dani_team_answers (Q3–Q6/Q22)',
    case when to_regclass('public.dani_team_answers') is null then 'ausente (migration 20261213120000 não aplicada)'
         else 'presente · RLS ' || (select case when relrowsecurity then 'ligada' else 'DESLIGADA' end from pg_class where oid = to_regclass('public.dani_team_answers')) end
  union all
  select 5, 'políticas nas tabelas da jornada (esperado: 0)',
    (select count(*)::text from pg_policies where schemaname = 'public' and tablename in ('dani_journeys', 'dani_team_answers'))
  union all
  select 6, 'colunas progress (20261214120000) · tools (20261215120000)',
    concat_ws(' · ',
      'progress ' || case when exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'dani_journeys' and column_name = 'progress') then 'presente' else 'ausente' end,
      'tools ' || case when exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'dani_journeys' and column_name = 'tools') then 'presente' else 'ausente' end)
  union all
  select 7, 'dani_schema_version() (esperado pelo app: 3)',
    case when to_regprocedure('public.dani_schema_version()') is null then 'ausente'
         else (xpath('/row/v/text()', query_to_xml('select public.dani_schema_version()::text as v', false, true, '')))[1]::text end
  union all
  select 8, 'dani_save com p_tools (13 parâmetros)',
    case when to_regprocedure('public.dani_save(uuid,integer,text,jsonb,jsonb,jsonb,integer,jsonb,jsonb,jsonb,jsonb,jsonb,jsonb)') is null then 'ausente' else 'presente' end
  union all
  select 9, 'dani_load/dani_save executáveis por anon ou authenticated? (esperado: não)',
    case when to_regprocedure('public.dani_load(uuid)') is null then '—'
         when has_function_privilege('anon', 'public.dani_load(uuid)', 'execute') or has_function_privilege('authenticated', 'public.dani_load(uuid)', 'execute') then 'SIM (revisar)'
         when to_regprocedure('public.dani_save(uuid,integer,text,jsonb,jsonb,jsonb,integer,jsonb,jsonb,jsonb,jsonb,jsonb,jsonb)') is not null
          and (has_function_privilege('anon', 'public.dani_save(uuid,integer,text,jsonb,jsonb,jsonb,integer,jsonb,jsonb,jsonb,jsonb,jsonb,jsonb)', 'execute')
            or has_function_privilege('authenticated', 'public.dani_save(uuid,integer,text,jsonb,jsonb,jsonb,integer,jsonb,jsonb,jsonb,jsonb,jsonb,jsonb)', 'execute')) then 'SIM (revisar)'
         else 'não' end
  union all
  select 10, 'dani_admin_detail (20261216120000): presente · anon executa? (esperado: não)',
    case when to_regprocedure('public.dani_admin_detail(uuid,boolean)') is null then 'ausente (migration 20261216120000 não aplicada)'
         else 'presente · anon ' || case when has_function_privilege('anon', 'public.dani_admin_detail(uuid,boolean)', 'execute') then 'SIM (revisar)' else 'não' end end
  union all
  select 12, 'D190 nomes na gestão + reinício da jornada (20261217120000)',
    case when to_regprocedure('private.gestao_name(uuid)') is null or to_regprocedure('public.dani_admin_reset(uuid,integer,text)') is null
              or to_regclass('public.dani_journey_archive') is null
         then 'ausente (migration 20261217120000 não aplicada)'
         else 'presente · arquivo RLS ' || (select case when relrowsecurity then 'ligada' else 'DESLIGADA' end from pg_class where oid = to_regclass('public.dani_journey_archive'))
              || ' · anon executa reinício? ' || case when has_function_privilege('anon', 'public.dani_admin_reset(uuid,integer,text)', 'execute') then 'SIM (revisar)' else 'não' end end
  union all
  select 13, 'D196 reiniciar quiz de qualquer conta + modo de teste (20261220120000)',
    case when to_regprocedure('public.dani_admin_test_access_set(uuid,boolean,text)') is null or to_regclass('public.dani_test_access') is null
         then 'ausente (migration 20261220120000 não aplicada)'
         else 'presente · modo de teste RLS ' || (select case when relrowsecurity then 'ligada' else 'DESLIGADA' end from pg_class where oid = to_regclass('public.dani_test_access'))
              || ' · contas com teste ligado: ' || (xpath('/row/v/text()', query_to_xml('select count(*)::text as v from public.dani_test_access where enabled', false, true, '')))[1]::text
              || ' · aluna lê a autorização? ' || case when has_function_privilege('authenticated', 'public.dani_test_access_enabled(uuid)', 'execute') then 'SIM (revisar)' else 'não' end end
  union all
  select 11, 'contagem agregada (jornadas · com plano gerado · respostas comerciais)',
    case when to_regclass('public.dani_journeys') is null then '—'
         else (xpath('/row/v/text()', query_to_xml('select (select count(*) from public.dani_journeys)::text || '' · '' || (select count(*) from public.dani_journeys where generation ->> ''status'' = ''concluida'')::text || '' · '' || (select count(*) from public.dani_team_answers)::text as v', false, true, '')))[1]::text end
)
select ord, item, valor from checks order by ord;
