-- Gestão: nome das alunas de fontes reais + reinício da jornada da Dani (D190).
-- Incremental: não recria tabelas existentes, não apaga dado, não mexe em compra/acesso/papéis.
--
-- 1. NOME. `profiles.display_name` está vazio para as contas (ninguém o preenche hoje), e a Gestão mostrava
--    “(sem nome)”. O nome passa a vir, nesta ordem, do que a PRÓPRIA aluna informou:
--      Q1 da jornada da Dani → “nome” da triagem SCALE → profiles.display_name → nome do questionário
--      antigo (`preferredName`) → nome nos metadados da conta (full_name/name).
--    Nunca do e-mail. A compra (Kiwify) não guarda nome no banco (só e-mail), então não é fonte.
--    A busca por nome usa o MESMO nome resolvido, antes da paginação. Assinaturas mantidas.
-- 2. REINÍCIO DA JORNADA DA DANI (≠ “Reiniciar triagem” SCALE, D178, que não toca em `dani_*`).
--    Só admin (conferido no banco), um aluno por vez, motivo obrigatório, revisão esperada (aba velha ou
--    clique duplo não reiniciam duas vezes). ARQUIVA a jornada inteira (e as respostas da equipe) em
--    `dani_journey_archive` ANTES de limpar; a linha continua existindo com revisão + 1 e `reset_count` + 1,
--    então aparelhos abertos antes do reinício são recusados (o app manda a época conhecida). Vale para
--    contas reais e de teste. Auditado em admin_audit_log.
-- 3. CIÊNCIA DO AVISO DE DADOS DA JORNADA (antes da primeira pergunta). Versão + hora do servidor, gravadas
--    só pelo servidor (service_role). O reinício limpa a ciência (é pedida de novo), como no SCALE.
-- Dependências: 20261211120000 (gestão), 20261213120000…20261216120000 (dani_*). Idempotente.

-- ---------------------------------------------------------------------------------------------------
-- 1. Nome resolvido (uso interno)
-- ---------------------------------------------------------------------------------------------------
create or replace function private.gestao_clean_name(p text)
returns text
language sql immutable set search_path = '' as $$
  select nullif(left(regexp_replace(trim(coalesce(p, '')), '\s+', ' ', 'g'), 80), '')
$$;
revoke all on function private.gestao_clean_name(text) from public, anon, authenticated;

create or replace function private.gestao_name(p_user uuid)
returns jsonb
language plpgsql stable set search_path = '' as $$
declare
  v text;
begin
  select private.gestao_clean_name(d.answers ->> '1') into v from public.dani_journeys d where d.user_id = p_user;
  if v is not null then return jsonb_build_object('name', v, 'source', 'jornada'); end if;
  select private.gestao_clean_name(t.answers ->> 'nome') into v from public.scale_triage t where t.user_id = p_user;
  if v is not null then return jsonb_build_object('name', v, 'source', 'triagem'); end if;
  select private.gestao_clean_name(p.display_name) into v from public.profiles p where p.user_id = p_user;
  if v is not null then return jsonb_build_object('name', v, 'source', 'perfil'); end if;
  select private.gestao_clean_name(o.answers ->> 'preferredName') into v from public.onboarding_submissions o where o.user_id = p_user;
  if v is not null then return jsonb_build_object('name', v, 'source', 'questionario'); end if;
  select private.gestao_clean_name(coalesce(u.raw_user_meta_data ->> 'full_name', u.raw_user_meta_data ->> 'name')) into v
    from auth.users u where u.id = p_user;
  if v is not null then return jsonb_build_object('name', v, 'source', 'conta'); end if;
  return jsonb_build_object('name', null, 'source', null);
end;
$$;
revoke all on function private.gestao_name(uuid) from public, anon, authenticated;

-- Contas que a gestão reconhece: + quem já começou a jornada da Dani.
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
    select x.user_id from public.scale_records x
    union
    select d.user_id from public.dani_journeys d;
end;
$$;
revoke all on function private.gestao_account_ids() from public, anon, authenticated;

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
        'display_name', a.name ->> 'name',
        'name_source', a.name ->> 'source',
        'email', a.email,
        'has_access', (a.access ->> 'state') = 'ativo',
        'access', a.access,
        'triage_status', a.triage_status,
        'record_revision', a.record_revision,
        'methodology_version', a.methodology_version,
        'updated_at', a.journey_at,
        'rollout', (a.access ->> 'rollout')::boolean,
        'dani', a.dani
      ) as row
    from (
      select ids.account_id as user_id,
        coalesce(p.email, lower(u.email)) as email,
        private.gestao_name(ids.account_id) as name,
        private.gestao_access_summary(ids.account_id) as access,
        t.status as triage_status,
        r.revision as record_revision,
        r.methodology_version,
        case when d.user_id is null then null
             else jsonb_build_object('plan', (d.generation ->> 'status') = 'concluida', 'resets', d.reset_count) end as dani,
        greatest(t.updated_at, r.updated_at, d.updated_at) as journey_at,
        coalesce(greatest(t.updated_at, r.updated_at, d.updated_at), p.created_at) as sort_at
      from private.gestao_account_ids() ids
      join auth.users u on u.id = ids.account_id
      left join public.profiles p on p.user_id = ids.account_id
      left join public.scale_triage t on t.user_id = ids.account_id
      left join public.scale_records r on r.user_id = ids.account_id
      left join public.dani_journeys d on d.user_id = ids.account_id
    ) a
    where (v_term = '' or a.email ilike '%' || v_term || '%' or coalesce(a.name ->> 'name', '') ilike '%' || v_term || '%')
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

create or replace function public.scale_admin_detail(p_student uuid, p_include_team boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid();
  v_team boolean := coalesce(p_include_team, false);
  v_name jsonb;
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

  v_name := private.gestao_name(p_student);
  return jsonb_build_object(
    'profile', (select jsonb_build_object('display_name', v_name ->> 'name', 'name_source', v_name ->> 'source',
                                          'email', coalesce(p.email, lower(u.email)), 'has_access', private.has_active_access(u.id))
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
revoke all on function public.scale_admin_detail(uuid, boolean) from public, anon;
grant execute on function public.scale_admin_accounts(text, text, integer, integer) to authenticated, service_role;
grant execute on function public.scale_admin_detail(uuid, boolean) to authenticated, service_role;

-- ---------------------------------------------------------------------------------------------------
-- 2. Reinício da jornada da Dani
-- ---------------------------------------------------------------------------------------------------
alter table public.dani_journeys
  add column if not exists reset_count integer not null default 0,
  add column if not exists privacy_version text,
  add column if not exists privacy_ack_at timestamptz;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'dani_journeys_reset_count') then
    alter table public.dani_journeys add constraint dani_journeys_reset_count check (reset_count >= 0);
  end if;
end $$;

create table if not exists public.dani_journey_archive (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  actor uuid not null,
  reason text not null check (char_length(reason) between 3 and 200),
  -- Linha inteira da jornada no momento do reinício (respostas, plano, vídeos, apresentação, progresso, ferramentas).
  journey jsonb not null,
  -- Respostas para a equipe (Q3–Q6/Q22), se existiam.
  team jsonb,
  created_at timestamptz not null default now()
);
create index if not exists dani_journey_archive_user on public.dani_journey_archive (user_id, id desc);
alter table public.dani_journey_archive enable row level security;
revoke all on table public.dani_journey_archive from public, anon, authenticated;
grant all on table public.dani_journey_archive to service_role;

-- Prévia: o que existe hoje (sem conteúdo das respostas). Admin, auditada.
create or replace function public.dani_admin_reset_preview(p_student uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid();
  v public.dani_journeys%rowtype;
begin
  if v_actor is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if not private.has_staff_role(v_actor, array['admin']) then raise exception 'forbidden' using errcode = '42501'; end if;
  if not exists (select 1 from private.gestao_account_ids() i where i.account_id = p_student)
     and not exists (select 1 from public.profiles where user_id = p_student) then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  insert into public.admin_audit_log (actor, action, target_user_id, details)
  values (v_actor::text, 'dani.reset.preview', p_student, '{}'::jsonb);
  select * into v from public.dani_journeys j where j.user_id = p_student;
  if v.user_id is null then return jsonb_build_object('exists', false); end if;
  return jsonb_build_object(
    'exists', true,
    'revision', v.revision,
    'resets', v.reset_count,
    'answers', (select count(*) from jsonb_object_keys(v.answers)),
    'plan', (v.generation ->> 'status') = 'concluida',
    'videos', (select count(*) from jsonb_each(v.videos) e where e.value ? 'watchedAt'),
    'presentation', v.presentation ? 'publishedAt' and v.presentation ->> 'publishedAt' is not null,
    'done', (select count(*) from jsonb_object_keys(coalesce(v.progress -> 'done', '{}'::jsonb))),
    'team', exists (select 1 from public.dani_team_answers a where a.user_id = p_student),
    'archives', (select count(*) from public.dani_journey_archive x where x.user_id = p_student),
    'updated_at', v.updated_at
  );
end;
$$;

-- Reinício: arquiva e limpa UMA jornada. Revisão esperada (da prévia) impede execução repetida ou concorrente.
create or replace function public.dani_admin_reset(p_student uuid, p_expected_revision integer, p_reason text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid();
  v public.dani_journeys%rowtype;
  v_archive bigint;
  v_reason text := trim(coalesce(p_reason, ''));
begin
  if v_actor is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if not private.has_staff_role(v_actor, array['admin']) then raise exception 'forbidden' using errcode = '42501'; end if;
  if char_length(v_reason) < 3 or char_length(v_reason) > 200 or p_expected_revision is null then
    raise exception 'invalid_payload' using errcode = '22023';
  end if;

  select * into v from public.dani_journeys j where j.user_id = p_student for update;
  if v.user_id is null then raise exception 'nothing_to_reset' using errcode = 'P0002'; end if;
  if v.revision <> p_expected_revision then raise exception 'revision_conflict' using errcode = '40001'; end if;

  insert into public.dani_journey_archive (user_id, actor, reason, journey, team)
  values (p_student, v_actor, v_reason, to_jsonb(v) - 'user_id',
          (select a.answers from public.dani_team_answers a where a.user_id = p_student))
  returning id into v_archive;

  delete from public.dani_team_answers where user_id = p_student;
  update public.dani_journeys set
    answers = '{}'::jsonb, answered_at = '{}'::jsonb, cursor = 1,
    generation = '{"status":"ociosa"}'::jsonb, plan_input = null,
    videos = '{}'::jsonb, presentation = '{}'::jsonb, progress = '{}'::jsonb, tools = '{}'::jsonb,
    privacy_version = null, privacy_ack_at = null,
    revision = v.revision + 1, reset_count = v.reset_count + 1, updated_at = now()
  where user_id = p_student;

  insert into public.admin_audit_log (actor, action, target_user_id, details)
  values (v_actor::text, 'dani.reset', p_student,
          jsonb_build_object('archive_id', v_archive, 'previous_revision', v.revision, 'reason', v_reason));
  return jsonb_build_object('archive_id', v_archive, 'revision', v.revision + 1, 'resets', v.reset_count + 1);
end;
$$;

revoke all on function public.dani_admin_reset_preview(uuid) from public, anon;
revoke all on function public.dani_admin_reset(uuid, integer, text) from public, anon;
grant execute on function public.dani_admin_reset_preview(uuid) to authenticated, service_role;
grant execute on function public.dani_admin_reset(uuid, integer, text) to authenticated, service_role;

-- ---------------------------------------------------------------------------------------------------
-- 3. Ciência do aviso de uso de dados da jornada (só o servidor; a identidade vem da sessão no app)
-- ---------------------------------------------------------------------------------------------------
create or replace function public.dani_ack_privacy(p_user uuid, p_version text, p_quiz_version text) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_rev integer;
begin
  if p_user is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if not private.has_active_access(p_user) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_version is null or p_version !~ '^[a-z0-9-]{1,40}$' or p_quiz_version is null or p_quiz_version !~ '^[a-z0-9-]{1,40}$' then
    raise exception 'invalid_payload' using errcode = '22023';
  end if;
  update public.dani_journeys set privacy_version = p_version, privacy_ack_at = now(), revision = revision + 1, updated_at = now()
    where user_id = p_user returning revision into v_rev;
  if v_rev is null then
    insert into public.dani_journeys (user_id, quiz_version, privacy_version, privacy_ack_at, revision)
    values (p_user, p_quiz_version, p_version, now(), 1)
    on conflict (user_id) do nothing
    returning revision into v_rev;
    if v_rev is null then raise exception 'revision_conflict' using errcode = '40001'; end if;
  end if;
  return v_rev;
end;
$$;
revoke all on function public.dani_ack_privacy(uuid, text, text) from public, anon, authenticated;
grant execute on function public.dani_ack_privacy(uuid, text, text) to service_role;
