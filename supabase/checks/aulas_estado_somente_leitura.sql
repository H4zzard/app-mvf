-- =====================================================================
-- Aulas oficiais (D183) — verificação SOMENTE LEITURA (cole no SQL Editor do Supabase).
-- Um único SELECT: não cria, não altera e não apaga nada. Não devolve progresso de ninguém —
-- só existência de tabelas/funções, RLS, permissões e contagens agregadas.
-- Testada localmente contra as migrations (supabase/tests/aulas-progresso.test.ts).
-- =====================================================================
with
checks(ord, item, valor) as (
  select 1, 'projeto (banco atual)', current_database() || ' · confira o ref na URL do painel (o nome do arquivo .env não prova o ambiente)'
  union all
  select 2, 'tabela lesson_progress',
    case when to_regclass('public.lesson_progress') is null then 'ausente (migration 20261212120000 não aplicada)'
         else 'presente · RLS ' || (select case when relrowsecurity then 'ligada' else 'DESLIGADA' end from pg_class where oid = to_regclass('public.lesson_progress')) end
  union all
  select 3, 'tabela lesson_favorites',
    case when to_regclass('public.lesson_favorites') is null then 'ausente (migration 20261212120000 não aplicada)'
         else 'presente · RLS ' || (select case when relrowsecurity then 'ligada' else 'DESLIGADA' end from pg_class where oid = to_regclass('public.lesson_favorites')) end
  union all
  select 4, 'políticas nas tabelas de aulas (esperado: 0)',
    (select count(*)::text from pg_policies where schemaname = 'public' and tablename in ('lesson_progress', 'lesson_favorites'))
  union all
  select 5, 'funções (esperado: 4 presentes)',
    concat_ws(' · ',
      'my_lesson_state ' || case when to_regprocedure('public.my_lesson_state()') is null then 'ausente' else 'presente' end,
      'lesson_progress_save ' || case when to_regprocedure('public.lesson_progress_save(text,integer,integer)') is null then 'ausente' else 'presente' end,
      'lesson_set_completed ' || case when to_regprocedure('public.lesson_set_completed(text,boolean)') is null then 'ausente' else 'presente' end,
      'lesson_favorite_set ' || case when to_regprocedure('public.lesson_favorite_set(text,boolean)') is null then 'ausente' else 'presente' end)
  union all
  select 6, 'anon executa alguma função de aulas? (esperado: não)',
    case when to_regprocedure('public.my_lesson_state()') is null then '—'
         when has_function_privilege('anon', 'public.my_lesson_state()', 'execute')
           or has_function_privilege('anon', 'public.lesson_progress_save(text,integer,integer)', 'execute') then 'SIM (revisar)'
         else 'não' end
  union all
  select 7, 'contagem agregada (linhas de progresso · favoritas)',
    case when to_regclass('public.lesson_progress') is null then '—'
         else (xpath('/row/v/text()', query_to_xml('select (select count(*) from public.lesson_progress)::text || '' · '' || (select count(*) from public.lesson_favorites)::text as v', false, true, '')))[1]::text end
)
select ord, item, valor from checks order by ord;
