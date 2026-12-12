-- Jornada da Dani — leitura pela Gestão real (etapa 06, D189).
-- PROPOSTA LOCAL. NÃO aplicar no banco remoto sem autorização expressa do responsável.
-- Depende de 20261208120000_scale_persistencia.sql (private.has_staff_role), 20261211120000_gestao_contas_autorizadas.sql
-- (private.gestao_account_ids) e das três migrations da jornada (20261213120000, 20261214120000, 20261215120000).
--
-- Finalidade: a equipe já localiza as contas autorizadas pela Gestão (D182), mas não conseguia consultar a jornada
-- nova (respostas do plano, vídeos, apresentação, plano, progresso, ferramentas, histórico) nem as respostas
-- comerciais do quiz da Dani (Q3–Q6 e Q22, `dani_team_answers`). Mesmo modelo de `scale_admin_detail`:
--   * sessão da equipe (nunca service role): admin, suporte ou especialista leem a jornada;
--   * respostas comerciais só para admin E com pedido explícito (`p_include_team`), registradas à parte;
--   * toda leitura vai para admin_audit_log; conta fora da base autorizada = not_found.
-- Somente leitura: nada é gravado na jornada. Não existe reinício da jornada nova (pendência registrada).
--
-- Impacto: só cria uma função. Idempotente.

create or replace function public.dani_admin_detail(p_student uuid, p_include_team boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid := auth.uid();
  v_team boolean := coalesce(p_include_team, false);
begin
  if v_actor is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if not private.has_staff_role(v_actor, array['admin', 'support', 'expert']) then raise exception 'forbidden' using errcode = '42501'; end if;
  if v_team and not private.has_staff_role(v_actor, array['admin']) then raise exception 'forbidden' using errcode = '42501'; end if;
  if not exists (select 1 from public.profiles where user_id = p_student)
     and not exists (select 1 from private.gestao_account_ids() i join auth.users u on u.id = i.account_id where i.account_id = p_student) then
    raise exception 'not_found' using errcode = 'P0002';
  end if;

  insert into public.admin_audit_log (actor, action, target_user_id, details)
  values (v_actor::text, case when v_team then 'dani.detail.team' else 'dani.detail' end, p_student, '{}'::jsonb);

  return jsonb_build_object(
    'journey', (select to_jsonb(j) - 'user_id' from public.dani_journeys j where j.user_id = p_student),
    'team', case when v_team then (select a.answers from public.dani_team_answers a where a.user_id = p_student) else null end
  );
end;
$$;

revoke all on function public.dani_admin_detail(uuid, boolean) from public, anon;
grant execute on function public.dani_admin_detail(uuid, boolean) to authenticated, service_role;
