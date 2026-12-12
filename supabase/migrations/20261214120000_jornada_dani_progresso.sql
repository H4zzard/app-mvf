-- Jornada da Dani — progresso do mapa (etapa 03, D186): feitos, “Fazer depois”, “Cheguei a 1.000” e histórico.
-- PROPOSTA LOCAL. NÃO aplicar no banco remoto sem autorização expressa do responsável.
-- Depende de 20261213120000_jornada_dani.sql (também proposta local).
--
-- Finalidade
--   Guardar o progresso do NOVO plano por ID ESTÁVEL do card da Dani (V1…B42), separado de qualquer
--   registro antigo (plano anterior, SCALE, aulas): nada é convertido nem apagado.
--
-- Modelo de autorização (o mesmo da 20261213120000)
--   * Regras (quais cards, próxima etapa, portão das boas-vindas) são TypeScript (src/lib/jornada-dani).
--   * Só o servidor (service_role) chama as funções; elas reconferem o acesso ativo e a revisão.
--   * Defesa em profundidade: um card feito NUNCA volta a “não feito” e o “Cheguei a 1.000” não é desfeito.
--
-- Impacto: acrescenta uma coluna com padrão vazio e troca a assinatura de `dani_save`. Idempotente.

alter table public.dani_journeys
  add column if not exists progress jsonb not null default '{}'::jsonb;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'dani_journeys_progress') then
    alter table public.dani_journeys
      add constraint dani_journeys_progress check (jsonb_typeof(progress) = 'object' and pg_column_size(progress) < 131072);
  end if;
end $$;

create or replace function public.dani_schema_version() returns integer
language sql immutable set search_path = '' as $$ select 2 $$;

drop function if exists public.dani_save(uuid, integer, text, jsonb, jsonb, jsonb, integer, jsonb, jsonb, jsonb, jsonb);

-- Grava o estado inteiro (já aplicado pelo servidor) com revisão otimista. Devolve a nova revisão.
create or replace function public.dani_save(
  p_user uuid,
  p_expected_revision integer,
  p_quiz_version text,
  p_answers jsonb,
  p_answered_at jsonb,
  p_team jsonb,
  p_cursor integer,
  p_generation jsonb,
  p_plan_input jsonb,
  p_videos jsonb,
  p_presentation jsonb,
  p_progress jsonb
) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_cur public.dani_journeys%rowtype;
  v_slot text;
  v_card text;
begin
  if p_user is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if not private.has_active_access(p_user) then raise exception 'forbidden' using errcode = '42501'; end if;
  if jsonb_typeof(p_answers) <> 'object' or jsonb_typeof(p_answered_at) <> 'object' or jsonb_typeof(p_team) <> 'object'
     or jsonb_typeof(p_videos) <> 'object' or jsonb_typeof(p_presentation) <> 'object' or jsonb_typeof(p_generation) <> 'object'
     or jsonb_typeof(p_progress) <> 'object'
     or (p_progress ? 'done' and jsonb_typeof(p_progress -> 'done') <> 'object') then
    raise exception 'invalid_payload' using errcode = '22023';
  end if;

  select * into v_cur from public.dani_journeys j where j.user_id = p_user for update;
  if coalesce(v_cur.revision, 0) <> p_expected_revision then
    raise exception 'revision_conflict' using errcode = '40001';
  end if;

  if v_cur.user_id is not null then
    if (v_cur.generation ->> 'status') = 'concluida' and v_cur.plan_input is distinct from p_plan_input then
      raise exception 'plan_locked' using errcode = '22023';
    end if;
    for v_slot in select jsonb_object_keys(v_cur.videos) loop
      if (v_cur.videos -> v_slot ->> 'watchedAt') is not null and (p_videos -> v_slot ->> 'watchedAt') is distinct from (v_cur.videos -> v_slot ->> 'watchedAt') then
        raise exception 'video_locked' using errcode = '22023';
      end if;
    end loop;
    -- Feito continua feito (com a mesma data); “Cheguei a 1.000” não é desfeito.
    if jsonb_typeof(v_cur.progress -> 'done') = 'object' then
      for v_card in select jsonb_object_keys(v_cur.progress -> 'done') loop
        if (p_progress -> 'done' ->> v_card) is distinct from (v_cur.progress -> 'done' ->> v_card) then
          raise exception 'progress_locked' using errcode = '22023';
        end if;
      end loop;
    end if;
    if (v_cur.progress ->> 'k1At') is not null and (p_progress ->> 'k1At') is distinct from (v_cur.progress ->> 'k1At') then
      raise exception 'progress_locked' using errcode = '22023';
    end if;
    update public.dani_journeys set
      quiz_version = p_quiz_version, answers = p_answers, answered_at = p_answered_at, cursor = p_cursor,
      generation = p_generation, plan_input = p_plan_input, videos = p_videos, presentation = p_presentation,
      progress = p_progress, revision = v_cur.revision + 1, updated_at = now()
    where user_id = p_user;
  else
    begin
      insert into public.dani_journeys (user_id, quiz_version, answers, answered_at, cursor, generation, plan_input, videos, presentation, progress, revision)
      values (p_user, p_quiz_version, p_answers, p_answered_at, p_cursor, p_generation, p_plan_input, p_videos, p_presentation, p_progress, 1);
    exception when unique_violation then
      raise exception 'revision_conflict' using errcode = '40001';
    end;
  end if;

  insert into public.dani_team_answers (user_id, quiz_version, answers, updated_at)
  values (p_user, p_quiz_version, p_team, now())
  on conflict (user_id) do update set quiz_version = excluded.quiz_version, answers = excluded.answers, updated_at = now();

  return coalesce(v_cur.revision, 0) + 1;
end;
$$;

revoke all on function public.dani_schema_version() from public, anon, authenticated;
revoke all on function public.dani_save(uuid, integer, text, jsonb, jsonb, jsonb, integer, jsonb, jsonb, jsonb, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.dani_schema_version() to service_role;
grant execute on function public.dani_save(uuid, integer, text, jsonb, jsonb, jsonb, integer, jsonb, jsonb, jsonb, jsonb, jsonb) to service_role;
