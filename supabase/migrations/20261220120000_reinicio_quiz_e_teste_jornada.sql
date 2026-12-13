-- D196 · “Reiniciar quiz” para QUALQUER conta + modo de teste da jornada da Dani por conta.
-- Incremental: não apaga nada, não reinicia conta nenhuma ao ser aplicada. Depende de 20261217120000.
--
-- 1) `dani_admin_reset_preview` / `dani_admin_reset` passam a valer também para conta SEM jornada da Dani
--    (aluna antiga, aluna nova, equipe, teste). A restrição é o PAPEL de quem executa (admin), nunca o tipo da conta.
--    Sem jornada: cria a jornada vazia com `reset_count = 1` (o quiz oficial fica pendente para o próximo acesso
--    em que a jornada estiver liberada para a conta). Com jornada: arquiva e limpa, como antes.
--    Em ambos os casos guarda uma CÓPIA do questionário antigo e do plano antigo ativo no arquivo. As tabelas
--    antigas NÃO são alteradas: enquanto a jornada nova não estiver liberada para a conta, ela segue funcionando.
-- 2) `dani_test_access`: autorização TEMPORÁRIA por conta, ligada/desligada só por admin, auditada. Permite à
--    conta abrir a jornada e usar os atalhos de teste (pular vídeo, ignorar apresentação). O app lê com service
--    role (`dani_test_access_enabled`); a equipe só pela função definer com `auth.uid()`.

alter table public.dani_journey_archive add column if not exists legacy jsonb;

create table if not exists public.dani_test_access (
  user_id uuid primary key references auth.users (id) on delete cascade,
  enabled boolean not null,
  reason text not null check (char_length(reason) between 3 and 200),
  updated_by uuid not null,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
alter table public.dani_test_access enable row level security;
revoke all on table public.dani_test_access from public, anon, authenticated;
grant all on table public.dani_test_access to service_role;

-- Cópia do fluxo antigo (questionário + plano ativo) para o arquivo. Só leitura.
create or replace function private.dani_legacy_copy(p_student uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select case when o.user_id is null and s.id is null then null else jsonb_build_object(
    'onboarding', case when o.user_id is null then null else jsonb_build_object(
      'answers', o.answers, 'onboarding_version', o.onboarding_version, 'status', o.status, 'completed_at', o.completed_at, 'updated_at', o.updated_at) end,
    'plan', case when s.id is null then null else jsonb_build_object(
      'snapshot_id', s.id, 'revision', s.revision, 'engine_version', s.engine_version, 'task_ids', to_jsonb(s.task_ids), 'created_at', s.created_at) end
  ) end
  from (select 1) one
  left join public.onboarding_submissions o on o.user_id = p_student
  left join public.user_plan_snapshots s on s.user_id = p_student and s.is_active;
$$;
revoke all on function private.dani_legacy_copy(uuid) from public, anon, authenticated;

create or replace function public.dani_admin_reset_preview(p_student uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid();
  v public.dani_journeys%rowtype;
  v_legacy jsonb;
  v_test jsonb;
begin
  if v_actor is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if not private.has_staff_role(v_actor, array['admin']) then raise exception 'forbidden' using errcode = '42501'; end if;
  if not exists (select 1 from private.gestao_account_ids() i where i.account_id = p_student)
     and not exists (select 1 from public.profiles where user_id = p_student) then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  insert into public.admin_audit_log (actor, action, target_user_id, details)
  values (v_actor::text, 'dani.reset.preview', p_student, '{}'::jsonb);

  v_legacy := jsonb_build_object(
    'onboarding', exists (select 1 from public.onboarding_submissions o where o.user_id = p_student and o.status = 'completed'),
    'plan', exists (select 1 from public.user_plan_snapshots s where s.user_id = p_student and s.is_active));
  select jsonb_build_object('enabled', t.enabled, 'updated_at', t.updated_at) into v_test
    from public.dani_test_access t where t.user_id = p_student;

  select * into v from public.dani_journeys j where j.user_id = p_student;
  if v.user_id is null then
    return jsonb_build_object('schema', 2, 'exists', false, 'revision', 0, 'resets', 0,
      'archives', (select count(*) from public.dani_journey_archive x where x.user_id = p_student),
      'legacy', v_legacy, 'test_access', coalesce(v_test, jsonb_build_object('enabled', false)));
  end if;
  return jsonb_build_object(
    'schema', 2,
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
    'updated_at', v.updated_at,
    'legacy', v_legacy,
    'test_access', coalesce(v_test, jsonb_build_object('enabled', false))
  );
end;
$$;

create or replace function public.dani_admin_reset(p_student uuid, p_expected_revision integer, p_reason text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid();
  v public.dani_journeys%rowtype;
  v_archive bigint;
  v_reason text := trim(coalesce(p_reason, ''));
  v_legacy jsonb;
begin
  if v_actor is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if not private.has_staff_role(v_actor, array['admin']) then raise exception 'forbidden' using errcode = '42501'; end if;
  if char_length(v_reason) < 3 or char_length(v_reason) > 200 or p_expected_revision is null or p_expected_revision < 0 then
    raise exception 'invalid_payload' using errcode = '22023';
  end if;
  if not exists (select 1 from private.gestao_account_ids() i where i.account_id = p_student)
     and not exists (select 1 from public.profiles where user_id = p_student) then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  v_legacy := private.dani_legacy_copy(p_student);
  select * into v from public.dani_journeys j where j.user_id = p_student for update;

  if v.user_id is null then
    -- Conta sem jornada da Dani: o quiz oficial fica pendente (jornada vazia, época 1). Prévia vista = revisão 0.
    if p_expected_revision <> 0 then raise exception 'revision_conflict' using errcode = '40001'; end if;
    insert into public.dani_journey_archive (user_id, actor, reason, journey, team, legacy)
    values (p_student, v_actor, v_reason, '{}'::jsonb, null, v_legacy)
    returning id into v_archive;
    insert into public.dani_journeys (user_id, quiz_version, revision, reset_count)
    values (p_student, 'dani-quiz-1', 1, 1)
    on conflict (user_id) do nothing;
    if not found then raise exception 'revision_conflict' using errcode = '40001'; end if;
    insert into public.admin_audit_log (actor, action, target_user_id, details)
    values (v_actor::text, 'dani.reset', p_student,
            jsonb_build_object('archive_id', v_archive, 'previous_revision', 0, 'reason', v_reason, 'legacy', v_legacy is not null));
    return jsonb_build_object('archive_id', v_archive, 'revision', 1, 'resets', 1);
  end if;

  if v.revision <> p_expected_revision then raise exception 'revision_conflict' using errcode = '40001'; end if;

  insert into public.dani_journey_archive (user_id, actor, reason, journey, team, legacy)
  values (p_student, v_actor, v_reason, to_jsonb(v) - 'user_id',
          (select a.answers from public.dani_team_answers a where a.user_id = p_student), v_legacy)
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
          jsonb_build_object('archive_id', v_archive, 'previous_revision', v.revision, 'reason', v_reason, 'legacy', v_legacy is not null));
  return jsonb_build_object('archive_id', v_archive, 'revision', v.revision + 1, 'resets', v.reset_count + 1);
end;
$$;

revoke all on function public.dani_admin_reset_preview(uuid) from public, anon;
revoke all on function public.dani_admin_reset(uuid, integer, text) from public, anon;
grant execute on function public.dani_admin_reset_preview(uuid) to authenticated, service_role;
grant execute on function public.dani_admin_reset(uuid, integer, text) to authenticated, service_role;

-- Liga/desliga o modo de teste da jornada de UMA conta (só admin; motivo obrigatório; auditado).
create or replace function public.dani_admin_test_access_set(p_student uuid, p_enabled boolean, p_reason text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid();
  v_reason text := trim(coalesce(p_reason, ''));
begin
  if v_actor is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if not private.has_staff_role(v_actor, array['admin']) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_enabled is null or char_length(v_reason) < 3 or char_length(v_reason) > 200 then
    raise exception 'invalid_payload' using errcode = '22023';
  end if;
  if not exists (select 1 from private.gestao_account_ids() i where i.account_id = p_student)
     and not exists (select 1 from public.profiles where user_id = p_student) then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  insert into public.dani_test_access (user_id, enabled, reason, updated_by, updated_at)
  values (p_student, p_enabled, v_reason, v_actor, now())
  on conflict (user_id) do update set enabled = excluded.enabled, reason = excluded.reason, updated_by = excluded.updated_by, updated_at = now();
  insert into public.admin_audit_log (actor, action, target_user_id, details)
  values (v_actor::text, case when p_enabled then 'dani.test_access.on' else 'dani.test_access.off' end, p_student,
          jsonb_build_object('reason', v_reason));
  return jsonb_build_object('enabled', p_enabled);
end;
$$;
revoke all on function public.dani_admin_test_access_set(uuid, boolean, text) from public, anon;
grant execute on function public.dani_admin_test_access_set(uuid, boolean, text) to authenticated, service_role;

-- Leitura do app (service role), sempre com o `userId` da sessão verificada no servidor.
create or replace function public.dani_test_access_enabled(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select t.enabled from public.dani_test_access t where t.user_id = p_user), false)
     and private.has_active_access(p_user);
$$;
revoke all on function public.dani_test_access_enabled(uuid) from public, anon, authenticated;
grant execute on function public.dani_test_access_enabled(uuid) to service_role;
