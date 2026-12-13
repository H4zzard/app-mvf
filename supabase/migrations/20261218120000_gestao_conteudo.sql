-- Gestão real de conteúdo (D192): aulas, módulos, arquivos de aula, produtos, vídeos virais, presets do Estúdio,
-- lives e propostas da jornada da Dani — com rascunho, publicação, despublicação, histórico de versões e auditoria.
-- Incremental: não recria nem altera tabelas existentes, não apaga dado, não mexe em compra/acesso/papéis/progresso.
--
-- Modelo:
--   content_items     — UMA linha por item (kind + item_id). `published` = o que as alunas veem (só se state =
--                       'publicado'); `draft` = alteração pendente (nunca chega às alunas). `revision` = revisão
--                       otimista: toda escrita manda a revisão que a pessoa viu (aba velha/clique duplo → recusa).
--   content_versions  — histórico imutável (rascunho salvo, publicação, despublicação, restauração, base inicial,
--                       erro de publicação), com versão anterior e nova, autor e data. Restaurar cria RASCUNHO
--                       (nunca publica sozinho).
-- Segurança: tabelas com RLS e SEM política (ninguém lê direto). Tudo por funções SECURITY DEFINER que conferem
-- o papel NO BANCO (`private.has_staff_role`): ler/editar = admin ou expert; publicar, despublicar e importar a
-- base = só admin. Alunas só leem o PUBLICADO (`content_published`), com acesso ativo. Cada escrita vai para
-- admin_audit_log. A validação de conteúdo (formato de aula/produto/viral/preset/live) é feita no servidor do app
-- com os MESMOS validadores do catálogo antes de chamar estas funções; o banco limita tipo, id e tamanho.
-- A base inicial (JSON do repositório) é importada por `gestao_content_seed`: idempotente, preserva IDs e NUNCA
-- sobrescreve um item que já existe (edições da equipe ficam).
-- Dependências: 20261121120000 (user_roles, admin_audit_log, private.has_active_access),
--   20261208120000 (private.has_staff_role, scale_*), 20261211120000 (private.gestao_account_ids,
--   private.gestao_access_summary), 20261126120000 (support_conversations), 20261213120000 (dani_journeys).

create table if not exists public.content_items (
  kind text not null check (kind in ('modulo', 'aula', 'midia', 'produto', 'viral', 'preset', 'live', 'dani')),
  item_id text not null check (item_id ~ '^[a-z0-9][a-z0-9-]{0,79}$'),
  state text not null default 'rascunho' check (state in ('rascunho', 'publicado', 'despublicado')),
  published jsonb,
  published_version integer not null default 0 check (published_version >= 0),
  published_at timestamptz,
  published_by uuid,
  draft jsonb,
  draft_at timestamptz,
  draft_by uuid,
  last_error text check (last_error is null or char_length(last_error) <= 2000),
  last_error_at timestamptz,
  origin text not null default 'gestao' check (origin in ('seed', 'gestao')),
  revision integer not null default 1 check (revision > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (kind, item_id),
  constraint content_items_published check ((state = 'publicado') <= (published is not null)),
  constraint content_items_json check ((published is null or jsonb_typeof(published) = 'object') and (draft is null or jsonb_typeof(draft) = 'object')),
  constraint content_items_size check (coalesce(pg_column_size(published), 0) + coalesce(pg_column_size(draft), 0) < 262144)
);

create table if not exists public.content_versions (
  id bigint generated always as identity primary key,
  kind text not null,
  item_id text not null,
  action text not null check (action in ('base', 'rascunho', 'descartar', 'publicar', 'despublicar', 'restaurar', 'erro')),
  version integer not null default 0,
  data jsonb,
  previous jsonb,
  note text check (note is null or char_length(note) <= 2000),
  actor uuid,
  created_at timestamptz not null default now()
);
create index if not exists content_versions_item on public.content_versions (kind, item_id, id desc);
create index if not exists content_versions_recent on public.content_versions (id desc);

alter table public.content_items enable row level security;
alter table public.content_versions enable row level security;
revoke all on public.content_items, public.content_versions from public, anon, authenticated;
grant all on public.content_items, public.content_versions to service_role;

-- ---------------------------------------------------------------------------------------------------
-- Auxiliares (privados)
-- ---------------------------------------------------------------------------------------------------

-- Auxiliares SEM security definer e sem execução para authenticated: só são chamadas de dentro das funções
-- definer abaixo (que rodam como dona).
create or replace function private.content_require(p_actor uuid, p_roles text[]) returns uuid
language plpgsql stable set search_path = '' as $$
declare v_actor uuid := p_actor;
begin
  if v_actor is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if not private.has_staff_role(v_actor, p_roles) then raise exception 'forbidden' using errcode = '42501'; end if;
  return v_actor;
end;
$$;
revoke all on function private.content_require(uuid, text[]) from public, anon, authenticated;

create or replace function private.content_check_key(p_kind text, p_id text) returns void
language plpgsql immutable set search_path = '' as $$
begin
  if p_kind is null or p_kind not in ('modulo', 'aula', 'midia', 'produto', 'viral', 'preset', 'live', 'dani') then
    raise exception 'invalid_payload' using errcode = '22023';
  end if;
  if p_id is null or p_id !~ '^[a-z0-9][a-z0-9-]{0,79}$' then raise exception 'invalid_payload' using errcode = '22023'; end if;
end;
$$;
revoke all on function private.content_check_key(text, text) from public, anon, authenticated;

create or replace function private.content_row(c public.content_items) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'kind', c.kind, 'id', c.item_id, 'state', c.state, 'published', c.published, 'published_version', c.published_version,
    'published_at', c.published_at, 'draft', c.draft, 'draft_at', c.draft_at, 'last_error', c.last_error,
    'last_error_at', c.last_error_at, 'origin', c.origin, 'revision', c.revision, 'updated_at', c.updated_at
  );
$$;
revoke all on function private.content_row(public.content_items) from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------------
-- Leitura da equipe (admin/expert). Conteúdo não é dado pessoal: leitura não é auditada (escritas são).
-- ---------------------------------------------------------------------------------------------------

create or replace function public.gestao_content_list(p_kind text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.content_require(auth.uid(), array['admin', 'expert']);
  perform private.content_check_key(p_kind, 'x');
  return coalesce((select jsonb_agg(private.content_row(c) order by c.item_id) from public.content_items c where c.kind = p_kind), '[]'::jsonb);
end;
$$;

create or replace function public.gestao_content_history(p_kind text, p_id text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.content_require(auth.uid(), array['admin', 'expert']);
  perform private.content_check_key(p_kind, p_id);
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', v.id, 'action', v.action, 'version', v.version, 'data', v.data, 'previous', v.previous,
      'note', v.note, 'actor', v.actor, 'actor_email', (select u.email from auth.users u where u.id = v.actor), 'created_at', v.created_at) order by v.id desc)
    from (select * from public.content_versions x where x.kind = p_kind and x.item_id = p_id order by x.id desc limit 100) v
  ), '[]'::jsonb);
end;
$$;

-- Fila de revisão: tudo que tem rascunho, erro de publicação ou está despublicado (sem o conteúdo inteiro).
create or replace function public.gestao_content_queue() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.content_require(auth.uid(), array['admin', 'expert']);
  return coalesce((
    select jsonb_agg(jsonb_build_object('kind', c.kind, 'id', c.item_id, 'state', c.state, 'has_draft', c.draft is not null,
      'draft_at', c.draft_at, 'last_error', c.last_error, 'published_version', c.published_version, 'revision', c.revision,
      'title', coalesce(c.draft ->> 'title', c.draft ->> 'name', c.published ->> 'title', c.published ->> 'name', c.item_id),
      'updated_at', c.updated_at) order by c.updated_at desc)
    from public.content_items c where c.draft is not null or c.last_error is not null or c.state = 'despublicado'
  ), '[]'::jsonb);
end;
$$;

-- ---------------------------------------------------------------------------------------------------
-- Escritas
-- ---------------------------------------------------------------------------------------------------

-- Salvar rascunho (cria o item se p_expected_revision = 0). Nunca muda o que as alunas veem.
create or replace function public.gestao_content_save_draft(p_kind text, p_id text, p_data jsonb, p_expected_revision integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := private.content_require(auth.uid(), array['admin', 'expert']);
  c public.content_items;
begin
  perform private.content_check_key(p_kind, p_id);
  if p_data is null or jsonb_typeof(p_data) <> 'object' or pg_column_size(p_data) > 120000 then raise exception 'invalid_payload' using errcode = '22023'; end if;
  select * into c from public.content_items x where x.kind = p_kind and x.item_id = p_id for update;
  if not found then
    if coalesce(p_expected_revision, -1) <> 0 then raise exception 'revision_conflict' using errcode = '40001'; end if;
    insert into public.content_items (kind, item_id, state, draft, draft_at, draft_by, origin, revision)
    values (p_kind, p_id, 'rascunho', p_data, now(), v_actor, 'gestao', 1) returning * into c;
  else
    if c.revision <> coalesce(p_expected_revision, -1) then raise exception 'revision_conflict' using errcode = '40001'; end if;
    update public.content_items set draft = p_data, draft_at = now(), draft_by = v_actor, revision = c.revision + 1, updated_at = now()
    where kind = p_kind and item_id = p_id returning * into c;
  end if;
  insert into public.content_versions (kind, item_id, action, version, data, previous, actor)
  values (p_kind, p_id, 'rascunho', c.published_version, p_data, c.published, v_actor);
  insert into public.admin_audit_log (actor, action, details)
  values (v_actor::text, 'conteudo.rascunho', jsonb_build_object('kind', p_kind, 'id', p_id, 'revision', c.revision));
  return private.content_row(c);
end;
$$;

-- Descartar o rascunho. Item que nunca foi publicado deixa de existir (o histórico fica).
create or replace function public.gestao_content_discard_draft(p_kind text, p_id text, p_expected_revision integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := private.content_require(auth.uid(), array['admin', 'expert']);
  c public.content_items;
begin
  perform private.content_check_key(p_kind, p_id);
  select * into c from public.content_items x where x.kind = p_kind and x.item_id = p_id for update;
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  if c.revision <> coalesce(p_expected_revision, -1) then raise exception 'revision_conflict' using errcode = '40001'; end if;
  if c.draft is null then raise exception 'nothing_to_discard' using errcode = '22023'; end if;
  insert into public.content_versions (kind, item_id, action, version, data, previous, actor)
  values (p_kind, p_id, 'descartar', c.published_version, null, c.draft, v_actor);
  if c.published is null then
    delete from public.content_items where kind = p_kind and item_id = p_id;
    c.draft := null; c.revision := c.revision + 1;
  else
    update public.content_items set draft = null, draft_at = null, draft_by = null, last_error = null, last_error_at = null,
      revision = c.revision + 1, updated_at = now()
    where kind = p_kind and item_id = p_id returning * into c;
  end if;
  insert into public.admin_audit_log (actor, action, details)
  values (v_actor::text, 'conteudo.descartar', jsonb_build_object('kind', p_kind, 'id', p_id));
  return private.content_row(c);
end;
$$;

-- Publicar (só admin): o rascunho validado pelo app vira o publicado (versão + 1). Sem rascunho, republica a
-- última versão publicada de um item despublicado. Nunca publica sem pedido explícito.
create or replace function public.gestao_content_publish(p_kind text, p_id text, p_expected_revision integer, p_note text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := private.content_require(auth.uid(), array['admin']);
  c public.content_items;
  v_data jsonb;
begin
  perform private.content_check_key(p_kind, p_id);
  if char_length(coalesce(p_note, '')) > 2000 then raise exception 'invalid_payload' using errcode = '22023'; end if;
  select * into c from public.content_items x where x.kind = p_kind and x.item_id = p_id for update;
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  if c.revision <> coalesce(p_expected_revision, -1) then raise exception 'revision_conflict' using errcode = '40001'; end if;
  v_data := coalesce(c.draft, case when c.state = 'despublicado' then c.published end);
  if v_data is null then raise exception 'nothing_to_publish' using errcode = '22023'; end if;
  insert into public.content_versions (kind, item_id, action, version, data, previous, note, actor)
  values (p_kind, p_id, 'publicar', c.published_version + 1, v_data, c.published, nullif(trim(coalesce(p_note, '')), ''), v_actor);
  update public.content_items set state = 'publicado', published = v_data, published_version = c.published_version + 1,
    published_at = now(), published_by = v_actor, draft = null, draft_at = null, draft_by = null,
    last_error = null, last_error_at = null, revision = c.revision + 1, updated_at = now()
  where kind = p_kind and item_id = p_id returning * into c;
  insert into public.admin_audit_log (actor, action, details)
  values (v_actor::text, 'conteudo.publicar', jsonb_build_object('kind', p_kind, 'id', p_id, 'version', c.published_version));
  return private.content_row(c);
end;
$$;

-- Despublicar (só admin): some para as alunas; a versão publicada fica guardada para republicar/restaurar.
create or replace function public.gestao_content_unpublish(p_kind text, p_id text, p_expected_revision integer, p_note text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := private.content_require(auth.uid(), array['admin']);
  c public.content_items;
begin
  perform private.content_check_key(p_kind, p_id);
  if char_length(coalesce(p_note, '')) > 2000 then raise exception 'invalid_payload' using errcode = '22023'; end if;
  select * into c from public.content_items x where x.kind = p_kind and x.item_id = p_id for update;
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  if c.revision <> coalesce(p_expected_revision, -1) then raise exception 'revision_conflict' using errcode = '40001'; end if;
  if c.state <> 'publicado' then raise exception 'not_published' using errcode = '22023'; end if;
  insert into public.content_versions (kind, item_id, action, version, data, previous, note, actor)
  values (p_kind, p_id, 'despublicar', c.published_version, null, c.published, nullif(trim(coalesce(p_note, '')), ''), v_actor);
  update public.content_items set state = 'despublicado', revision = c.revision + 1, updated_at = now()
  where kind = p_kind and item_id = p_id returning * into c;
  insert into public.admin_audit_log (actor, action, details)
  values (v_actor::text, 'conteudo.despublicar', jsonb_build_object('kind', p_kind, 'id', p_id, 'version', c.published_version));
  return private.content_row(c);
end;
$$;

-- Restaurar uma versão do histórico como RASCUNHO (não publica).
create or replace function public.gestao_content_restore(p_kind text, p_id text, p_version_id bigint, p_expected_revision integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := private.content_require(auth.uid(), array['admin', 'expert']);
  c public.content_items;
  v_data jsonb;
begin
  perform private.content_check_key(p_kind, p_id);
  select coalesce(v.data, v.previous) into v_data from public.content_versions v where v.id = p_version_id and v.kind = p_kind and v.item_id = p_id;
  if v_data is null then raise exception 'not_found' using errcode = 'P0002'; end if;
  select * into c from public.content_items x where x.kind = p_kind and x.item_id = p_id for update;
  if not found then
    if coalesce(p_expected_revision, -1) <> 0 then raise exception 'revision_conflict' using errcode = '40001'; end if;
    insert into public.content_items (kind, item_id, state, draft, draft_at, draft_by, origin, revision)
    values (p_kind, p_id, 'rascunho', v_data, now(), v_actor, 'gestao', 1) returning * into c;
  else
    if c.revision <> coalesce(p_expected_revision, -1) then raise exception 'revision_conflict' using errcode = '40001'; end if;
    update public.content_items set draft = v_data, draft_at = now(), draft_by = v_actor, revision = c.revision + 1, updated_at = now()
    where kind = p_kind and item_id = p_id returning * into c;
  end if;
  insert into public.content_versions (kind, item_id, action, version, data, previous, note, actor)
  values (p_kind, p_id, 'restaurar', c.published_version, v_data, c.published, 'versão #' || p_version_id, v_actor);
  insert into public.admin_audit_log (actor, action, details)
  values (v_actor::text, 'conteudo.restaurar', jsonb_build_object('kind', p_kind, 'id', p_id, 'from', p_version_id));
  return private.content_row(c);
end;
$$;

-- Erro de publicação: o app recusou o conteúdo (validação). Fica visível na fila até corrigir.
create or replace function public.gestao_content_publish_error(p_kind text, p_id text, p_message text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := private.content_require(auth.uid(), array['admin', 'expert']);
begin
  perform private.content_check_key(p_kind, p_id);
  if char_length(coalesce(p_message, '')) not between 1 and 2000 then raise exception 'invalid_payload' using errcode = '22023'; end if;
  update public.content_items set last_error = p_message, last_error_at = now(), updated_at = now() where kind = p_kind and item_id = p_id;
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  insert into public.content_versions (kind, item_id, action, note, actor) values (p_kind, p_id, 'erro', p_message, v_actor);
  insert into public.admin_audit_log (actor, action, details)
  values (v_actor::text, 'conteudo.erro_publicacao', jsonb_build_object('kind', p_kind, 'id', p_id));
end;
$$;

-- Base inicial (só admin): itens do repositório que AINDA NÃO existem no banco. Idempotente; nunca sobrescreve.
-- p_items = [{ "id": "...", "data": {...}, "published": true|false }]
create or replace function public.gestao_content_seed(p_kind text, p_items jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := private.content_require(auth.uid(), array['admin']);
  v_item jsonb;
  v_id text;
  v_pub boolean;
  v_new integer := 0;
  v_kept integer := 0;
begin
  perform private.content_check_key(p_kind, 'x');
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) > 500 then raise exception 'invalid_payload' using errcode = '22023'; end if;
  for v_item in select * from jsonb_array_elements(p_items) loop
    v_id := v_item ->> 'id';
    perform private.content_check_key(p_kind, v_id);
    if jsonb_typeof(v_item -> 'data') <> 'object' then raise exception 'invalid_payload' using errcode = '22023'; end if;
    v_pub := coalesce((v_item ->> 'published')::boolean, false);
    if exists (select 1 from public.content_items x where x.kind = p_kind and x.item_id = v_id) then
      v_kept := v_kept + 1;
      continue;
    end if;
    insert into public.content_items (kind, item_id, state, published, published_version, published_at, published_by, draft, draft_at, draft_by, origin, revision)
    values (p_kind, v_id, case when v_pub then 'publicado' else 'rascunho' end,
      case when v_pub then v_item -> 'data' end, case when v_pub then 1 else 0 end, case when v_pub then now() end, case when v_pub then v_actor end,
      case when v_pub then null else v_item -> 'data' end, case when v_pub then null else now() end, case when v_pub then null else v_actor end,
      'seed', 1);
    insert into public.content_versions (kind, item_id, action, version, data, actor)
    values (p_kind, v_id, 'base', case when v_pub then 1 else 0 end, v_item -> 'data', v_actor);
    v_new := v_new + 1;
  end loop;
  insert into public.admin_audit_log (actor, action, details)
  values (v_actor::text, 'conteudo.base', jsonb_build_object('kind', p_kind, 'novos', v_new, 'existentes', v_kept));
  return jsonb_build_object('inserted', v_new, 'kept', v_kept);
end;
$$;

-- ---------------------------------------------------------------------------------------------------
-- Leitura das alunas: só o PUBLICADO, só com acesso ativo. `hidden` = itens da base inicial que não estão
-- publicados (o app não volta a mostrá-los a partir do arquivo do repositório).
-- ---------------------------------------------------------------------------------------------------

create or replace function public.content_published(p_kind text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_user uuid := auth.uid();
begin
  if v_user is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if not private.has_active_access(v_user) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_kind is null or p_kind not in ('modulo', 'aula', 'midia', 'produto', 'viral', 'preset', 'live') then raise exception 'invalid_payload' using errcode = '22023'; end if;
  return jsonb_build_object(
    'items', coalesce((select jsonb_agg(jsonb_build_object('id', c.item_id, 'data', c.published, 'version', c.published_version) order by c.item_id)
      from public.content_items c where c.kind = p_kind and c.state = 'publicado'), '[]'::jsonb),
    'hidden', coalesce((select jsonb_agg(c.item_id order by c.item_id)
      from public.content_items c where c.kind = p_kind and c.state <> 'publicado' and c.origin = 'seed'), '[]'::jsonb)
  );
end;
$$;

-- ---------------------------------------------------------------------------------------------------
-- Visão geral (equipe) e auditoria (admin)
-- ---------------------------------------------------------------------------------------------------

create or replace function public.gestao_overview() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := private.content_require(auth.uid(), array['admin', 'expert', 'support', 'moderator']);
  v_out jsonb;
begin
  with ids as (select account_id from private.gestao_account_ids()),
  acc as (select i.account_id, private.gestao_access_summary(i.account_id) as s from ids i),
  students as (select * from acc a where jsonb_array_length(a.s -> 'roles') = 0 and a.s ->> 'test_label' is null)
  select jsonb_build_object(
    'students', jsonb_build_object(
      'authorized', (select count(*) from students),
      'kiwify', (select count(*) from students s where (s.s ->> 'kiwify')::boolean),
      'manual', (select count(*) from students s where (s.s ->> 'manual')::boolean and not (s.s ->> 'kiwify')::boolean),
      'active', (select count(*) from students s where s.s ->> 'state' = 'ativo'),
      'inactive', (select count(*) from students s where s.s ->> 'state' <> 'ativo'),
      'team', (select count(*) from acc a where jsonb_array_length(a.s -> 'roles') > 0),
      'test', (select count(*) from acc a where a.s ->> 'test_label' is not null)
    ),
    'scale', jsonb_build_object(
      'triage_started', (select count(*) from public.scale_triage),
      'triage_completed', (select count(*) from public.scale_triage t where t.status = 'completed'),
      'plans', (select count(*) from public.scale_records)
    ),
    'dani', jsonb_build_object(
      'started', (select count(*) from public.dani_journeys),
      'plans', (select count(*) from public.dani_journeys d where d.generation ->> 'status' = 'concluida')
    ),
    'nina', jsonb_build_object(
      'total', (select count(*) from public.support_conversations),
      'open', (select count(*) from public.support_conversations c where c.status <> 'closed'),
      'last7', (select count(*) from public.support_conversations c where c.started_at > now() - interval '7 days')
    ),
    'content', coalesce((select jsonb_object_agg(k.kind, k.v) from (
      select c.kind, jsonb_build_object(
        'publicado', count(*) filter (where c.state = 'publicado'),
        'rascunho', count(*) filter (where c.state = 'rascunho'),
        'despublicado', count(*) filter (where c.state = 'despublicado'),
        'pendente', count(*) filter (where c.draft is not null),
        'erro', count(*) filter (where c.last_error is not null)) as v
      from public.content_items c group by c.kind) k), '{}'::jsonb),
    'recent', coalesce((select jsonb_agg(r order by (r ->> 'id')::bigint desc) from (
      select jsonb_build_object('id', v.id, 'kind', v.kind, 'item', v.item_id, 'action', v.action, 'version', v.version, 'created_at', v.created_at) as r
      from public.content_versions v where v.action <> 'base' order by v.id desc limit 12) x), '[]'::jsonb)
  ) into v_out;
  insert into public.admin_audit_log (actor, action, details) values (v_actor::text, 'gestao.visao_geral', '{}'::jsonb);
  return v_out;
end;
$$;

create or replace function public.gestao_audit_list(p_prefix text, p_limit integer, p_before bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_actor uuid := private.content_require(auth.uid(), array['admin']);
begin
  if char_length(coalesce(p_prefix, '')) > 40 or coalesce(p_prefix, '') !~ '^[a-z_.]*$' then raise exception 'invalid_payload' using errcode = '22023'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', l.id, 'action', l.action, 'actor', l.actor,
      'actor_email', (select u.email from auth.users u where u.id::text = l.actor), 'target', l.target_user_id,
      'details', l.details, 'created_at', l.created_at) order by l.id desc)
    from (select * from public.admin_audit_log a
          where (coalesce(p_prefix, '') = '' or a.action like p_prefix || '%')
            and (p_before is null or a.id < p_before)
          order by a.id desc limit least(greatest(coalesce(p_limit, 50), 1), 200)) l
  ), '[]'::jsonb);
end;
$$;

-- ---------------------------------------------------------------------------------------------------
-- Permissões das funções
-- ---------------------------------------------------------------------------------------------------

revoke all on function public.gestao_content_list(text) from public, anon;
revoke all on function public.gestao_content_history(text, text) from public, anon;
revoke all on function public.gestao_content_queue() from public, anon;
revoke all on function public.gestao_content_save_draft(text, text, jsonb, integer) from public, anon;
revoke all on function public.gestao_content_discard_draft(text, text, integer) from public, anon;
revoke all on function public.gestao_content_publish(text, text, integer, text) from public, anon;
revoke all on function public.gestao_content_unpublish(text, text, integer, text) from public, anon;
revoke all on function public.gestao_content_restore(text, text, bigint, integer) from public, anon;
revoke all on function public.gestao_content_publish_error(text, text, text) from public, anon;
revoke all on function public.gestao_content_seed(text, jsonb) from public, anon;
revoke all on function public.content_published(text) from public, anon;
revoke all on function public.gestao_overview() from public, anon;
revoke all on function public.gestao_audit_list(text, integer, bigint) from public, anon;

grant execute on function public.gestao_content_list(text) to authenticated;
grant execute on function public.gestao_content_history(text, text) to authenticated;
grant execute on function public.gestao_content_queue() to authenticated;
grant execute on function public.gestao_content_save_draft(text, text, jsonb, integer) to authenticated;
grant execute on function public.gestao_content_discard_draft(text, text, integer) to authenticated;
grant execute on function public.gestao_content_publish(text, text, integer, text) to authenticated;
grant execute on function public.gestao_content_unpublish(text, text, integer, text) to authenticated;
grant execute on function public.gestao_content_restore(text, text, bigint, integer) to authenticated;
grant execute on function public.gestao_content_publish_error(text, text, text) to authenticated;
grant execute on function public.gestao_content_seed(text, jsonb) to authenticated;
grant execute on function public.content_published(text) to authenticated;
grant execute on function public.gestao_overview() to authenticated;
grant execute on function public.gestao_audit_list(text, integer, bigint) to authenticated;
