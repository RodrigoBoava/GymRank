-- =====================================================================
-- Correção de segurança: "devolver" uma análise de foto (quando a IA falha)
-- agora só pode ser feito pelo servidor. Antes, qualquer pessoa logada podia
-- chamar devolver_uso_ia() pelo navegador e zerar o próprio limite diário,
-- gastando a cota do Gemini à vontade.
-- =====================================================================

create or replace function public.devolver_uso_ia(p_user uuid)
returns void language sql security definer set search_path = '' as $$
  update public.ia_uso set usos = greatest(usos - 1, 0)
  where user_id = p_user and data = (now() at time zone 'America/Sao_Paulo')::date;
$$;
revoke all on function public.devolver_uso_ia(uuid) from public, anon, authenticated;
grant execute on function public.devolver_uso_ia(uuid) to service_role;

-- A versão antiga (sem parâmetro) deixa de ser chamável pelo navegador
revoke all on function public.devolver_uso_ia() from public, anon, authenticated;
