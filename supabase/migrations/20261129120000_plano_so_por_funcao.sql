-- Plano, progresso e onboarding: escrita SÓ pelas funções (PROPOSTA LOCAL; aplicar só com autorização).
--
-- Por quê (auditoria P2-4): as três funções rodavam como `security invoker`, então a aluna precisava
-- de INSERT/UPDATE diretos nas tabelas — e podia gravar qualquer plano/progresso dela pela API,
-- sem as validações das funções ("o plano é gerado no servidor; nunca aceitar plano do cliente").
--
-- O que muda:
--  1. As funções passam a `security definer` com `search_path = ''` e checam EXPLICITAMENTE
--     login e acesso ativo (antes quem barrava era a RLS, que não vale dentro de security definer).
--     A lógica de cada função é a mesma de 20261121120000.
--  2. A aluna perde INSERT/UPDATE diretos nas três tabelas; continua LENDO as próprias linhas (RLS).
-- Dados existentes não são alterados. Idempotente. Reverter: devolver os grants de 20261121120000
-- (linhas 350-352) e recriar as funções como `security invoker`.

create or replace function public.apply_onboarding(
  p_answers jsonb,
  p_onboarding_version integer,
  p_engine_version text,
  p_task_ids text[],
  p_plan jsonb,
  p_expected_revision integer
) returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_current integer;
begin
  if v_user is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  if not private.has_active_access(v_user) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select s.revision into v_current
  from public.user_plan_snapshots s
  where s.user_id = v_user and s.is_active
  for update;

  v_current := coalesce(v_current, 0);
  if v_current <> p_expected_revision then
    raise exception 'revision_conflict' using errcode = '40001';
  end if;

  update public.user_plan_snapshots set is_active = false
  where user_id = v_user and is_active;

  insert into public.user_plan_snapshots
    (user_id, revision, is_active, engine_version, onboarding_version, answers, task_ids, plan)
  values
    (v_user, v_current + 1, true, p_engine_version, p_onboarding_version, p_answers, p_task_ids, p_plan);

  insert into public.onboarding_submissions (user_id, answers, onboarding_version, status, completed_at, updated_at)
  values (v_user, p_answers, p_onboarding_version, 'completed', now(), now())
  on conflict (user_id) do update
    set answers = excluded.answers,
        onboarding_version = excluded.onboarding_version,
        status = 'completed',
        completed_at = now(),
        updated_at = now();

  return v_current + 1;
end;
$$;

create or replace function public.save_onboarding_draft(p_answers jsonb, p_onboarding_version integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  if not private.has_active_access(v_user) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  insert into public.onboarding_submissions (user_id, answers, onboarding_version, status, updated_at)
  values (v_user, p_answers, p_onboarding_version, 'draft', now())
  on conflict (user_id) do update
    set answers = excluded.answers,
        onboarding_version = excluded.onboarding_version,
        updated_at = now()
    where public.onboarding_submissions.status = 'draft';
end;
$$;

create or replace function public.set_task_status(p_task_id text, p_status text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  if not private.has_active_access(v_user) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_status = 'in_progress' then
    update public.user_task_progress
      set status = 'pending', updated_at = now()
    where user_id = v_user and status = 'in_progress' and task_id <> p_task_id;
  end if;
  insert into public.user_task_progress (user_id, task_id, status, completed_at, updated_at)
  values (
    v_user, p_task_id, p_status,
    case when p_status = 'completed' then now() else null end,
    now()
  )
  on conflict (user_id, task_id) do update
    set status = excluded.status,
        completed_at = case
          when excluded.status = 'completed'
            then coalesce(public.user_task_progress.completed_at, now())
          else null end,
        updated_at = now();
end;
$$;

revoke all on function public.apply_onboarding(jsonb, integer, text, text[], jsonb, integer) from public, anon;
revoke all on function public.save_onboarding_draft(jsonb, integer) from public, anon;
revoke all on function public.set_task_status(text, text) from public, anon;
grant execute on function public.apply_onboarding(jsonb, integer, text, text[], jsonb, integer) to authenticated;
grant execute on function public.save_onboarding_draft(jsonb, integer) to authenticated;
grant execute on function public.set_task_status(text, text) to authenticated;

-- A aluna só LÊ (RLS continua filtrando as próprias linhas); escrita só pelas funções acima.
revoke insert, update, delete on public.onboarding_submissions, public.user_plan_snapshots, public.user_task_progress from authenticated;

notify pgrst, 'reload schema';
