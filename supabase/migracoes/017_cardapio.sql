-- =====================================================================
-- Cardápio do dia sugerido pela IA: contador diário próprio, separado
-- das análises de foto (gerar cardápios não gasta as análises).
-- =====================================================================

alter table public.ia_uso add column if not exists cardapios integer not null default 0;

create or replace function public.consumir_uso_cardapio(p_limite integer default 10)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
  v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  v_limite integer := least(greatest(p_limite, 1), 20);
  v_usos integer;
begin
  if v_uid is null then raise exception 'É preciso estar logado'; end if;
  insert into public.ia_uso (user_id, data, usos, cardapios) values (v_uid, v_hoje, 0, 1)
  on conflict (user_id, data) do update set cardapios = public.ia_uso.cardapios + 1
  returning cardapios into v_usos;
  if v_usos > v_limite then raise exception 'LIMITE_DIARIO'; end if;
  return v_limite - v_usos;
end $$;

-- Devolve o uso quando a IA falha. Só o servidor (service role) chama:
-- assim ninguém consegue "zerar" o próprio contador pelo navegador.
create or replace function public.devolver_uso_cardapio(p_user uuid)
returns void language sql security definer set search_path = '' as $$
  update public.ia_uso set cardapios = greatest(cardapios - 1, 0)
  where user_id = p_user and data = (now() at time zone 'America/Sao_Paulo')::date;
$$;

revoke all on function public.consumir_uso_cardapio(integer) from public, anon;
grant execute on function public.consumir_uso_cardapio(integer) to authenticated;
revoke all on function public.devolver_uso_cardapio(uuid) from public, anon, authenticated;
grant execute on function public.devolver_uso_cardapio(uuid) to service_role;
