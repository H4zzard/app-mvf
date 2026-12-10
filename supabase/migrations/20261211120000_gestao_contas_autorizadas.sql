-- Gestão → Alunas: listar e abrir TODAS as contas autorizadas, não só as que já começaram a SCALE (D182).
-- PROPOSTA LOCAL. NÃO aplicar no banco remoto sem autorização expressa do responsável.
--
-- Causa: `scale_admin_list` (20261208120000) só devolvia contas com linha em `scale_triage` ou
-- `scale_records`. Conta com acesso (compra ou manual), equipe ou conta de teste que ainda não abriu a
-- triagem nova não aparecia na busca, e a equipe não chegava ao detalhe nem ao “Reiniciar triagem”.
--
-- Base autorizada (sem listar todo o Auth): direito em purchase_entitlements (qualquer origem e
-- situação, inclusive revogado), papel de equipe em user_roles, conta de teste, grupo controlado ou
-- jornada SCALE existente. Uma linha por conta (UNION), mesmo com várias origens ou papéis.
--
-- Mantém: assinaturas de scale_admin_list/scale_admin_detail, papéis exigidos (admin/support/expert;
-- dados da equipe só admin), auditoria em admin_audit_log, nenhuma resposta da triagem na lista.
-- Não muda: triagem, plano, reinício (scale_admin_reset_*), acesso, Kiwify, permissões.
-- Dependências: 20261121120000 (profiles, user_roles, purchase_entitlements, admin_audit_log,
--   private.has_active_access), 20261208120000 (scale_*, private.has_staff_role),
--   20261210120000 (scale_test_accounts). Idempotente.

-- Contas que a gestão reconhece. Uso interno das funções abaixo (sem acesso pela API).
create or replace function private.gestao_account_ids()
returns table (account_id uuid)
language plpgsql stable set search_path = '' as $$
begin
  return query
    select e.user_id from public.purchase_entitlements e where e.user_id is not null
    union
    select r.user_id from public.user_roles r where r.role in ('admin', 'expert', 'support', 'moderator', 'partner')
    union
    select a.user_id from public.scale_test_accounts a
    union
    select o.user_id from public.scale_rollout o
    union
    select t.user_id from public.scale_triage t
    union
    select x.user_id from public.scale_records x;
end;
$$;
revoke all on function private.gestao_account_ids() from public, anon, authenticated;

-- Resumo de acesso de UMA conta (origem, situação, papéis, teste, grupo). Sem dado pessoal além do
-- que a gestão já mostrava. Uso interno.
create or replace function private.gestao_access_summary(p_user uuid)
returns jsonb
language plpgsql stable set search_path = '' as $$
declare
  v_active boolean := private.has_active_access(p_user);
begin
  return jsonb_build_object(
    'kiwify', exists (select 1 from public.purchase_entitlements e where e.user_id = p_user and e.source <> 'manual'),
    'manual', exists (select 1 from public.purchase_entitlements e where e.user_id = p_user and e.source = 'manual'),
    'state', case
      when v_active then 'ativo'
      when exists (select 1 from public.purchase_entitlements e where e.user_id = p_user and e.access_state = 'revoked') then 'revogado'
      else 'sem_acesso' end,
    'roles', (select coalesce(jsonb_agg(r.role order by r.role), '[]'::jsonb) from public.user_roles r
              where r.user_id = p_user and r.role in ('admin', 'expert', 'support', 'moderator', 'partner')),
    'test_label', (select a.label from public.scale_test_accounts a where a.user_id = p_user),
    'rollout', coalesce((select o.enabled from public.scale_rollout o where o.user_id = p_user), false)
  );
end;
$$;
revoke all on function private.gestao_access_summary(uuid) from public, anon, authenticated;

-- Lista com filtro. p_filter: todas | compradoras | manual | equipe | teste | inativas.
-- Busca por nome, e-mail completo ou parte do e-mail, em TODA a base autorizada (antes da paginação).
create or replace function public.scale_admin_accounts(p_search text, p_filter text, p_limit integer, p_offset integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid();
  v_filter text := coalesce(nullif(p_filter, ''), 'todas');
  v_term text := replace(replace(replace(lower(trim(coalesce(p_search, ''))), '\', '\\'), '%', '\%'), '_', '\_');
  v_out jsonb;
begin
  if v_actor is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if not private.has_staff_role(v_actor, array['admin', 'support', 'expert']) then raise exception 'forbidden' using errcode = '42501'; end if;
  if char_length(coalesce(p_search, '')) > 80 then raise exception 'invalid_payload' using errcode = '22023'; end if;
  if v_filter not in ('todas', 'compradoras', 'manual', 'equipe', 'teste', 'inativas') then
    raise exception 'invalid_payload' using errcode = '22023';
  end if;

  select coalesce(jsonb_agg(s.row order by s.sort_at desc nulls last, s.email, s.user_id), '[]'::jsonb) into v_out from (
    select a.user_id, a.email, a.sort_at,
      jsonb_build_object(
        'user_id', a.user_id,
        'display_name', a.display_name,
        'email', a.email,
        'has_access', (a.access ->> 'state') = 'ativo',
        'access', a.access,
        'triage_status', a.triage_status,
        'record_revision', a.record_revision,
        'methodology_version', a.methodology_version,
        'updated_at', a.journey_at,
        'rollout', (a.access ->> 'rollout')::boolean
      ) as row
    from (
      select ids.account_id as user_id,
        coalesce(p.email, lower(u.email)) as email,
        p.display_name,
        private.gestao_access_summary(ids.account_id) as access,
        t.status as triage_status,
        r.revision as record_revision,
        r.methodology_version,
        greatest(t.updated_at, r.updated_at) as journey_at,
        coalesce(greatest(t.updated_at, r.updated_at), p.created_at) as sort_at
      from private.gestao_account_ids() ids
      join auth.users u on u.id = ids.account_id
      left join public.profiles p on p.user_id = ids.account_id
      left join public.scale_triage t on t.user_id = ids.account_id
      left join public.scale_records r on r.user_id = ids.account_id
    ) a
    where (v_term = '' or a.email ilike '%' || v_term || '%' or coalesce(a.display_name, '') ilike '%' || v_term || '%')
      and case v_filter
        when 'compradoras' then (a.access ->> 'kiwify')::boolean
        when 'manual' then (a.access ->> 'manual')::boolean
        when 'equipe' then jsonb_array_length(a.access -> 'roles') > 0
        when 'teste' then a.access ->> 'test_label' is not null
        when 'inativas' then (a.access ->> 'state') <> 'ativo'
        else true end
    order by a.sort_at desc nulls last, a.email, a.user_id
    limit least(greatest(coalesce(p_limit, 20), 1), 100) offset greatest(coalesce(p_offset, 0), 0)
  ) s;

  insert into public.admin_audit_log (actor, action, details)
  values (v_actor::text, 'scale.list', jsonb_build_object('search', coalesce(p_search, '') <> '', 'offset', p_offset, 'filter', v_filter));
  return v_out;
end;
$$;

-- Assinatura antiga preservada (o app já publicado continua chamando esta): mesma regra, filtro “todas”.
create or replace function public.scale_admin_list(p_search text, p_limit integer, p_offset integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  -- Confere a sessão aqui também (a função chamada confere de novo e registra a auditoria).
  if auth.uid() is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if not private.has_staff_role(auth.uid(), array['admin', 'support', 'expert']) then raise exception 'forbidden' using errcode = '42501'; end if;
  return public.scale_admin_accounts(p_search, 'todas', p_limit, p_offset);
end;
$$;

-- Detalhe: abre qualquer conta autorizada (com ou sem perfil, triagem ou plano) e informa o acesso.
-- Dados da equipe continuam só com p_include_team = true E papel admin; leitura auditada.
create or replace function public.scale_admin_detail(p_student uuid, p_include_team boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid();
  v_team boolean := coalesce(p_include_team, false);
begin
  if v_actor is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if not private.has_staff_role(v_actor, array['admin', 'support', 'expert']) then raise exception 'forbidden' using errcode = '42501'; end if;
  if v_team and not private.has_staff_role(v_actor, array['admin']) then raise exception 'forbidden' using errcode = '42501'; end if;
  if not exists (select 1 from public.profiles where user_id = p_student)
     and not exists (select 1 from private.gestao_account_ids() i join auth.users u on u.id = i.account_id where i.account_id = p_student) then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  insert into public.admin_audit_log (actor, action, target_user_id, details)
  values (v_actor::text, case when v_team then 'scale.detail.team' else 'scale.detail' end, p_student, '{}'::jsonb);

  return jsonb_build_object(
    'profile', (select jsonb_build_object('display_name', p.display_name, 'email', coalesce(p.email, lower(u.email)), 'has_access', private.has_active_access(u.id))
                from auth.users u left join public.profiles p on p.user_id = u.id where u.id = p_student),
    'access', private.gestao_access_summary(p_student),
    'triage', (select to_jsonb(t) - 'user_id' from public.scale_triage t where t.user_id = p_student),
    'team', case when v_team then (select a.answers from public.scale_team_answers a where a.user_id = p_student) else null end,
    'record', (select to_jsonb(r) - 'user_id' from public.scale_records r where r.user_id = p_student),
    'history', (select coalesce(jsonb_agg(jsonb_build_object('revision', h.record_revision, 'journey_id', h.journey_id, 'methodology_version', h.methodology_version, 'created_at', h.created_at) order by h.id desc), '[]'::jsonb)
                from public.scale_plan_history h where h.user_id = p_student)
  );
end;
$$;

revoke all on function public.scale_admin_accounts(text, text, integer, integer) from public, anon;
revoke all on function public.scale_admin_list(text, integer, integer) from public, anon;
revoke all on function public.scale_admin_detail(uuid, boolean) from public, anon;
grant execute on function public.scale_admin_accounts(text, text, integer, integer) to authenticated, service_role;
grant execute on function public.scale_admin_list(text, integer, integer) to authenticated, service_role;
grant execute on function public.scale_admin_detail(uuid, boolean) to authenticated, service_role;
