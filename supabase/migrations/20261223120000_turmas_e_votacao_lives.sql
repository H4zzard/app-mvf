-- Turmas, avisos só da equipe e votação de presença nas lives (D203, pedido do operador em 22/12/2026).
-- Incremental: não apaga dado, não mexe em compra, acesso, papéis ou progresso. Depende de 20261222120000.
-- Aplicar pelo SQL Editor do Supabase. Sem ela: avisos seguem a regra da D201 e a votação aparece como indisponível.
--
-- 1) Avisos: a turma MVF lê só “avisos-mvf”; a turma SCALE lê OS DOIS (tudo do SCALE e do MVF); a equipe lê tudo.
--    O chat geral saiu do app (D202): só a equipe ainda o lê (histórico) e ninguém escreve mais nele.
-- 2) Publicar aviso: só quem tem a tag da equipe (admin, expert, support, moderator). Aluna nunca escreve.
-- 3) Votação de presença nas lives (`live_rsvps`): só a turma SCALE vota (Vou / Não vou, pode mudar). Quem tem acesso
--    vê quem confirmou (nome escolhido + tag); só a equipe vê quem respondeu “Não vou”. A live em si fica no Storage
--    (`app-config/lives.json`): o servidor do app confere que ela existe e está agendada antes de chamar o voto.
-- Segurança: tabela com RLS e SEM política; tudo por funções SECURITY DEFINER com `auth.uid()`. Resposta sem e-mail e
-- sem id de conta. Idempotente.

-- 1) Quem lê cada canal.
create or replace function private.community_can_read(p_user uuid, p_channel text)
returns boolean
language plpgsql stable security definer set search_path = '' as $$
begin
  if p_user is null or p_channel is null or p_channel not in ('geral', 'avisos-mvf', 'avisos-scale') then return false; end if;
  if private.has_staff_role(p_user, array['admin', 'expert', 'support', 'moderator']) then return true; end if;
  if not private.has_active_access(p_user) then return false; end if;
  return case p_channel
    when 'avisos-mvf' then coalesce(private.member_turma(p_user) in ('mvf', 'scale'), false)
    when 'avisos-scale' then coalesce(private.member_turma(p_user) = 'scale', false)
    else false end;
end;
$$;
revoke all on function private.community_can_read(uuid, text) from public, anon, authenticated;

-- Quem sou: publicar aviso = qualquer pessoa com a tag da equipe.
create or replace function public.community_me()
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_staff boolean;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  v_staff := private.has_staff_role(v_uid, array['admin', 'expert', 'support', 'moderator']);
  if not v_staff and not private.has_active_access(v_uid) then raise exception 'forbidden' using errcode = '42501'; end if;
  return jsonb_build_object(
    'turma', private.member_turma(v_uid),
    'staff', v_staff,
    'can_announce', v_staff,
    'can_moderate', private.has_staff_role(v_uid, array['admin', 'moderator']),
    'name', (select nullif(btrim(p.display_name), '') from public.profiles p where p.user_id = v_uid)
  );
end;
$$;

-- 2) Publica aviso: só a equipe, só nos canais de avisos. Idempotente por request_id; até 8 por minuto.
create or replace function public.community_post(p_channel text, p_body text, p_request uuid)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_body text := btrim(coalesce(p_body, ''));
  v_id bigint;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if p_request is null or char_length(v_body) < 1 or char_length(v_body) > 1000 then
    raise exception 'invalid_payload' using errcode = '22023';
  end if;
  if p_channel is null or p_channel not in ('avisos-mvf', 'avisos-scale')
     or not private.has_staff_role(v_uid, array['admin', 'expert', 'support', 'moderator']) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select m.id into v_id from public.community_messages m where m.request_id = p_request and m.author_id = v_uid;
  if v_id is not null then return jsonb_build_object('id', v_id, 'duplicate', true); end if;
  if (select count(*) from public.community_messages m where m.author_id = v_uid and m.created_at > now() - interval '1 minute') >= 8 then
    raise exception 'rate_limited' using errcode = '54000';
  end if;
  insert into public.community_messages (channel, author_id, body, request_id)
  values (p_channel, v_uid, v_body, p_request)
  returning id into v_id;
  return jsonb_build_object('id', v_id, 'duplicate', false);
end;
$$;

-- 3) Votação de presença nas lives.
create table if not exists public.live_rsvps (
  live_id text not null check (live_id ~ '^lv-[a-f0-9]{12}$'),
  user_id uuid not null references auth.users (id) on delete cascade,
  going boolean not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (live_id, user_id)
);
create index if not exists live_rsvps_live on public.live_rsvps (live_id, going, updated_at);
alter table public.live_rsvps enable row level security;
revoke all on table public.live_rsvps from anon, authenticated;
grant all on table public.live_rsvps to service_role;

-- Resultado de uma live para quem pede. Confirmadas: nome + tag para todas com acesso. “Não vou”: nomes só para a equipe.
create or replace function private.live_rsvp_view(p_user uuid, p_live text)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_staff boolean := private.has_staff_role(p_user, array['admin', 'expert', 'support', 'moderator']);
  v_voter boolean := coalesce(private.member_turma(p_user) = 'scale', false) and private.has_active_access(p_user);
  v_list jsonb;
begin
  with v as (
    select r.going, r.updated_at, r.user_id,
           coalesce(nullif(btrim(p.display_name), ''), 'Aluna MVF') as name,
           case
             when private.has_staff_role(r.user_id, array['admin', 'expert', 'support', 'moderator']) then 'equipe'
             when private.member_turma(r.user_id) = 'scale' then 'scale'
             else null end as tag
      from public.live_rsvps r
      left join public.profiles p on p.user_id = r.user_id
     where r.live_id = p_live
  )
  select jsonb_build_object(
    'going_count', count(*) filter (where v.going),
    'not_going_count', count(*) filter (where not v.going),
    'going', coalesce(jsonb_agg(jsonb_build_object('name', v.name, 'tag', v.tag) order by v.updated_at) filter (where v.going), '[]'::jsonb),
    'not_going', case when v_staff
      then coalesce(jsonb_agg(jsonb_build_object('name', v.name, 'tag', v.tag) order by v.updated_at) filter (where not v.going), '[]'::jsonb)
      else null end,
    'mine', (select r.going from public.live_rsvps r where r.live_id = p_live and r.user_id = p_user),
    'can_vote', v_voter,
    'staff', v_staff
  ) into v_list from v;
  return v_list;
end;
$$;
revoke all on function private.live_rsvp_view(uuid, text) from public, anon, authenticated;

-- Lê o resultado (todas com acesso ativo + equipe).
create or replace function public.live_rsvp_list(p_live text)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if p_live is null or p_live !~ '^lv-[a-f0-9]{12}$' then raise exception 'invalid_payload' using errcode = '22023'; end if;
  if not private.has_staff_role(v_uid, array['admin', 'expert', 'support', 'moderator']) and not private.has_active_access(v_uid) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return private.live_rsvp_view(v_uid, p_live);
end;
$$;

-- Vota (só turma SCALE com acesso ativo). p_going = true “Vou”, false “Não vou”. Pode mudar o voto.
create or replace function public.live_rsvp_set(p_live text, p_going boolean)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if p_live is null or p_live !~ '^lv-[a-f0-9]{12}$' or p_going is null then raise exception 'invalid_payload' using errcode = '22023'; end if;
  if not private.has_active_access(v_uid) or coalesce(private.member_turma(v_uid), '') <> 'scale' then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  insert into public.live_rsvps (live_id, user_id, going) values (p_live, v_uid, p_going)
  on conflict (live_id, user_id) do update set going = excluded.going, updated_at = now();
  return private.live_rsvp_view(v_uid, p_live);
end;
$$;

revoke all on function public.live_rsvp_list(text) from public, anon;
revoke all on function public.live_rsvp_set(text, boolean) from public, anon;
grant execute on function public.live_rsvp_list(text) to authenticated;
grant execute on function public.live_rsvp_set(text, boolean) to authenticated;

notify pgrst, 'reload schema';
