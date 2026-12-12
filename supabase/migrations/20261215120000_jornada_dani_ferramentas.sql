-- Jornada da Dani — ferramentas dos cards, conclusão automática do B03 e “Mudei de fase” (etapa 05, D188).
-- PROPOSTA LOCAL. NÃO aplicar no banco remoto sem autorização expressa do responsável.
-- Depende de 20261213120000_jornada_dani.sql e 20261214120000_jornada_dani_progresso.sql (também propostas locais).
--
-- Finalidade (Anexo A.1 da especificação da Dani)
--   * `tools`: valores das ferramentas por aluna — checklists e passos marcados de cada card, conferência
--     do B03, sobrenome e @ do B05, bio escolhida e editada do B06, números da calculadora, vídeos por dia
--     do B41, meta e semanas do B26, dias e seguidores do diário B37, “Já sei” do B35. Chaves validadas
--     no servidor (src/lib/jornada-dani/ferramentas.ts); aqui só o formato e o tamanho.
--   * `progress.auto`: B04/B05/B06 concluídos pela conferência do B03 (podem voltar a pendente, A.2);
--     o “Já fiz” (`progress.done`) continua imutável.
--   * “Mudei de fase”: o plano (`plan_input`) pode ser refeito, mas SÓ junto com o contador
--     `generation.fases` + 1 (um recálculo por gravação). Respostas antigas continuam no histórico.
--   * “Cheguei a 1.000” (`progress.k1At`): o protótipo desfaz ao desmarcar o item do B07 (A.9), então
--     deixa de ser travado aqui (a trava de “feito” continua).
--
-- Modelo de autorização (o mesmo das anteriores)
--   * Regras são TypeScript; só o servidor (service_role) chama as funções; elas reconferem acesso ativo
--     e revisão otimista (gravação antiga nunca sobrescreve a mais nova).
--
-- Impacto: acrescenta uma coluna com padrão vazio e troca a assinatura de `dani_save`. Idempotente.
-- Nada existente é convertido ou apagado.

alter table public.dani_journeys
  add column if not exists tools jsonb not null default '{}'::jsonb;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'dani_journeys_tools') then
    alter table public.dani_journeys
      add constraint dani_journeys_tools check (jsonb_typeof(tools) = 'object' and pg_column_size(tools) < 131072);
  end if;
end $$;

create or replace function public.dani_schema_version() returns integer
language sql immutable set search_path = '' as $$ select 3 $$;

drop function if exists public.dani_save(uuid, integer, text, jsonb, jsonb, jsonb, integer, jsonb, jsonb, jsonb, jsonb, jsonb);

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
  p_progress jsonb,
  p_tools jsonb
) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_cur public.dani_journeys%rowtype;
  v_slot text;
  v_card text;
  v_old_fases integer;
  v_new_fases integer;
begin
  if p_user is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if not private.has_active_access(p_user) then raise exception 'forbidden' using errcode = '42501'; end if;
  if jsonb_typeof(p_answers) <> 'object' or jsonb_typeof(p_answered_at) <> 'object' or jsonb_typeof(p_team) <> 'object'
     or jsonb_typeof(p_videos) <> 'object' or jsonb_typeof(p_presentation) <> 'object' or jsonb_typeof(p_generation) <> 'object'
     or jsonb_typeof(p_progress) <> 'object' or jsonb_typeof(p_tools) <> 'object'
     or (p_progress ? 'done' and jsonb_typeof(p_progress -> 'done') <> 'object')
     or (p_progress ? 'auto' and jsonb_typeof(p_progress -> 'auto') <> 'object')
     or (p_tools ? 'chk' and jsonb_typeof(p_tools -> 'chk') <> 'object')
     or (p_tools ? 'task' and jsonb_typeof(p_tools -> 'task') <> 'object')
     or (p_generation ? 'fases' and jsonb_typeof(p_generation -> 'fases') <> 'number') then
    raise exception 'invalid_payload' using errcode = '22023';
  end if;

  select * into v_cur from public.dani_journeys j where j.user_id = p_user for update;
  if coalesce(v_cur.revision, 0) <> p_expected_revision then
    raise exception 'revision_conflict' using errcode = '40001';
  end if;

  if v_cur.user_id is not null then
    v_old_fases := coalesce((v_cur.generation ->> 'fases')::integer, 0);
    v_new_fases := coalesce((p_generation ->> 'fases')::integer, 0);
    if v_new_fases < v_old_fases then
      raise exception 'plan_locked' using errcode = '22023';
    end if;
    -- Plano gerado só muda por “Mudei de fase”: um recálculo (fases + 1) por gravação, plano continua gerado.
    if (v_cur.generation ->> 'status') = 'concluida' and v_cur.plan_input is distinct from p_plan_input
       and not ((p_generation ->> 'status') = 'concluida' and v_new_fases = v_old_fases + 1 and p_plan_input is not null) then
      raise exception 'plan_locked' using errcode = '22023';
    end if;
    for v_slot in select jsonb_object_keys(v_cur.videos) loop
      if (v_cur.videos -> v_slot ->> 'watchedAt') is not null and (p_videos -> v_slot ->> 'watchedAt') is distinct from (v_cur.videos -> v_slot ->> 'watchedAt') then
        raise exception 'video_locked' using errcode = '22023';
      end if;
    end loop;
    -- Feito (“Já fiz”) continua feito, com a mesma data.
    if jsonb_typeof(v_cur.progress -> 'done') = 'object' then
      for v_card in select jsonb_object_keys(v_cur.progress -> 'done') loop
        if (p_progress -> 'done' ->> v_card) is distinct from (v_cur.progress -> 'done' ->> v_card) then
          raise exception 'progress_locked' using errcode = '22023';
        end if;
      end loop;
    end if;
    update public.dani_journeys set
      quiz_version = p_quiz_version, answers = p_answers, answered_at = p_answered_at, cursor = p_cursor,
      generation = p_generation, plan_input = p_plan_input, videos = p_videos, presentation = p_presentation,
      progress = p_progress, tools = p_tools, revision = v_cur.revision + 1, updated_at = now()
    where user_id = p_user;
  else
    begin
      insert into public.dani_journeys (user_id, quiz_version, answers, answered_at, cursor, generation, plan_input, videos, presentation, progress, tools, revision)
      values (p_user, p_quiz_version, p_answers, p_answered_at, p_cursor, p_generation, p_plan_input, p_videos, p_presentation, p_progress, p_tools, 1);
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
revoke all on function public.dani_save(uuid, integer, text, jsonb, jsonb, jsonb, integer, jsonb, jsonb, jsonb, jsonb, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.dani_schema_version() to service_role;
grant execute on function public.dani_save(uuid, integer, text, jsonb, jsonb, jsonb, integer, jsonb, jsonb, jsonb, jsonb, jsonb, jsonb) to service_role;
