-- =====================================================================
-- Estúdio IA — controle PERSISTENTE de consumo da IA (D193). PROPOSTA local até ser aplicada no projeto confirmado.
--
-- Substitui o limite em memória de cada instância (que zerava a cada reinício e se dividia entre instâncias da
-- Vercel) por uma reserva ATÔMICA no banco, válida entre todas as instâncias:
--   - por aluna: N pedidos por minuto e M por dia (dia de São Paulo); 1 geração por vez (“ocupado”);
--   - pedido duplicado (mesmo request_id: clique duplo, reenvio) é recusado;
--   - limite GLOBAL de segurança: gerações simultâneas e total do dia (todas as alunas);
--   - pausa automática quando o provedor recusa por chave/saldo/limite (evita insistir e gastar);
--   - registro de consumo SEM texto, briefing, e-mail ou nome: só conta, modo, quantidade, resultado e duração.
-- Limites vêm do SERVIDOR (variáveis `MVF_ESTUDIO_AI_*`), sempre presos a faixas seguras aqui dentro.
-- Funções só para `service_role` (chamadas pela Server Action depois de `getViewer`); a aluna não chama nada.
-- Tabela com RLS e SEM política. Incremental: não altera nem apaga nada existente.
-- =====================================================================

create table if not exists public.studio_ai_usage (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  request_id uuid not null,
  mode text not null check (mode in ('dez', 'variacao')),
  requested smallint not null check (requested between 1 and 10),
  status text not null default 'em_andamento' check (status in ('em_andamento', 'ok', 'erro', 'recusado')),
  code text check (code is null or code ~ '^[a-z_]{1,40}$'),
  valid smallint check (valid is null or valid between 0 and 10),
  duration_ms integer check (duration_ms is null or duration_ms between 0 and 900000),
  created_at timestamptz not null default now(),
  finished_at timestamptz,
  constraint studio_ai_usage_request unique (request_id)
);

create index if not exists studio_ai_usage_user_recent on public.studio_ai_usage (user_id, created_at desc);
create index if not exists studio_ai_usage_recent on public.studio_ai_usage (created_at desc);
create index if not exists studio_ai_usage_running on public.studio_ai_usage (status) where status = 'em_andamento';

alter table public.studio_ai_usage enable row level security;
revoke all on table public.studio_ai_usage from public, anon, authenticated;

-- Versão do esquema (o app só liga a IA para alunas reais quando esta função existe).
create or replace function public.studio_ai_schema_version() returns integer
language sql stable security definer set search_path = '' as $$ select 1 $$;

-- Reserva um pedido. Devolve {ok:true} ou {ok:false, code}. Tudo numa transação com trava global curta:
-- duas instâncias nunca reservam ao mesmo tempo além do limite.
create or replace function public.studio_ai_begin(p_user uuid, p_request uuid, p_mode text, p_requested integer, p_limits jsonb)
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_min integer := least(greatest(coalesce((p_limits ->> 'por_minuto')::integer, 4), 1), 60);
  v_day integer := least(greatest(coalesce((p_limits ->> 'por_dia')::integer, 40), 1), 1000);
  v_gconc integer := least(greatest(coalesce((p_limits ->> 'simultaneas')::integer, 8), 1), 100);
  v_gday integer := least(greatest(coalesce((p_limits ->> 'global_por_dia')::integer, 3000), 1), 100000);
  v_stale integer := least(greatest(coalesce((p_limits ->> 'expira_s')::integer, 180), 30), 900);
  v_breaker integer := least(greatest(coalesce((p_limits ->> 'pausa_erros')::integer, 5), 1), 100);
  v_day_start timestamptz := date_trunc('day', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo';
  v_code text;
begin
  if p_user is null or p_request is null or p_mode is null or p_mode not in ('dez', 'variacao')
     or p_requested is null or p_requested not between 1 and 10 then
    raise exception 'invalid_input' using errcode = '22023';
  end if;
  if not private.has_active_access(p_user) then
    return jsonb_build_object('ok', false, 'code', 'sem_acesso');
  end if;

  perform pg_advisory_xact_lock(hashtextextended('mvf:studio_ai_usage', 0));

  if exists (select 1 from public.studio_ai_usage u where u.request_id = p_request) then
    return jsonb_build_object('ok', false, 'code', 'duplicado');
  end if;

  -- Reserva esquecida (instância caiu no meio): vira erro e libera a aluna.
  update public.studio_ai_usage u set status = 'erro', code = 'expirado', finished_at = now()
   where u.status = 'em_andamento' and u.created_at < now() - make_interval(secs => v_stale);

  -- Retenção: registros com mais de 90 dias saem (sem conteúdo; só contagem).
  delete from public.studio_ai_usage u where u.created_at < now() - interval '90 days';

  if exists (select 1 from public.studio_ai_usage u where u.user_id = p_user and u.status = 'em_andamento') then
    v_code := 'ocupado';
  elsif (select count(*) from public.studio_ai_usage u
          where u.user_id = p_user and u.status <> 'recusado' and u.created_at > now() - interval '1 minute') >= v_min then
    v_code := 'limite_minuto';
  elsif (select count(*) from public.studio_ai_usage u
          where u.user_id = p_user and u.status <> 'recusado' and u.created_at >= v_day_start) >= v_day then
    v_code := 'limite_dia';
  elsif (select count(*) from public.studio_ai_usage u where u.status = 'em_andamento') >= v_gconc then
    v_code := 'sobrecarga';
  elsif (select count(*) from public.studio_ai_usage u where u.status <> 'recusado' and u.created_at >= v_day_start) >= v_gday then
    v_code := 'limite_global';
  elsif (select count(*) from public.studio_ai_usage u
          where u.status = 'erro' and u.code in ('auth', 'budget', 'rate_limited')
            and u.finished_at > now() - interval '10 minutes') >= v_breaker then
    v_code := 'pausa_provedor';
  end if;

  if v_code is not null then
    insert into public.studio_ai_usage (user_id, request_id, mode, requested, status, code, finished_at)
    values (p_user, p_request, p_mode, p_requested, 'recusado', v_code, now());
    return jsonb_build_object('ok', false, 'code', v_code);
  end if;

  insert into public.studio_ai_usage (user_id, request_id, mode, requested)
  values (p_user, p_request, p_mode, p_requested);
  return jsonb_build_object('ok', true);
end;
$$;

-- Fecha a reserva com o resultado (sem texto). Só a reserva em andamento da própria conta; idempotente.
create or replace function public.studio_ai_finish(p_user uuid, p_request uuid, p_status text, p_code text, p_valid integer, p_duration_ms integer)
returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if p_status is null or p_status not in ('ok', 'erro') then
    raise exception 'invalid_input' using errcode = '22023';
  end if;
  update public.studio_ai_usage u
     set status = p_status,
         code = case when p_code ~ '^[a-z_]{1,40}$' then p_code else null end,
         valid = case when p_valid between 0 and 10 then p_valid else null end,
         duration_ms = case when p_duration_ms between 0 and 900000 then p_duration_ms else null end,
         finished_at = now()
   where u.request_id = p_request and u.user_id = p_user and u.status = 'em_andamento';
  return found;
end;
$$;

-- Resumo agregado para a equipe (Gestão → Visão geral), lido com a SESSÃO da equipe (papel conferido no banco):
-- só contagens, nunca por aluna identificada.
create or replace function public.studio_ai_admin_summary() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_day_start timestamptz := date_trunc('day', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo';
begin
  if auth.uid() is null or not private.has_staff_role(auth.uid(), array['admin', 'expert', 'support', 'moderator']) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'hoje', (select count(*) from public.studio_ai_usage u where u.status <> 'recusado' and u.created_at >= v_day_start),
    'hoje_ok', (select count(*) from public.studio_ai_usage u where u.status = 'ok' and u.created_at >= v_day_start),
    'hoje_erro', (select count(*) from public.studio_ai_usage u where u.status = 'erro' and u.created_at >= v_day_start),
    'hoje_recusados', (select count(*) from public.studio_ai_usage u where u.status = 'recusado' and u.created_at >= v_day_start),
    'alunas_hoje', (select count(distinct u.user_id) from public.studio_ai_usage u where u.status <> 'recusado' and u.created_at >= v_day_start),
    'em_andamento', (select count(*) from public.studio_ai_usage u where u.status = 'em_andamento'),
    'ultimos_7_dias', (select count(*) from public.studio_ai_usage u where u.status <> 'recusado' and u.created_at > now() - interval '7 days')
  );
end;
$$;

revoke all on function public.studio_ai_schema_version() from public, anon, authenticated;
revoke all on function public.studio_ai_begin(uuid, uuid, text, integer, jsonb) from public, anon, authenticated;
revoke all on function public.studio_ai_finish(uuid, uuid, text, text, integer, integer) from public, anon, authenticated;
revoke all on function public.studio_ai_admin_summary() from public, anon;
grant execute on function public.studio_ai_schema_version() to service_role;
grant execute on function public.studio_ai_begin(uuid, uuid, text, integer, jsonb) to service_role;
grant execute on function public.studio_ai_finish(uuid, uuid, text, text, integer, integer) to service_role;
grant execute on function public.studio_ai_admin_summary() to authenticated;
