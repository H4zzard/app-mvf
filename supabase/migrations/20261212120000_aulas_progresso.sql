-- =====================================================================
-- Aulas oficiais (R2): progresso, aulas concluídas e favoritas (D183).
-- PROPOSTA LOCAL: não aplicada em nenhum banco remoto. Incremental (não altera nada existente).
--
-- - Tabelas com RLS LIGADA e SEM política: ninguém lê/grava direto pela API.
-- - Leitura e escrita só por funções SECURITY DEFINER que derivam a identidade da SESSÃO
--   (auth.uid()), nunca de parâmetro, e exigem acesso ativo (private.has_active_access:
--   compra ativa, liberação manual ou papel de equipe). Revogada = recusada.
-- - O ID da aula é validado no servidor do app contra o catálogo oficial; aqui só o formato.
-- - Progresso NÃO conclui tarefa do plano nem da jornada SCALE (regra do motor intacta).
-- =====================================================================

create table if not exists public.lesson_progress (
  user_id uuid not null references auth.users (id) on delete cascade,
  lesson_id text not null check (lesson_id ~ '^l-[a-z0-9-]{1,60}$'),
  position_sec integer not null default 0 check (position_sec between 0 and 86400),
  duration_sec integer check (duration_sec is null or duration_sec between 1 and 86400),
  -- Maior percentual já alcançado (não diminui ao voltar o vídeo).
  watched_pct smallint not null default 0 check (watched_pct between 0 and 100),
  completed_at timestamptz,
  last_watched_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, lesson_id)
);

create index if not exists lesson_progress_recent_idx on public.lesson_progress (user_id, last_watched_at desc);

create table if not exists public.lesson_favorites (
  user_id uuid not null references auth.users (id) on delete cascade,
  lesson_id text not null check (lesson_id ~ '^l-[a-z0-9-]{1,60}$'),
  created_at timestamptz not null default now(),
  primary key (user_id, lesson_id)
);

alter table public.lesson_progress enable row level security;
alter table public.lesson_favorites enable row level security;
revoke all on public.lesson_progress, public.lesson_favorites from anon, authenticated;

-- ---------------------------------------------------------------------
-- Auxiliar: sessão + acesso ativo + formato do ID (falha fechado).
-- ---------------------------------------------------------------------
create or replace function private.lesson_actor(p_lesson_id text)
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then raise exception 'unauthenticated' using errcode = '28000'; end if;
  if not private.has_active_access(v_user) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_lesson_id is not null and p_lesson_id !~ '^l-[a-z0-9-]{1,60}$' then
    raise exception 'invalid_lesson' using errcode = '22023';
  end if;
  return v_user;
end;
$$;

revoke all on function private.lesson_actor(text) from public, anon;
grant execute on function private.lesson_actor(text) to authenticated, service_role;

-- ---------------------------------------------------------------------
-- Estado da própria aluna (para “Continuar assistindo”, progresso e favoritas).
-- ---------------------------------------------------------------------
create or replace function public.my_lesson_state()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user uuid := private.lesson_actor(null);
begin
  if v_user is distinct from auth.uid() then raise exception 'forbidden' using errcode = '42501'; end if;
  return jsonb_build_object(
    'progress', coalesce((
      select jsonb_agg(jsonb_build_object(
        'lesson_id', p.lesson_id, 'position_sec', p.position_sec, 'duration_sec', p.duration_sec,
        'watched_pct', p.watched_pct, 'completed_at', p.completed_at, 'last_watched_at', p.last_watched_at
      ) order by p.last_watched_at desc)
      from (select * from public.lesson_progress where user_id = v_user order by last_watched_at desc limit 500) p
    ), '[]'::jsonb),
    'favorites', coalesce((
      select jsonb_agg(f.lesson_id order by f.created_at desc)
      from (select * from public.lesson_favorites where user_id = v_user order by created_at desc limit 500) f
    ), '[]'::jsonb)
  );
end;
$$;

-- ---------------------------------------------------------------------
-- Posição assistida (chamada a cada ~30 s tocando, ao pausar, ao terminar e ao sair da tela).
-- ---------------------------------------------------------------------
create or replace function public.lesson_progress_save(p_lesson_id text, p_position_sec integer, p_duration_sec integer)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user uuid := private.lesson_actor(p_lesson_id);
  v_pos integer;
  v_dur integer;
  v_pct smallint;
  v_row public.lesson_progress;
begin
  if p_lesson_id is null then raise exception 'invalid_lesson' using errcode = '22023'; end if;
  if v_user is distinct from auth.uid() then raise exception 'forbidden' using errcode = '42501'; end if;
  v_dur := case when p_duration_sec between 1 and 86400 then p_duration_sec else null end;
  v_pos := greatest(0, least(coalesce(p_position_sec, 0), coalesce(v_dur, 86400)));
  v_pct := case when v_dur is null then 0 else least(100, floor(v_pos * 100.0 / v_dur))::smallint end;
  if not exists (select 1 from public.lesson_progress where user_id = v_user and lesson_id = p_lesson_id)
     and (select count(*) from public.lesson_progress where user_id = v_user) >= 500 then
    raise exception 'limit' using errcode = '54000';
  end if;
  insert into public.lesson_progress as lp (user_id, lesson_id, position_sec, duration_sec, watched_pct, last_watched_at, updated_at)
  values (v_user, p_lesson_id, v_pos, v_dur, v_pct, now(), now())
  on conflict (user_id, lesson_id) do update
    set position_sec = excluded.position_sec,
        duration_sec = coalesce(excluded.duration_sec, lp.duration_sec),
        watched_pct = greatest(lp.watched_pct, excluded.watched_pct),
        last_watched_at = now(),
        updated_at = now()
  returning * into v_row;
  return jsonb_build_object('lesson_id', v_row.lesson_id, 'position_sec', v_row.position_sec, 'watched_pct', v_row.watched_pct,
    'completed_at', v_row.completed_at, 'last_watched_at', v_row.last_watched_at);
end;
$$;

-- ---------------------------------------------------------------------
-- Concluir / desmarcar uma AULA (só a aula; nunca tarefa prática do plano).
-- ---------------------------------------------------------------------
create or replace function public.lesson_set_completed(p_lesson_id text, p_done boolean)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user uuid := private.lesson_actor(p_lesson_id);
  v_row public.lesson_progress;
begin
  if p_lesson_id is null or p_done is null then raise exception 'invalid_lesson' using errcode = '22023'; end if;
  if v_user is distinct from auth.uid() then raise exception 'forbidden' using errcode = '42501'; end if;
  if not exists (select 1 from public.lesson_progress where user_id = v_user and lesson_id = p_lesson_id)
     and (select count(*) from public.lesson_progress where user_id = v_user) >= 500 then
    raise exception 'limit' using errcode = '54000';
  end if;
  insert into public.lesson_progress as lp (user_id, lesson_id, completed_at, last_watched_at, updated_at)
  values (v_user, p_lesson_id, case when p_done then now() else null end, now(), now())
  on conflict (user_id, lesson_id) do update
    set completed_at = case when p_done then coalesce(lp.completed_at, now()) else null end,
        updated_at = now()
  returning * into v_row;
  return jsonb_build_object('lesson_id', v_row.lesson_id, 'completed_at', v_row.completed_at);
end;
$$;

-- ---------------------------------------------------------------------
-- Favoritar / desfavoritar.
-- ---------------------------------------------------------------------
create or replace function public.lesson_favorite_set(p_lesson_id text, p_on boolean)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_user uuid := private.lesson_actor(p_lesson_id);
begin
  if p_lesson_id is null or p_on is null then raise exception 'invalid_lesson' using errcode = '22023'; end if;
  if v_user is distinct from auth.uid() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_on then
    if (select count(*) from public.lesson_favorites where user_id = v_user) >= 500 then
      raise exception 'limit' using errcode = '54000';
    end if;
    insert into public.lesson_favorites (user_id, lesson_id) values (v_user, p_lesson_id) on conflict do nothing;
  else
    delete from public.lesson_favorites where user_id = v_user and lesson_id = p_lesson_id;
  end if;
  return p_on;
end;
$$;

revoke all on function public.my_lesson_state() from public, anon;
revoke all on function public.lesson_progress_save(text, integer, integer) from public, anon;
revoke all on function public.lesson_set_completed(text, boolean) from public, anon;
revoke all on function public.lesson_favorite_set(text, boolean) from public, anon;
grant execute on function public.my_lesson_state() to authenticated, service_role;
grant execute on function public.lesson_progress_save(text, integer, integer) to authenticated, service_role;
grant execute on function public.lesson_set_completed(text, boolean) to authenticated, service_role;
grant execute on function public.lesson_favorite_set(text, boolean) to authenticated, service_role;
