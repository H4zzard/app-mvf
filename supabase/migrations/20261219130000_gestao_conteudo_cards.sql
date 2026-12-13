-- =====================================================================
-- Gestão real (D193): associações dos CARDS da jornada da Dani — aulas complementares e prints reaproveitados.
-- Acrescenta o tipo `card` à camada de conteúdo da D192 (20261218120000). Incremental: só amplia a lista de tipos
-- (restrição da tabela, validação da chave e leitura do publicado pelas alunas). Não muda dado nenhum.
-- O texto dos cards, o quiz, o motor e as fórmulas NÃO são editáveis por aqui (só associações validadas).
-- =====================================================================

alter table public.content_items drop constraint if exists content_items_kind_check;
alter table public.content_items add constraint content_items_kind_check
  check (kind in ('modulo', 'aula', 'midia', 'produto', 'viral', 'preset', 'live', 'dani', 'card'));

create or replace function private.content_check_key(p_kind text, p_id text) returns void
language plpgsql immutable set search_path = '' as $$
begin
  if p_kind is null or p_kind not in ('modulo', 'aula', 'midia', 'produto', 'viral', 'preset', 'live', 'dani', 'card') then
    raise exception 'invalid_payload' using errcode = '22023';
  end if;
  if p_id is null or p_id !~ '^[a-z0-9][a-z0-9-]{0,79}$' then raise exception 'invalid_payload' using errcode = '22023'; end if;
end;
$$;
revoke all on function private.content_check_key(text, text) from public, anon, authenticated;

create or replace function public.content_published(p_kind text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_user uuid := auth.uid();
begin
  if v_user is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if not private.has_active_access(v_user) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_kind is null or p_kind not in ('modulo', 'aula', 'midia', 'produto', 'viral', 'preset', 'live', 'card') then raise exception 'invalid_payload' using errcode = '22023'; end if;
  return jsonb_build_object(
    'items', coalesce((select jsonb_agg(jsonb_build_object('id', c.item_id, 'data', c.published, 'version', c.published_version) order by c.item_id)
      from public.content_items c where c.kind = p_kind and c.state = 'publicado'), '[]'::jsonb),
    'hidden', coalesce((select jsonb_agg(c.item_id order by c.item_id)
      from public.content_items c where c.kind = p_kind and c.state <> 'publicado' and c.origin = 'seed'), '[]'::jsonb)
  );
end;
$$;
revoke all on function public.content_published(text) from public, anon;
grant execute on function public.content_published(text) to authenticated;
