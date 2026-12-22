-- Comunidade e turmas (D201): conferência SOMENTE LEITURA. Não altera nada. Não mostra e-mail nem texto de mensagem.
select 'turma_products' as item, count(*)::text as valor from public.turma_products
union all select 'funcoes_community', count(*)::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.proname in ('community_me', 'community_feed', 'community_post', 'community_hide', 'community_set_name', 'gestao_turmas')
union all select 'rls_community_messages', (select relrowsecurity::text from pg_class where oid = 'public.community_messages'::regclass)
union all select 'mensagens_visiveis_por_canal', coalesce((select string_agg(channel || '=' || n, ', ') from (
  select channel, count(*) as n from public.community_messages where hidden_at is null group by channel) x), 'nenhuma')
union all select 'contas_por_turma', coalesce((select string_agg(t || '=' || n, ', ') from (
  select private.member_turma(e.user_id) as t, count(distinct e.user_id) as n from public.purchase_entitlements e
  where e.access_state = 'active' and e.user_id is not null group by 1) x where t is not null), 'nenhuma');
