-- Comunidade real e turmas (D201): chat geral + avisos por turma (MVF / MVF SCALE) + tag SCALE.
-- Incremental: não recria nem altera tabelas existentes, não apaga dado, não mexe em compra, acesso, papéis ou progresso.
-- Aplicar pelo SQL Editor do Supabase (sem acesso SQL nesta máquina); sem ela a Comunidade continua “Em breve”.
--
-- Modelo:
--   turma_products      — produto da Kiwify → turma ('mvf' | 'scale'). Os MESMOS IDs de `src/config/turmas.ts` (há teste).
--                         A conta manual criada pela Gestão grava o ID do produto da turma escolhida.
--   community_messages  — mensagens do chat geral e dos avisos. Ocultar nunca apaga (hidden_at + quem + motivo).
-- Segurança: tabelas com RLS e SEM política (ninguém lê direto). Tudo por funções SECURITY DEFINER com `auth.uid()`:
--   - lê quem tem acesso ativo ou é da equipe; avisos-mvf só turma MVF, avisos-scale só turma SCALE (equipe vê os dois);
--   - avisos só a equipe publica (admin, expert); ocultar = a autora ou a moderação (admin, moderator), auditado;
--   - limite de 8 mensagens por minuto por conta; `request_id` torna o envio idempotente (clique duplo não duplica).
--   - a resposta nunca traz e-mail nem id de outra conta: só o nome escolhido e a tag (equipe / scale).
-- Dependências: 20261121120000 (profiles, user_roles, purchase_entitlements, admin_audit_log, private.has_active_access),
--   20261208120000 (private.has_staff_role). Idempotente.

create table if not exists public.turma_products (
  product_id text primary key check (char_length(product_id) between 1 and 80),
  turma text not null check (turma in ('mvf', 'scale')),
  created_at timestamptz not null default now()
);
alter table public.turma_products enable row level security;
revoke all on table public.turma_products from anon, authenticated;
grant all on table public.turma_products to service_role;

insert into public.turma_products (product_id, turma) values
  ('73e13b60-f6cb-11f0-ad0a-a7eee4c88b39', 'mvf'),
  ('3b23cf60-e512-11f0-85d7-73a1fe40d39f', 'scale')
on conflict (product_id) do update set turma = excluded.turma;

-- Turma de uma conta pelas compras ATIVAS (SCALE vence). Sem produto reconhecido = null. Uso interno.
create or replace function private.member_turma(p_user uuid)
returns text
language sql stable security definer set search_path = '' as $$
  select case
    when exists (select 1 from public.purchase_entitlements e join public.turma_products t on t.product_id = e.product_id
                 where e.user_id = p_user and e.access_state = 'active' and t.turma = 'scale') then 'scale'
    when exists (select 1 from public.purchase_entitlements e join public.turma_products t on t.product_id = e.product_id
                 where e.user_id = p_user and e.access_state = 'active' and t.turma = 'mvf') then 'mvf'
    else null end;
$$;
revoke all on function private.member_turma(uuid) from public, anon, authenticated;

create table if not exists public.community_messages (
  id bigint generated always as identity primary key,
  channel text not null check (channel in ('geral', 'avisos-mvf', 'avisos-scale')),
  author_id uuid not null references auth.users (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 1000),
  request_id uuid not null unique,
  created_at timestamptz not null default now(),
  hidden_at timestamptz,
  hidden_by uuid,
  hidden_reason text check (hidden_reason is null or hidden_reason in ('autora', 'moderacao')),
  constraint community_messages_hidden check ((hidden_at is null) = (hidden_reason is null))
);
create index if not exists community_messages_feed on public.community_messages (channel, id desc) where hidden_at is null;
create index if not exists community_messages_author on public.community_messages (author_id, created_at desc);
alter table public.community_messages enable row level security;
revoke all on table public.community_messages from anon, authenticated;
grant all on table public.community_messages to service_role;

-- Pode ler o canal? Uso interno.
create or replace function private.community_can_read(p_user uuid, p_channel text)
returns boolean
language plpgsql stable security definer set search_path = '' as $$
begin
  if p_user is null or p_channel is null or p_channel not in ('geral', 'avisos-mvf', 'avisos-scale') then return false; end if;
  if private.has_staff_role(p_user, array['admin', 'expert', 'support', 'moderator']) then return true; end if;
  if not private.has_active_access(p_user) then return false; end if;
  return case p_channel
    when 'geral' then true
    when 'avisos-mvf' then coalesce(private.member_turma(p_user) = 'mvf', false)
    when 'avisos-scale' then coalesce(private.member_turma(p_user) = 'scale', false)
    else false end;
end;
$$;
revoke all on function private.community_can_read(uuid, text) from public, anon, authenticated;

-- Quem sou na comunidade: turma, equipe, o que posso fazer e o nome escolhido.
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
    'can_announce', private.has_staff_role(v_uid, array['admin', 'expert']),
    'can_moderate', private.has_staff_role(v_uid, array['admin', 'moderator']),
    'name', (select nullif(btrim(p.display_name), '') from public.profiles p where p.user_id = v_uid)
  );
end;
$$;

-- Mensagens visíveis de um canal, das mais novas para as mais antigas (p_before = paginação para trás).
create or replace function public.community_feed(p_channel text, p_before bigint, p_limit integer)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_mod boolean;
  v_out jsonb;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if not private.community_can_read(v_uid, p_channel) then raise exception 'forbidden' using errcode = '42501'; end if;
  v_mod := private.has_staff_role(v_uid, array['admin', 'moderator']);
  select coalesce(jsonb_agg(x.r order by x.id desc), '[]'::jsonb) into v_out from (
    select m.id, jsonb_build_object(
      'id', m.id,
      'channel', m.channel,
      'body', m.body,
      'created_at', m.created_at,
      'author_name', coalesce(nullif(btrim(p.display_name), ''), 'Aluna MVF'),
      'tag', case
        when private.has_staff_role(m.author_id, array['admin', 'expert', 'support', 'moderator']) then 'equipe'
        when private.member_turma(m.author_id) = 'scale' then 'scale'
        else null end,
      'mine', m.author_id = v_uid,
      'can_hide', m.author_id = v_uid or v_mod
    ) as r
    from public.community_messages m
    left join public.profiles p on p.user_id = m.author_id
    where m.channel = p_channel and m.hidden_at is null and (p_before is null or m.id < p_before)
    order by m.id desc
    limit least(greatest(coalesce(p_limit, 50), 1), 100)
  ) x;
  return v_out;
end;
$$;

-- Publica. Avisos: só admin/expert. Idempotente por request_id; até 8 por minuto.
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
  if not private.community_can_read(v_uid, p_channel) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_channel <> 'geral' and not private.has_staff_role(v_uid, array['admin', 'expert']) then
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

-- Oculta (nunca apaga): a autora ou a moderação. Ocultar mensagem de outra pessoa vai para a auditoria.
create or replace function public.community_hide(p_id bigint)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_author uuid;
  v_channel text;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  select m.author_id, m.channel into v_author, v_channel from public.community_messages m where m.id = p_id and m.hidden_at is null;
  if v_author is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  if not private.community_can_read(v_uid, v_channel) then raise exception 'forbidden' using errcode = '42501'; end if;
  if v_author <> v_uid and not private.has_staff_role(v_uid, array['admin', 'moderator']) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  update public.community_messages
     set hidden_at = now(), hidden_by = v_uid, hidden_reason = case when v_author = v_uid then 'autora' else 'moderacao' end
   where id = p_id and hidden_at is null;
  if v_author <> v_uid then
    insert into public.admin_audit_log (actor, action, target_user_id, details)
    values (v_uid::text, 'community.hide', v_author, jsonb_build_object('message_id', p_id, 'channel', v_channel));
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

-- Nome que aparece na comunidade (escolhido pela própria aluna). 2 a 40 caracteres, sem e-mail nem link.
create or replace function public.community_set_name(p_name text)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_name text := regexp_replace(btrim(coalesce(p_name, '')), '\s+', ' ', 'g');
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if not private.has_staff_role(v_uid, array['admin', 'expert', 'support', 'moderator']) and not private.has_active_access(v_uid) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if char_length(v_name) < 2 or char_length(v_name) > 40 or v_name ~ '[@<>]' or v_name ~* '(https?:|www\.)' then
    raise exception 'invalid_payload' using errcode = '22023';
  end if;
  insert into public.profiles (user_id, email, display_name)
  select u.id, lower(u.email), v_name from auth.users u where u.id = v_uid
  on conflict (user_id) do update set display_name = excluded.display_name, updated_at = now();
  return jsonb_build_object('name', v_name);
end;
$$;

-- Gestão → Alunas: turma de cada conta da página (até 100). Equipe de leitura das alunas (admin, support, expert).
create or replace function public.gestao_turmas(p_users uuid[])
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if not private.has_staff_role(v_uid, array['admin', 'support', 'expert']) then raise exception 'forbidden' using errcode = '42501'; end if;
  if coalesce(cardinality(p_users), 0) > 100 then raise exception 'invalid_payload' using errcode = '22023'; end if;
  return coalesce((
    select jsonb_object_agg(x.u, x.t) from (
      select u, private.member_turma(u) as t from unnest(coalesce(p_users, array[]::uuid[])) as u
    ) x where x.t is not null
  ), '{}'::jsonb);
end;
$$;

revoke all on function public.community_me() from public, anon;
revoke all on function public.community_feed(text, bigint, integer) from public, anon;
revoke all on function public.community_post(text, text, uuid) from public, anon;
revoke all on function public.community_hide(bigint) from public, anon;
revoke all on function public.community_set_name(text) from public, anon;
revoke all on function public.gestao_turmas(uuid[]) from public, anon;
grant execute on function public.community_me() to authenticated;
grant execute on function public.community_feed(text, bigint, integer) to authenticated;
grant execute on function public.community_post(text, text, uuid) to authenticated;
grant execute on function public.community_hide(bigint) to authenticated;
grant execute on function public.community_set_name(text) to authenticated;
grant execute on function public.gestao_turmas(uuid[]) to authenticated;

-- Atualiza a lista de funções da API (PostgREST).
notify pgrst, 'reload schema';
