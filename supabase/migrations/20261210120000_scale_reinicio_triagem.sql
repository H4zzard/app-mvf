-- MVF SCALE: reinício CONTROLADO da triagem de contas de TESTE (validação da expert e da equipe).
-- PROPOSTA LOCAL (D178). NÃO aplicar no banco remoto sem autorização expressa do responsável.
--
-- O que faz
--   * Lista de contas de teste (`scale_test_accounts`), mantida só por CLI (service_role). Só essas
--     contas podem ser reiniciadas. Nunca em massa: uma conta por chamada.
--   * `scale_admin_reset_preview` / `scale_admin_reset_triage`: chamadas com a sessão da EQUIPE
--     (papel admin conferido no banco), auditadas. Arquivam a jornada SCALE atual em
--     `scale_journey_archive` (recuperável, sem acesso pela API) e devolvem a conta ao início do
--     primeiro acesso: triagem vazia, vídeos pendentes, aviso de dados sem ciência, sem plano SCALE.
--   * Proteção contra aparelho antigo: a revisão da triagem só cresce (a linha é reiniciada no lugar)
--     e o plano novo começa ACIMA da última revisão do plano anterior (`record_revision_floor` →
--     `scale_records.base_revision`). Quem ainda tem a jornada antiga na tela recebe conflito.
--
-- NÃO apaga: conta Auth, matrícula/compra, papéis, grupo (scale_rollout), plano antigo, histórico de
--   planos SCALE (scale_plan_history), conversas da Nina, outras funcionalidades, outras alunas.
-- Dependências: 20261208120000_scale_persistencia.sql. Idempotente. Não muda `scale_schema_version`
--   (o app continua compatível com e sem esta migration; sem ela, o reinício fica indisponível).

alter table public.scale_triage add column if not exists record_revision_floor integer not null default 0
  check (record_revision_floor >= 0);
alter table public.scale_records add column if not exists base_revision integer not null default 0
  check (base_revision >= 0);

-- Contas de teste autorizadas (uma linha por conta). Só CLI/service_role escreve.
create table if not exists public.scale_test_accounts (
  user_id uuid primary key references auth.users (id) on delete cascade,
  label text not null check (label ~ '^[a-z0-9-]{1,40}$'),
  granted_by text not null check (char_length(granted_by) between 3 and 80),
  created_at timestamptz not null default now()
);

-- Jornadas arquivadas pelo reinício (recuperáveis por SQL, pela administração). Sem acesso pela API.
create table if not exists public.scale_journey_archive (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  archived_at timestamptz not null default now(),
  actor uuid not null,
  reason text not null check (char_length(reason) between 3 and 200),
  triage jsonb,
  team jsonb,
  record jsonb
);
create index if not exists scale_journey_archive_user on public.scale_journey_archive (user_id, archived_at desc);

alter table public.scale_test_accounts enable row level security;
alter table public.scale_journey_archive enable row level security;
revoke all on table public.scale_test_accounts, public.scale_journey_archive from public, anon, authenticated;
grant all on table public.scale_test_accounts, public.scale_journey_archive to service_role;

-- Grava o ScaleRecord. Igual à versão anterior, com UMA mudança: o primeiro plano depois de um
-- reinício começa acima da revisão do plano arquivado (base_revision), para que um aparelho antigo
-- nunca coincida com a revisão do plano novo.
create or replace function public.scale_save_record(
  p_user uuid,
  p_expected_revision integer,
  p_kind text,
  p_journey_id text,
  p_engine_version text,
  p_methodology_version text,
  p_triage_version text,
  p_plan_input jsonb,
  p_progress jsonb,
  p_workspace jsonb
) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_current integer;
  v_floor integer;
  v_next integer;
begin
  if p_user is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if not private.has_active_access(p_user) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_kind not in ('plano', 'estado') then raise exception 'invalid_payload' using errcode = '22023'; end if;

  select r.revision into v_current from public.scale_records r where r.user_id = p_user for update;
  if coalesce(v_current, 0) <> p_expected_revision then
    raise exception 'revision_conflict' using errcode = '40001';
  end if;
  if v_current is null and p_kind <> 'plano' then
    raise exception 'record_missing' using errcode = 'P0002';
  end if;

  if v_current is null then
    select coalesce(t.record_revision_floor, 0) into v_floor from public.scale_triage t where t.user_id = p_user;
    v_floor := coalesce(v_floor, 0);
    v_next := v_floor + 1;
    begin
      insert into public.scale_records
        (user_id, revision, base_revision, journey_id, engine_version, methodology_version, triage_version, plan_input, progress, workspace, updated_at)
      values
        (p_user, v_next, v_floor, p_journey_id, p_engine_version, p_methodology_version, p_triage_version, p_plan_input, p_progress, p_workspace, now());
    exception when unique_violation then
      raise exception 'revision_conflict' using errcode = '40001';
    end;
  else
    v_next := v_current + 1;
    update public.scale_records set
      revision = v_next,
      journey_id = p_journey_id,
      engine_version = p_engine_version,
      methodology_version = p_methodology_version,
      triage_version = p_triage_version,
      plan_input = p_plan_input,
      progress = p_progress,
      workspace = p_workspace,
      updated_at = now()
    where user_id = p_user;
  end if;

  if p_kind = 'plano' then
    insert into public.scale_plan_history (user_id, record_revision, journey_id, engine_version, methodology_version, triage_version, plan_input)
    values (p_user, v_next, p_journey_id, p_engine_version, p_methodology_version, p_triage_version, p_plan_input);
    update public.scale_triage
      set status = 'completed',
          generation = jsonb_build_object('status', 'concluida', 'journeyId', p_journey_id, 'finishedAt', now()),
          updated_at = now()
      where user_id = p_user;
  end if;
  return v_next;
end;
$$;

-- Prévia do reinício (o que será reiniciado/preservado). Admin, auditada.
create or replace function public.scale_admin_reset_preview(p_student uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid();
begin
  if v_actor is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if not private.has_staff_role(v_actor, array['admin']) then raise exception 'forbidden' using errcode = '42501'; end if;
  if not exists (select 1 from public.profiles where user_id = p_student) then raise exception 'not_found' using errcode = 'P0002'; end if;

  insert into public.admin_audit_log (actor, action, target_user_id, details)
  values (v_actor::text, 'scale.reset.preview', p_student, '{}'::jsonb);

  return jsonb_build_object(
    'is_test_account', exists (select 1 from public.scale_test_accounts a where a.user_id = p_student),
    'test_label', (select a.label from public.scale_test_accounts a where a.user_id = p_student),
    'triage_status', (select t.status from public.scale_triage t where t.user_id = p_student),
    'triage_answered', (select (select count(*) from jsonb_object_keys(t.answers)) from public.scale_triage t where t.user_id = p_student),
    'triage_revision', coalesce((select t.revision from public.scale_triage t where t.user_id = p_student), 0),
    'privacy_version', (select t.privacy_version from public.scale_triage t where t.user_id = p_student),
    'has_team_answers', exists (select 1 from public.scale_team_answers a where a.user_id = p_student),
    'has_record', exists (select 1 from public.scale_records r where r.user_id = p_student),
    'record_revision', coalesce((select r.revision from public.scale_records r where r.user_id = p_student), 0),
    'history_count', (select count(*) from public.scale_plan_history h where h.user_id = p_student),
    'has_old_plan', exists (select 1 from public.user_plan_snapshots s where s.user_id = p_student and s.is_active),
    'archives', (select count(*) from public.scale_journey_archive x where x.user_id = p_student)
  );
end;
$$;

-- Reinício de UMA conta de teste. Admin; transação única; trava por conta; revisões esperadas (vindas
-- da prévia) impedem execução repetida ou concorrente; arquiva antes de reiniciar; auditado.
create or replace function public.scale_admin_reset_triage(
  p_student uuid,
  p_expected_triage_revision integer,
  p_expected_record_revision integer,
  p_reason text
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid();
  v_triage public.scale_triage%rowtype;
  v_record public.scale_records%rowtype;
  v_team jsonb;
  v_archive bigint;
  v_floor integer;
  v_new_revision integer;
begin
  if v_actor is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if not private.has_staff_role(v_actor, array['admin']) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_reason is null or char_length(trim(p_reason)) < 3 or char_length(p_reason) > 200 then
    raise exception 'invalid_payload' using errcode = '22023';
  end if;
  if not exists (select 1 from public.scale_test_accounts a where a.user_id = p_student) then
    raise exception 'not_test_account' using errcode = '42501';
  end if;

  -- Uma operação por conta de cada vez (outra chamada simultânea espera e depois vê a revisão nova).
  perform pg_advisory_xact_lock(hashtextextended('scale_reset:' || p_student::text, 0));

  select * into v_triage from public.scale_triage t where t.user_id = p_student for update;
  select * into v_record from public.scale_records r where r.user_id = p_student for update;
  if coalesce(v_triage.revision, 0) <> p_expected_triage_revision or coalesce(v_record.revision, 0) <> p_expected_record_revision then
    raise exception 'revision_conflict' using errcode = '40001';
  end if;
  if v_triage.user_id is null and v_record.user_id is null then
    raise exception 'nothing_to_reset' using errcode = 'P0002';
  end if;

  select a.answers into v_team from public.scale_team_answers a where a.user_id = p_student;

  insert into public.scale_journey_archive (user_id, actor, reason, triage, team, record)
  values (
    p_student, v_actor, trim(p_reason),
    case when v_triage.user_id is null then null else to_jsonb(v_triage) - 'user_id' end,
    v_team,
    case when v_record.user_id is null then null else to_jsonb(v_record) - 'user_id' end
  )
  returning id into v_archive;

  v_floor := greatest(coalesce(v_triage.record_revision_floor, 0), coalesce(v_record.revision, 0));

  if v_triage.user_id is null then
    insert into public.scale_triage (user_id, status, triage_version, revision, record_revision_floor, updated_at)
    values (p_student, 'draft', coalesce(v_record.triage_version, 'reiniciada'), 1, v_floor, now());
    v_new_revision := 1;
  else
    update public.scale_triage set
      status = 'draft',
      answers = '{}'::jsonb,
      setup = '{}'::jsonb,
      videos = '{}'::jsonb,
      cursor = 'video_boas_vindas',
      privacy_version = null,
      privacy_ack_at = null,
      generation = '{"status":"ociosa"}'::jsonb,
      revision = v_triage.revision + 1,
      record_revision_floor = v_floor,
      updated_at = now()
    where user_id = p_student
    returning revision into v_new_revision;
  end if;

  delete from public.scale_team_answers where user_id = p_student;
  delete from public.scale_records where user_id = p_student;

  insert into public.admin_audit_log (actor, action, target_user_id, details)
  values (v_actor::text, 'scale.reset', p_student,
          jsonb_build_object('archive_id', v_archive, 'had_record', v_record.user_id is not null, 'reason', trim(p_reason)));

  return jsonb_build_object('archive_id', v_archive, 'triage_revision', v_new_revision, 'record_floor', v_floor);
end;
$$;

revoke all on function public.scale_save_record(uuid, integer, text, text, text, text, text, jsonb, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.scale_save_record(uuid, integer, text, text, text, text, text, jsonb, jsonb, jsonb) to service_role;
revoke all on function public.scale_admin_reset_preview(uuid) from public, anon;
revoke all on function public.scale_admin_reset_triage(uuid, integer, integer, text) from public, anon;
grant execute on function public.scale_admin_reset_preview(uuid) to authenticated, service_role;
grant execute on function public.scale_admin_reset_triage(uuid, integer, integer, text) to authenticated, service_role;
