-- 006: renovação da ficha sugerida
-- Novo parâmetro p_so_sugeridas: ao renovar, apaga apenas as fichas geradas pelo GymRank
-- (origem = 'sugerida'). As fichas que o usuário criou continuam intactas.
-- Histórico de cargas, recordes e frequência é mantido (as chaves viram NULL, não são apagadas).

drop function if exists public.salvar_fichas_sugeridas(jsonb, boolean);

create or replace function public.salvar_fichas_sugeridas(
  p_fichas jsonb,
  p_substituir boolean default false,
  p_so_sugeridas boolean default false
)
returns setof uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_uid uuid := (select auth.uid());
  v_ficha jsonb;
  v_id uuid;
  v_base int;
begin
  if v_uid is null then
    raise exception 'É preciso estar logado';
  end if;
  if jsonb_typeof(p_fichas) <> 'array' or jsonb_array_length(p_fichas) = 0 or jsonb_array_length(p_fichas) > 7 then
    raise exception 'Fichas inválidas';
  end if;

  if p_substituir then
    delete from public.fichas where user_id = v_uid;
  elsif p_so_sugeridas then
    delete from public.fichas where user_id = v_uid and origem = 'sugerida';
  end if;

  select coalesce(max(ordem) + 1, 0) into v_base from public.fichas where user_id = v_uid;

  for v_ficha in select value from jsonb_array_elements(p_fichas) loop
    insert into public.fichas (user_id, nome, descricao, dias_semana, ordem, origem, nivel)
    values (
      v_uid,
      v_ficha->>'nome',
      nullif(v_ficha->>'descricao', ''),
      coalesce(array(select jsonb_array_elements_text(v_ficha->'dias_semana')), '{}'),
      v_base + coalesce((v_ficha->>'ordem')::int, 0),
      'sugerida',
      v_ficha->>'nivel'
    )
    returning id into v_id;

    insert into public.ficha_exercicios
      (user_id, ficha_id, grupo, exercicio, series, repeticoes, descanso_seg, duracao_min, tipo_carga, unilateral, ordem, observacao)
    select
      v_uid, v_id,
      e->>'grupo', e->>'exercicio',
      (e->>'series')::int, (e->>'repeticoes')::int, coalesce((e->>'descanso_seg')::int, 60),
      nullif(e->>'duracao_min', '')::int,
      e->>'tipo_carga', coalesce((e->>'unilateral')::boolean, false),
      (n - 1)::int,
      nullif(e->>'observacao', '')
    from jsonb_array_elements(v_ficha->'exercicios') with ordinality as x(e, n);

    return next v_id;
  end loop;
end;
$$;

revoke execute on function public.salvar_fichas_sugeridas(jsonb, boolean, boolean) from public, anon;
grant execute on function public.salvar_fichas_sugeridas(jsonb, boolean, boolean) to authenticated;