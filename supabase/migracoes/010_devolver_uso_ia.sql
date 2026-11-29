-- 010: quando a IA falha, o uso do dia é devolvido (a pessoa não perde análises por erro do servidor)
create or replace function public.devolver_uso_ia()
returns void
language sql
security definer
set search_path = ''
as $$
  update public.ia_uso set usos = greatest(usos - 1, 0)
  where user_id = (select auth.uid()) and data = (now() at time zone 'America/Sao_Paulo')::date;
$$;
revoke execute on function public.devolver_uso_ia() from public, anon;
grant execute on function public.devolver_uso_ia() to authenticated;