-- Notificações push do app instalado (D206, pedido do operador em 22/12/2026).
-- Incremental: não apaga dado, não mexe em compra, acesso, papéis ou progresso. Depende de 20261222120000 (turmas).
-- Aplicar pelo SQL Editor do Supabase. Sem ela: o app não pede permissão, o Perfil mostra “Em breve” e a Gestão avisa.
--
-- 1) `push_subscriptions`: o endereço de push de cada APARELHO que aceitou (um por navegador/app instalado), preso à
--    conta. Guardamos só o endereço, as chaves públicas da inscrição e o tipo de aparelho (iPhone, Android…).
-- 2) `push_prompts`: se a pessoa já respondeu ao convite de notificações (aparece UMA vez por conta).
-- 3) `push_campaigns`: histórico dos disparos (texto, destino, público, contagens). Só admin dispara.
-- Segurança: tabelas com RLS e SEM política; tudo por funções SECURITY DEFINER com `auth.uid()`. A aluna só mexe nos
-- próprios aparelhos. Os endereços só saem do banco para o SERVIDOR do app na sessão de um admin (nunca ao navegador).
-- Disparo auditado em `admin_audit_log` com o id da conta. Idempotente.

create table if not exists public.push_subscriptions (
  endpoint text primary key check (char_length(endpoint) between 20 and 1000 and endpoint like 'https://%'),
  user_id uuid not null references auth.users (id) on delete cascade,
  p256dh text not null check (char_length(p256dh) between 20 and 200),
  auth_key text not null check (char_length(auth_key) between 8 and 100),
  platform text not null default 'outro' check (platform in ('iphone', 'ipad', 'android', 'computador', 'outro')),
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);
create index if not exists push_subscriptions_user on public.push_subscriptions (user_id, last_seen_at);
alter table public.push_subscriptions enable row level security;
revoke all on table public.push_subscriptions from anon, authenticated;
grant all on table public.push_subscriptions to service_role;

create table if not exists public.push_prompts (
  user_id uuid primary key references auth.users (id) on delete cascade,
  outcome text not null check (outcome in ('aceitou', 'negou', 'fechou')),
  decided_at timestamptz not null default now()
);
alter table public.push_prompts enable row level security;
revoke all on table public.push_prompts from anon, authenticated;
grant all on table public.push_prompts to service_role;

create table if not exists public.push_campaigns (
  id bigint generated always as identity primary key,
  title text not null check (char_length(title) between 1 and 65),
  body text not null check (char_length(body) between 1 and 240),
  url text check (url is null or char_length(url) <= 500),
  audience text not null check (audience in ('todas', 'mvf', 'scale', 'equipe', 'teste')),
  created_by uuid not null references auth.users (id),
  created_at timestamptz not null default now(),
  finished_at timestamptz,
  targets integer not null default 0 check (targets >= 0),
  sent integer not null default 0 check (sent >= 0),
  failed integer not null default 0 check (failed >= 0),
  removed integer not null default 0 check (removed >= 0)
);
create index if not exists push_campaigns_recent on public.push_campaigns (created_at desc);
alter table public.push_campaigns enable row level security;
revoke all on table public.push_campaigns from anon, authenticated;
grant all on table public.push_campaigns to service_role;

-- Quem recebe cada público. A equipe recebe todos os públicos (para conferir o que as alunas receberam).
-- “mvf” = turma MVF e contas sem turma reconhecida (como na D203), SEM as mentoradas SCALE.
create or replace function private.push_audience_match(p_user uuid, p_audience text)
returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare
  v_staff boolean := private.has_staff_role(p_user, array['admin', 'expert', 'support', 'moderator']);
begin
  if p_user is null then return false; end if;
  if v_staff then return p_audience in ('todas', 'mvf', 'scale', 'equipe'); end if;
  if not private.has_active_access(p_user) then return false; end if;
  return case p_audience
    when 'todas' then true
    when 'mvf' then coalesce(private.member_turma(p_user), 'mvf') = 'mvf'
    when 'scale' then coalesce(private.member_turma(p_user) = 'scale', false)
    else false end;
end;
$$;
revoke all on function private.push_audience_match(uuid, text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------------------------
-- Aluna / equipe: os próprios aparelhos.
-- ---------------------------------------------------------------------------------------------------------------

-- Situação da conta: já respondeu ao convite? quantos aparelhos ativos?
create or replace function public.push_me()
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if not private.has_active_access(v_uid) then raise exception 'forbidden' using errcode = '42501'; end if;
  return jsonb_build_object(
    'prompted', exists (select 1 from public.push_prompts p where p.user_id = v_uid),
    'devices', (select count(*) from public.push_subscriptions s where s.user_id = v_uid)
  );
end;
$$;

-- Registra a resposta ao convite (aparece uma vez). A primeira resposta fica; as mudanças depois são no Perfil.
create or replace function public.push_prompt_mark(p_outcome text)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if p_outcome is null or p_outcome not in ('aceitou', 'negou', 'fechou') then raise exception 'invalid_payload' using errcode = '22023'; end if;
  if not private.has_active_access(v_uid) then raise exception 'forbidden' using errcode = '42501'; end if;
  insert into public.push_prompts (user_id, outcome) values (v_uid, p_outcome) on conflict (user_id) do nothing;
  return jsonb_build_object('ok', true);
end;
$$;

-- Guarda (ou renova) o aparelho desta conta. O mesmo aparelho trocando de conta passa para a conta atual.
-- Até 10 aparelhos por conta: o mais antigo sai.
create or replace function public.push_subscribe(p_endpoint text, p_p256dh text, p_auth text, p_platform text)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_platform text := case when p_platform in ('iphone', 'ipad', 'android', 'computador') then p_platform else 'outro' end;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if p_endpoint is null or p_endpoint not like 'https://%' or char_length(p_endpoint) not between 20 and 1000
     or p_p256dh is null or char_length(p_p256dh) not between 20 and 200 or p_p256dh !~ '^[A-Za-z0-9_=-]+$'
     or p_auth is null or char_length(p_auth) not between 8 and 100 or p_auth !~ '^[A-Za-z0-9_=-]+$' then
    raise exception 'invalid_payload' using errcode = '22023';
  end if;
  if not private.has_active_access(v_uid) then raise exception 'forbidden' using errcode = '42501'; end if;
  insert into public.push_subscriptions (endpoint, user_id, p256dh, auth_key, platform)
  values (p_endpoint, v_uid, p_p256dh, p_auth, v_platform)
  on conflict (endpoint) do update
    set user_id = excluded.user_id, p256dh = excluded.p256dh, auth_key = excluded.auth_key,
        platform = excluded.platform, last_seen_at = now();
  delete from public.push_subscriptions s
   where s.user_id = v_uid
     and s.endpoint not in (select x.endpoint from public.push_subscriptions x where x.user_id = v_uid order by x.last_seen_at desc limit 10);
  return jsonb_build_object('ok', true, 'devices', (select count(*) from public.push_subscriptions s where s.user_id = v_uid));
end;
$$;

-- Desliga as notificações DESTE aparelho (só se ele for da própria conta).
create or replace function public.push_unsubscribe(p_endpoint text)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if p_endpoint is null or char_length(p_endpoint) > 1000 then raise exception 'invalid_payload' using errcode = '22023'; end if;
  delete from public.push_subscriptions s where s.endpoint = p_endpoint and s.user_id = v_uid;
  return jsonb_build_object('ok', true, 'devices', (select count(*) from public.push_subscriptions s where s.user_id = v_uid));
end;
$$;

-- ---------------------------------------------------------------------------------------------------------------
-- Gestão: só admin.
-- ---------------------------------------------------------------------------------------------------------------

-- Visão geral: aparelhos por público (sem identificar ninguém) e os últimos disparos.
create or replace function public.push_admin_overview()
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if not private.has_staff_role(v_uid, array['admin']) then raise exception 'forbidden' using errcode = '42501'; end if;
  return jsonb_build_object(
    'devices', jsonb_build_object(
      'todas', (select count(*) from public.push_subscriptions s where private.push_audience_match(s.user_id, 'todas')),
      'mvf', (select count(*) from public.push_subscriptions s where private.push_audience_match(s.user_id, 'mvf')),
      'scale', (select count(*) from public.push_subscriptions s where private.push_audience_match(s.user_id, 'scale')),
      'equipe', (select count(*) from public.push_subscriptions s where private.push_audience_match(s.user_id, 'equipe')),
      'teste', (select count(*) from public.push_subscriptions s where s.user_id = v_uid)
    ),
    'campaigns', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', c.id, 'title', c.title, 'body', c.body, 'url', c.url, 'audience', c.audience,
        'created_at', c.created_at, 'finished_at', c.finished_at,
        'targets', c.targets, 'sent', c.sent, 'failed', c.failed, 'removed', c.removed,
        'by_name', coalesce((select nullif(btrim(p.display_name), '') from public.profiles p where p.user_id = c.created_by), 'Equipe MVF')
      ) order by c.created_at desc)
      from (select * from public.push_campaigns order by created_at desc limit 30) c
    ), '[]'::jsonb)
  );
end;
$$;

-- Abre um disparo: grava o texto, audita e devolve os aparelhos do público para o SERVIDOR do app enviar.
create or replace function public.push_admin_campaign_start(p_title text, p_body text, p_url text, p_audience text)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_title text := btrim(coalesce(p_title, ''));
  v_body text := btrim(coalesce(p_body, ''));
  v_url text := nullif(btrim(coalesce(p_url, '')), '');
  v_id bigint;
  v_targets jsonb;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if not private.has_staff_role(v_uid, array['admin']) then raise exception 'forbidden' using errcode = '42501'; end if;
  if char_length(v_title) not between 1 and 65 or char_length(v_body) not between 1 and 240
     or p_audience is null or p_audience not in ('todas', 'mvf', 'scale', 'equipe', 'teste')
     or (v_url is not null and (char_length(v_url) > 500 or not (v_url ~ '^/[^/\\]' or v_url = '/' or v_url like 'https://%'))) then
    raise exception 'invalid_payload' using errcode = '22023';
  end if;
  -- No máximo 10 disparos por minuto por conta (evita clique repetido).
  if (select count(*) from public.push_campaigns c where c.created_by = v_uid and c.created_at > now() - interval '1 minute') >= 10 then
    raise exception 'rate_limited' using errcode = '54000';
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth_key)), '[]'::jsonb)
    into v_targets
    from public.push_subscriptions s
   where case when p_audience = 'teste' then s.user_id = v_uid else private.push_audience_match(s.user_id, p_audience) end;
  insert into public.push_campaigns (title, body, url, audience, created_by, targets)
  values (v_title, v_body, v_url, p_audience, v_uid, jsonb_array_length(v_targets))
  returning id into v_id;
  insert into public.admin_audit_log (actor, action, details)
  values (v_uid::text, 'push.send', jsonb_build_object('campaign_id', v_id, 'audience', p_audience, 'targets', jsonb_array_length(v_targets), 'has_url', v_url is not null));
  return jsonb_build_object('id', v_id, 'targets', v_targets);
end;
$$;

-- Fecha o disparo com as contagens e apaga os aparelhos que o serviço de push disse não existirem mais.
create or replace function public.push_admin_campaign_finish(p_id bigint, p_sent integer, p_failed integer, p_dead text[])
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_removed integer := 0;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if not private.has_staff_role(v_uid, array['admin']) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_id is null or p_sent is null or p_failed is null or p_sent < 0 or p_failed < 0 or coalesce(array_length(p_dead, 1), 0) > 100000 then
    raise exception 'invalid_payload' using errcode = '22023';
  end if;
  if not exists (select 1 from public.push_campaigns c where c.id = p_id and c.created_by = v_uid and c.finished_at is null) then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if p_dead is not null and array_length(p_dead, 1) > 0 then
    delete from public.push_subscriptions s where s.endpoint = any (p_dead);
    get diagnostics v_removed = row_count;
  end if;
  update public.push_campaigns set sent = p_sent, failed = p_failed, removed = v_removed, finished_at = now() where id = p_id;
  return jsonb_build_object('ok', true, 'removed', v_removed);
end;
$$;

revoke all on function public.push_me() from public, anon;
revoke all on function public.push_prompt_mark(text) from public, anon;
revoke all on function public.push_subscribe(text, text, text, text) from public, anon;
revoke all on function public.push_unsubscribe(text) from public, anon;
revoke all on function public.push_admin_overview() from public, anon;
revoke all on function public.push_admin_campaign_start(text, text, text, text) from public, anon;
revoke all on function public.push_admin_campaign_finish(bigint, integer, integer, text[]) from public, anon;
grant execute on function public.push_me() to authenticated;
grant execute on function public.push_prompt_mark(text) to authenticated;
grant execute on function public.push_subscribe(text, text, text, text) to authenticated;
grant execute on function public.push_unsubscribe(text) to authenticated;
grant execute on function public.push_admin_overview() to authenticated;
grant execute on function public.push_admin_campaign_start(text, text, text, text) to authenticated;
grant execute on function public.push_admin_campaign_finish(bigint, integer, integer, text[]) to authenticated;

notify pgrst, 'reload schema';
