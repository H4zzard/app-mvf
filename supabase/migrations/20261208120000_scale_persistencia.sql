-- MVF SCALE: persistência autenticada da triagem, do plano, do progresso e do espaço de trabalho.
-- PROPOSTA LOCAL (Etapa 06). NÃO aplicar no banco remoto sem autorização expressa do responsável.
--
-- Finalidade
--   Guardar no banco o que hoje vive só em memória (src/lib/plano-scale/storage.ts → ScaleRecord):
--   rascunho e respostas da triagem, dados da equipe (separados), estado dos vídeos e ciência do aviso
--   de dados, o plano (= entradas validadas + versões; o plano em si é recalculado pelo motor),
--   progresso, espaço de trabalho, estado da geração e o histórico de planos gerados.
--
-- Modelo de autorização (D162)
--   * O motor do plano é TypeScript: as regras (B28 antes da venda, tarefas bloqueadas,
--     aplicabilidade) NÃO existem em SQL. Por isso a aluna NÃO escreve nem lê estas tabelas pela
--     API: nenhum privilégio para anon/authenticated; RLS ligada e sem políticas (nega tudo).
--   * Escrita e leitura só pelo SERVIDOR (service_role), depois de reautorizar a aluna
--     (authorizeMemberAction) e validar a ação no motor. As funções conferem de novo o acesso
--     ativo (private.has_active_access) e a revisão (concorrência otimista).
--   * Dados da equipe (WhatsApp, ocupação, renda, objetivo) ficam em tabela própria.
--
-- Dependências: 20261121120000 (private.has_active_access, admin_audit_log, auth.users).
-- Impacto: só cria objetos novos; não altera nem apaga dados existentes. Idempotente.
-- Recuperação: as tabelas novas podem ficar paradas (a feature flag desligada volta ao fluxo
--   anterior). NÃO há rollback destrutivo automático; remover objetos exige decisão e backup.

-- ---------------------------------------------------------------------
-- Tabelas
-- ---------------------------------------------------------------------

-- Triagem: rascunho e entrega (uma linha por aluna). Sem os dados da equipe.
create table if not exists public.scale_triage (
  user_id uuid primary key references auth.users (id) on delete cascade,
  status text not null default 'draft' check (status in ('draft', 'completed')),
  triage_version text not null,
  -- Respostas que a aluna deu (exceto 3–6). "Pendente" = ausente; "não se aplica" é decidido
  -- de novo pelo servidor ao montar o plano (respostas inaplicáveis nunca chegam ao motor).
  answers jsonb not null default '{}'::jsonb,
  -- Estruturação da conta (nome, @, bio, conferências) — mesma fonte do kit do perfil.
  setup jsonb not null default '{}'::jsonb,
  -- Vídeos do primeiro acesso: { boas_vindas: {...}, tribo: {...} }.
  videos jsonb not null default '{}'::jsonb,
  -- Onde ela parou no fluxo (retomada em outro aparelho).
  cursor text not null default 'video_boas_vindas' check (cursor ~ '^[a-z_:0-9]{1,60}$'),
  privacy_version text,
  privacy_ack_at timestamptz,
  -- Estado da tela "Gerando seu plano" (ociosa | em_andamento | concluida | falhou).
  generation jsonb not null default '{"status":"ociosa"}'::jsonb,
  revision integer not null default 0 check (revision >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint scale_triage_answers_obj check (jsonb_typeof(answers) = 'object'),
  constraint scale_triage_size check (pg_column_size(answers) + pg_column_size(setup) + pg_column_size(videos) < 65536)
);

-- Perguntas 3–6 (só para a equipe; nunca entram no motor).
create table if not exists public.scale_team_answers (
  user_id uuid primary key references auth.users (id) on delete cascade,
  triage_version text not null,
  answers jsonb not null default '{}'::jsonb check (jsonb_typeof(answers) = 'object'),
  updated_at timestamptz not null default now()
);

-- Plano ativo + progresso + espaço de trabalho (ScaleRecord). Uma linha por aluna.
create table if not exists public.scale_records (
  user_id uuid primary key references auth.users (id) on delete cascade,
  revision integer not null check (revision > 0),
  journey_id text not null check (journey_id ~ '^[0-9a-f]{8}$'),
  engine_version text not null,
  methodology_version text not null,
  triage_version text not null,
  plan_input jsonb not null check (jsonb_typeof(plan_input) = 'object'),
  progress jsonb not null check (jsonb_typeof(progress) = 'object'),
  workspace jsonb not null check (jsonb_typeof(workspace) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint scale_records_size check (pg_column_size(progress) + pg_column_size(workspace) < 524288)
);

-- Histórico de planos gerados (nunca sobrescrito): permite auditar replanejamentos.
create table if not exists public.scale_plan_history (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  record_revision integer not null,
  journey_id text not null,
  engine_version text not null,
  methodology_version text not null,
  triage_version text not null,
  plan_input jsonb not null,
  created_at timestamptz not null default now()
);
create index if not exists scale_plan_history_user on public.scale_plan_history (user_id, created_at desc);

-- Ativação controlada por conta (grupo de homologação / lançamento gradual). Só a equipe, por CLI.
create table if not exists public.scale_rollout (
  user_id uuid primary key references auth.users (id) on delete cascade,
  cohort text not null check (cohort ~ '^[a-z0-9-]{1,40}$'),
  enabled boolean not null default true,
  granted_by text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.scale_triage enable row level security;
alter table public.scale_team_answers enable row level security;
alter table public.scale_records enable row level security;
alter table public.scale_plan_history enable row level security;
alter table public.scale_rollout enable row level security;

-- Nenhum acesso direto pela API para alunas (nem leitura): tudo passa pelo servidor.
revoke all on table public.scale_triage, public.scale_team_answers, public.scale_records,
  public.scale_plan_history, public.scale_rollout from public, anon, authenticated;
grant all on table public.scale_triage, public.scale_team_answers, public.scale_records,
  public.scale_plan_history, public.scale_rollout to service_role;

-- ---------------------------------------------------------------------
-- Funções (security definer, search_path vazio, só service_role)
-- ---------------------------------------------------------------------

-- Versão do schema SCALE (o servidor confere antes de ativar a persistência).
create or replace function public.scale_schema_version() returns integer
language sql immutable set search_path = '' as $$ select 1 $$;

-- Leitura do estado completo de UMA aluna (o servidor decide o que devolver ao navegador).
create or replace function public.scale_load(p_user uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'triage', (select to_jsonb(t) - 'user_id' from public.scale_triage t where t.user_id = p_user),
    'team', (select a.answers from public.scale_team_answers a where a.user_id = p_user),
    'record', (select to_jsonb(r) - 'user_id' from public.scale_records r where r.user_id = p_user),
    'rollout', (select to_jsonb(o) - 'user_id' from public.scale_rollout o where o.user_id = p_user)
  );
$$;

-- Rascunho da triagem (com concorrência otimista). Devolve a nova revisão.
create or replace function public.scale_save_draft(
  p_user uuid,
  p_expected_revision integer,
  p_triage_version text,
  p_answers jsonb,
  p_setup jsonb,
  p_team jsonb,
  p_videos jsonb,
  p_cursor text,
  p_privacy_version text,
  p_privacy_ack_at timestamptz
) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_current integer;
begin
  if p_user is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if not private.has_active_access(p_user) then raise exception 'forbidden' using errcode = '42501'; end if;
  if jsonb_typeof(p_answers) <> 'object' or jsonb_typeof(p_setup) <> 'object' or jsonb_typeof(p_team) <> 'object' or jsonb_typeof(p_videos) <> 'object' then
    raise exception 'invalid_payload' using errcode = '22023';
  end if;

  select t.revision into v_current from public.scale_triage t where t.user_id = p_user for update;
  if coalesce(v_current, 0) <> p_expected_revision then
    raise exception 'revision_conflict' using errcode = '40001';
  end if;

  if v_current is null then
    begin
      insert into public.scale_triage (user_id, status, triage_version, answers, setup, videos, cursor, privacy_version, privacy_ack_at, revision, updated_at)
      values (p_user, 'draft', p_triage_version, p_answers, p_setup, p_videos, p_cursor, p_privacy_version, p_privacy_ack_at, 1, now());
    exception when unique_violation then
      -- Outra gravação criou a linha ao mesmo tempo: nunca sobrescrever em silêncio.
      raise exception 'revision_conflict' using errcode = '40001';
    end;
  else
    update public.scale_triage t set
      triage_version = p_triage_version,
      answers = p_answers,
      setup = p_setup,
      videos = p_videos,
      cursor = p_cursor,
      -- A ciência do aviso nunca é apagada por um rascunho posterior.
      privacy_version = coalesce(p_privacy_version, t.privacy_version),
      privacy_ack_at = coalesce(p_privacy_ack_at, t.privacy_ack_at),
      revision = t.revision + 1,
      updated_at = now()
    where t.user_id = p_user;
  end if;

  insert into public.scale_team_answers (user_id, triage_version, answers, updated_at)
  values (p_user, p_triage_version, p_team, now())
  on conflict (user_id) do update set triage_version = excluded.triage_version, answers = excluded.answers, updated_at = now();

  return coalesce(v_current, 0) + 1;
end;
$$;

-- Estado da geração (em andamento / falhou) sem tocar no plano válido.
create or replace function public.scale_set_generation(p_user uuid, p_generation jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_user is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if not private.has_active_access(p_user) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_generation ->> 'status' not in ('ociosa', 'em_andamento', 'concluida', 'falhou') then
    raise exception 'invalid_payload' using errcode = '22023';
  end if;
  update public.scale_triage set generation = p_generation, updated_at = now() where user_id = p_user;
  if not found then raise exception 'triage_missing' using errcode = 'P0002'; end if;
end;
$$;

-- Grava o ScaleRecord (geração, progresso ou espaço de trabalho) numa transação.
-- p_kind = 'plano' também registra o histórico, marca a triagem como entregue e a geração concluída.
-- Concorrência: só grava se a revisão atual = p_expected_revision (0 = ainda não existe).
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
  v_next := coalesce(v_current, 0) + 1;

  if v_current is null then
    begin
      insert into public.scale_records
        (user_id, revision, journey_id, engine_version, methodology_version, triage_version, plan_input, progress, workspace, updated_at)
      values
        (p_user, v_next, p_journey_id, p_engine_version, p_methodology_version, p_triage_version, p_plan_input, p_progress, p_workspace, now());
    exception when unique_violation then
      raise exception 'revision_conflict' using errcode = '40001';
    end;
  else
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

-- ---------------------------------------------------------------------
-- Gestão (Marco 06.4): chamadas com a sessão da EQUIPE (authenticated). O banco confere o papel
-- (defesa em profundidade além de `can()` no app) e registra cada leitura em admin_audit_log.
-- Matriz: docs/SCALE_SEGURANCA.md. Ver jornada: admin/support/expert. Dados da equipe (3–6): só admin.
-- ---------------------------------------------------------------------

create or replace function private.has_staff_role(p_user uuid, p_roles text[])
returns boolean language sql stable security definer set search_path = '' as $$
  select p_user is not null and exists (select 1 from public.user_roles r where r.user_id = p_user and r.role = any (p_roles));
$$;
revoke all on function private.has_staff_role(uuid, text[]) from public, anon;
grant execute on function private.has_staff_role(uuid, text[]) to authenticated, service_role;

drop function if exists public.scale_admin_list(text, integer, integer);

-- Lista resumida (sem respostas, sem dados da equipe). Busca por e-mail/nome com curingas escapados.
create or replace function public.scale_admin_list(p_search text, p_limit integer, p_offset integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid();
  v_term text := replace(replace(replace(coalesce(p_search, ''), '\', '\\'), '%', '\%'), '_', '\_');
  v_out jsonb;
begin
  if v_actor is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if not private.has_staff_role(v_actor, array['admin', 'support', 'expert']) then raise exception 'forbidden' using errcode = '42501'; end if;
  if char_length(coalesce(p_search, '')) > 80 then raise exception 'invalid_payload' using errcode = '22023'; end if;

  select coalesce(jsonb_agg(x order by x ->> 'updated_at' desc nulls last), '[]'::jsonb) into v_out from (
    select jsonb_build_object(
      'user_id', p.user_id,
      'display_name', p.display_name,
      'email', p.email,
      'has_access', private.has_active_access(p.user_id),
      'triage_status', t.status,
      'record_revision', r.revision,
      'methodology_version', r.methodology_version,
      'updated_at', greatest(t.updated_at, r.updated_at),
      'rollout', coalesce(o.enabled, false)
    ) as x
    from public.profiles p
    left join public.scale_triage t on t.user_id = p.user_id
    left join public.scale_records r on r.user_id = p.user_id
    left join public.scale_rollout o on o.user_id = p.user_id
    where (t.user_id is not null or r.user_id is not null)
      and (v_term = '' or p.email ilike '%' || v_term || '%' or p.display_name ilike '%' || v_term || '%')
    order by greatest(t.updated_at, r.updated_at) desc nulls last
    limit least(greatest(coalesce(p_limit, 20), 1), 100) offset greatest(coalesce(p_offset, 0), 0)
  ) s;

  insert into public.admin_audit_log (actor, action, details)
  values (v_actor::text, 'scale.list', jsonb_build_object('search', p_search <> '', 'offset', p_offset));
  return v_out;
end;
$$;

-- Detalhe de UMA aluna: triagem (respostas do plano), plano e progresso. Dados da equipe só com
-- p_include_team = true E papel admin. Toda leitura auditada (com a indicação de dados sensíveis).
create or replace function public.scale_admin_detail(p_student uuid, p_include_team boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid();
  v_team boolean := coalesce(p_include_team, false);
begin
  if v_actor is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if not private.has_staff_role(v_actor, array['admin', 'support', 'expert']) then raise exception 'forbidden' using errcode = '42501'; end if;
  if v_team and not private.has_staff_role(v_actor, array['admin']) then raise exception 'forbidden' using errcode = '42501'; end if;
  if not exists (select 1 from public.profiles where user_id = p_student) then raise exception 'not_found' using errcode = 'P0002'; end if;

  insert into public.admin_audit_log (actor, action, target_user_id, details)
  values (v_actor::text, case when v_team then 'scale.detail.team' else 'scale.detail' end, p_student, '{}'::jsonb);

  return jsonb_build_object(
    'profile', (select jsonb_build_object('display_name', p.display_name, 'email', p.email, 'has_access', private.has_active_access(p.user_id)) from public.profiles p where p.user_id = p_student),
    'triage', (select to_jsonb(t) - 'user_id' from public.scale_triage t where t.user_id = p_student),
    'team', case when v_team then (select a.answers from public.scale_team_answers a where a.user_id = p_student) else null end,
    'record', (select to_jsonb(r) - 'user_id' from public.scale_records r where r.user_id = p_student),
    'history', (select coalesce(jsonb_agg(jsonb_build_object('revision', h.record_revision, 'journey_id', h.journey_id, 'methodology_version', h.methodology_version, 'created_at', h.created_at) order by h.id desc), '[]'::jsonb)
                from public.scale_plan_history h where h.user_id = p_student)
  );
end;
$$;

revoke all on function public.scale_schema_version() from public, anon, authenticated;
revoke all on function public.scale_load(uuid) from public, anon, authenticated;
revoke all on function public.scale_save_draft(uuid, integer, text, jsonb, jsonb, jsonb, jsonb, text, text, timestamptz) from public, anon, authenticated;
revoke all on function public.scale_set_generation(uuid, jsonb) from public, anon, authenticated;
revoke all on function public.scale_save_record(uuid, integer, text, text, text, text, text, jsonb, jsonb, jsonb) from public, anon, authenticated;
revoke all on function public.scale_admin_list(text, integer, integer) from public, anon;
revoke all on function public.scale_admin_detail(uuid, boolean) from public, anon;
grant execute on function public.scale_schema_version() to service_role;
grant execute on function public.scale_load(uuid) to service_role;
grant execute on function public.scale_save_draft(uuid, integer, text, jsonb, jsonb, jsonb, jsonb, text, text, timestamptz) to service_role;
grant execute on function public.scale_set_generation(uuid, jsonb) to service_role;
grant execute on function public.scale_save_record(uuid, integer, text, text, text, text, text, jsonb, jsonb, jsonb) to service_role;
grant execute on function public.scale_admin_list(text, integer, integer) to authenticated, service_role;
grant execute on function public.scale_admin_detail(uuid, boolean) to authenticated, service_role;
