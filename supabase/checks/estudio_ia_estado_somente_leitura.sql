-- =====================================================================
-- Estúdio IA — controle de consumo (D193) — verificação SOMENTE LEITURA (cole no SQL Editor do Supabase).
-- Um único SELECT: não cria, não altera e não apaga nada. Só existência, RLS, permissões e contagens agregadas.
-- =====================================================================
with
fns(sig) as (
  values
    ('public.studio_ai_schema_version()'),
    ('public.studio_ai_begin(uuid,uuid,text,integer,jsonb)'),
    ('public.studio_ai_finish(uuid,uuid,text,text,integer,integer)'),
    ('public.studio_ai_admin_summary()')
),
checks(ord, item, valor) as (
  select 1, 'projeto (banco atual)', current_database() || ' · confira o ref na URL do painel (o nome do arquivo .env não prova o ambiente)'
  union all
  select 2, 'tabela studio_ai_usage',
    case when to_regclass('public.studio_ai_usage') is null then 'ausente (migration 20261219120000 não aplicada)'
         else 'presente · RLS ' || (select case when relrowsecurity then 'ligada' else 'DESLIGADA' end from pg_class where oid = to_regclass('public.studio_ai_usage')) end
  union all
  select 3, 'políticas (esperado: 0)',
    (select count(*)::text from pg_policies where schemaname = 'public' and tablename = 'studio_ai_usage')
  union all
  select 4, 'funções presentes (esperado: 4 de 4)',
    (select count(*) filter (where to_regprocedure(sig) is not null)::text || ' de 4' from fns)
  union all
  select 5, 'aluna (authenticated) reserva ou lê consumo? (esperado: não)',
    case when to_regprocedure('public.studio_ai_begin(uuid,uuid,text,integer,jsonb)') is null then '—'
         when has_function_privilege('authenticated', 'public.studio_ai_begin(uuid,uuid,text,integer,jsonb)', 'execute')
           or has_function_privilege('authenticated', 'public.studio_ai_finish(uuid,uuid,text,text,integer,integer)', 'execute')
           or has_table_privilege('authenticated', 'public.studio_ai_usage', 'select')
           or has_function_privilege('anon', 'public.studio_ai_begin(uuid,uuid,text,integer,jsonb)', 'execute') then 'SIM (revisar)'
         else 'não' end
  union all
  select 6, 'pedidos por situação (todas as alunas, agregado)',
    case when to_regclass('public.studio_ai_usage') is null then '—'
         else coalesce((xpath('/row/v/text()', query_to_xml('select string_agg(status || ''='' || n, '' · '' order by status) as v from (select status, count(*) n from public.studio_ai_usage group by 1) s', false, true, '')))[1]::text, 'nenhum') end
)
select item, valor from checks order by ord;
