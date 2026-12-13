-- =====================================================================
-- Gestão real — camada de conteúdo (D192) — verificação SOMENTE LEITURA (cole no SQL Editor do Supabase).
-- Um único SELECT: não cria, não altera e não apaga nada. Não devolve conteúdo nem dado de aluna —
-- só existência de tabelas/funções, RLS, permissões e contagens agregadas por tipo/estado.
-- =====================================================================
with
fns(sig) as (
  values
    ('public.gestao_content_list(text)'),
    ('public.gestao_content_history(text,text)'),
    ('public.gestao_content_queue()'),
    ('public.gestao_content_save_draft(text,text,jsonb,integer)'),
    ('public.gestao_content_discard_draft(text,text,integer)'),
    ('public.gestao_content_publish(text,text,integer,text)'),
    ('public.gestao_content_unpublish(text,text,integer,text)'),
    ('public.gestao_content_restore(text,text,bigint,integer)'),
    ('public.gestao_content_publish_error(text,text,text)'),
    ('public.gestao_content_seed(text,jsonb)'),
    ('public.content_published(text)'),
    ('public.gestao_overview()'),
    ('public.gestao_audit_list(text,integer,bigint)')
),
checks(ord, item, valor) as (
  select 1, 'projeto (banco atual)', current_database() || ' · confira o ref na URL do painel (o nome do arquivo .env não prova o ambiente)'
  union all
  select 2, 'tabela content_items',
    case when to_regclass('public.content_items') is null then 'ausente (migration 20261218120000 não aplicada)'
         else 'presente · RLS ' || (select case when relrowsecurity then 'ligada' else 'DESLIGADA' end from pg_class where oid = to_regclass('public.content_items')) end
  union all
  select 3, 'tabela content_versions',
    case when to_regclass('public.content_versions') is null then 'ausente (migration 20261218120000 não aplicada)'
         else 'presente · RLS ' || (select case when relrowsecurity then 'ligada' else 'DESLIGADA' end from pg_class where oid = to_regclass('public.content_versions')) end
  union all
  select 4, 'políticas nas tabelas de conteúdo (esperado: 0)',
    (select count(*)::text from pg_policies where schemaname = 'public' and tablename in ('content_items', 'content_versions'))
  union all
  select 5, 'funções presentes (esperado: 13 de 13)',
    (select count(*) filter (where to_regprocedure(sig) is not null)::text || ' de 13' from fns)
  union all
  select 6, 'funções com SECURITY DEFINER e search_path fixo (esperado: 13)',
    (select count(*)::text from fns f join pg_proc p on p.oid = to_regprocedure(f.sig)
      where p.prosecdef and exists (select 1 from unnest(coalesce(p.proconfig, '{}')) c where c like 'search_path=%'))
  union all
  select 7, 'anon executa alguma função de conteúdo? (esperado: não)',
    case when (select count(*) from fns where to_regprocedure(sig) is not null) = 0 then '—'
         when exists (select 1 from fns where to_regprocedure(sig) is not null and has_function_privilege('anon', to_regprocedure(sig), 'execute')) then 'SIM (revisar)'
         else 'não' end
  union all
  select 8, 'authenticated lê as tabelas direto? (esperado: não)',
    case when to_regclass('public.content_items') is null then '—'
         when has_table_privilege('authenticated', 'public.content_items', 'select') or has_table_privilege('authenticated', 'public.content_versions', 'select') then 'SIM (revisar)'
         else 'não' end
  union all
  select 9, 'itens por tipo e estado',
    case when to_regclass('public.content_items') is null then '—'
         else coalesce((xpath('/row/v/text()', query_to_xml('select string_agg(kind || ''/'' || state || ''='' || n, '' · '' order by kind, state) as v from (select kind, state, count(*) n from public.content_items group by 1, 2) s', false, true, '')))[1]::text, 'nenhum (base ainda não importada)') end
  union all
  select 10, 'versões registradas',
    case when to_regclass('public.content_versions') is null then '—'
         else (xpath('/row/v/text()', query_to_xml('select count(*)::text as v from public.content_versions', false, true, '')))[1]::text end
)
select item, valor from checks order by ord;
