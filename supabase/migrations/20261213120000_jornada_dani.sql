-- Jornada da Dani (D185): quiz novo, plano gerado, vídeos obrigatórios e apresentação (Anexo A.1, parte da etapa 02).
-- PROPOSTA LOCAL. NÃO aplicar no banco remoto sem autorização expressa do responsável.
--
-- Finalidade
--   Guardar por aluna as respostas do quiz NOVO (Q1–Q22) com a data de cada atualização, onde ela parou,
--   a entrada validada do plano (o plano em si é recalculado pelo motor, etapa 03), a situação dos três
--   vídeos obrigatórios (entregue/assistido, hora do servidor) e o rascunho/publicação da apresentação.
--   NÃO converte nem toca respostas da triagem SCALE antiga (scale_triage) nem do questionário anterior:
--   tabelas novas, versão própria do quiz.
--
-- Modelo de autorização (mesmo da D162)
--   * Regras do quiz e dos vídeos são TypeScript (src/lib/jornada-dani). A aluna NÃO lê nem escreve estas
--     tabelas pela API: RLS ligada e sem políticas; nenhum privilégio para anon/authenticated.
--   * Só o SERVIDOR (service_role), depois de reautorizar a sessão, chama as funções; elas reconferem o
--     acesso ativo (private.has_active_access) e a revisão (concorrência otimista).
--   * Q3, Q4, Q5, Q6 e Q22 (time comercial) ficam em tabela própria e nunca entram na entrada do plano.
--
-- Dependências: 20261121120000 (private.has_active_access, auth.users).
-- Impacto: só cria objetos novos; não altera nem apaga dados existentes. Idempotente.

create table if not exists public.dani_journeys (
  user_id uuid primary key references auth.users (id) on delete cascade,
  quiz_version text not null check (quiz_version ~ '^[a-z0-9-]{1,40}$'),
  -- Respostas que mudam o plano (sem Q3–Q6/Q22). Chave = id da pergunta da Dani.
  answers jsonb not null default '{}'::jsonb check (jsonb_typeof(answers) = 'object'),
  -- Data (servidor) da última atualização de cada resposta, inclusive as do time comercial.
  answered_at jsonb not null default '{}'::jsonb check (jsonb_typeof(answered_at) = 'object'),
  cursor integer not null default 1 check (cursor between 1 and 22),
  generation jsonb not null default '{"status":"ociosa"}'::jsonb,
  plan_input jsonb,
  videos jsonb not null default '{}'::jsonb check (jsonb_typeof(videos) = 'object'),
  presentation jsonb not null default '{}'::jsonb check (jsonb_typeof(presentation) = 'object'),
  revision integer not null check (revision > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint dani_journeys_generation check (generation ->> 'status' in ('ociosa', 'concluida')),
  constraint dani_journeys_plan check (((generation ->> 'status') = 'concluida') = (plan_input is not null)),
  constraint dani_journeys_size check (pg_column_size(answers) + pg_column_size(answered_at) + pg_column_size(videos) + pg_column_size(presentation) < 65536)
);

-- Q3 (WhatsApp), Q4, Q5 (renda), Q6 (objetivo) e Q22 (comissão por mês): só para a equipe.
create table if not exists public.dani_team_answers (
  user_id uuid primary key references auth.users (id) on delete cascade,
  quiz_version text not null,
  answers jsonb not null default '{}'::jsonb check (jsonb_typeof(answers) = 'object'),
  updated_at timestamptz not null default now()
);

alter table public.dani_journeys enable row level security;
alter table public.dani_team_answers enable row level security;
revoke all on table public.dani_journeys, public.dani_team_answers from public, anon, authenticated;
grant all on table public.dani_journeys, public.dani_team_answers to service_role;

create or replace function public.dani_schema_version() returns integer
language sql immutable set search_path = '' as $$ select 1 $$;

create or replace function public.dani_load(p_user uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'journey', (select to_jsonb(j) - 'user_id' from public.dani_journeys j where j.user_id = p_user),
    'team', (select a.answers from public.dani_team_answers a where a.user_id = p_user)
  );
$$;

-- Grava o estado inteiro (já aplicado pelo servidor) com revisão otimista. Devolve a nova revisão.
-- Defesa em profundidade: plano gerado não muda e vídeo assistido não volta a “não assistido”.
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
  p_presentation jsonb
) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_cur public.dani_journeys%rowtype;
  v_slot text;
begin
  if p_user is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if not private.has_active_access(p_user) then raise exception 'forbidden' using errcode = '42501'; end if;
  if jsonb_typeof(p_answers) <> 'object' or jsonb_typeof(p_answered_at) <> 'object' or jsonb_typeof(p_team) <> 'object'
     or jsonb_typeof(p_videos) <> 'object' or jsonb_typeof(p_presentation) <> 'object' or jsonb_typeof(p_generation) <> 'object' then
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
    update public.dani_journeys set
      quiz_version = p_quiz_version, answers = p_answers, answered_at = p_answered_at, cursor = p_cursor,
      generation = p_generation, plan_input = p_plan_input, videos = p_videos, presentation = p_presentation,
      revision = v_cur.revision + 1, updated_at = now()
    where user_id = p_user;
  else
    begin
      insert into public.dani_journeys (user_id, quiz_version, answers, answered_at, cursor, generation, plan_input, videos, presentation, revision)
      values (p_user, p_quiz_version, p_answers, p_answered_at, p_cursor, p_generation, p_plan_input, p_videos, p_presentation, 1);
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
revoke all on function public.dani_load(uuid) from public, anon, authenticated;
revoke all on function public.dani_save(uuid, integer, text, jsonb, jsonb, jsonb, integer, jsonb, jsonb, jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.dani_schema_version() to service_role;
grant execute on function public.dani_load(uuid) to service_role;
grant execute on function public.dani_save(uuid, integer, text, jsonb, jsonb, jsonb, integer, jsonb, jsonb, jsonb, jsonb) to service_role;
