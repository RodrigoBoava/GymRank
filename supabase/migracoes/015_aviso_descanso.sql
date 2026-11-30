-- =====================================================================
-- Aviso de fim do descanso no celular, mesmo com a tela bloqueada.
-- Quando o app sai da tela durante um descanso, o navegador agenda aqui o horário
-- de término. Um agendador confere a cada 5 segundos e chama a função
-- enviar-lembretes, que manda a notificação e apaga o agendamento.
-- Se a pessoa volta para o app antes do fim, o agendamento é apagado
-- (o próprio app avisa com som e vibração).
-- =====================================================================

alter table public.lembretes_config add column if not exists descanso boolean not null default true;

create table if not exists public.descansos_agendados (
  user_id uuid primary key references auth.users (id) on delete cascade,
  termina_em timestamptz not null,
  rotulo text check (char_length(rotulo) <= 80),
  criado_em timestamptz not null default now()
);
create index if not exists descansos_agendados_termina_idx on public.descansos_agendados (termina_em);

alter table public.descansos_agendados enable row level security;

-- Cada pessoa só mexe no próprio agendamento, e só para os próximos 15 minutos
create policy "descanso: ver o meu" on public.descansos_agendados
  for select to authenticated using (user_id = (select auth.uid()));
create policy "descanso: agendar o meu" on public.descansos_agendados
  for insert to authenticated
  with check (user_id = (select auth.uid()) and termina_em <= now() + interval '15 minutes');
create policy "descanso: mudar o meu" on public.descansos_agendados
  for update to authenticated using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and termina_em <= now() + interval '15 minutes');
create policy "descanso: apagar o meu" on public.descansos_agendados
  for delete to authenticated using (user_id = (select auth.uid()));

-- Chama a função só quando há descanso terminando (não gasta nada nos outros momentos)
create or replace function public.avisar_descansos()
returns void language plpgsql security definer set search_path = '' as $$
begin
  -- Agendamentos esquecidos (aparelho sem internet etc.) não ficam para sempre
  delete from public.descansos_agendados where termina_em < now() - interval '2 minutes';
  if exists (select 1 from public.descansos_agendados where termina_em <= now() + interval '2 seconds') then
    perform net.http_post(
      url := 'https://ybmfnhrlchwxysrmbhkn.supabase.co/functions/v1/enviar-lembretes',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'lembretes_cron_secret')
      ),
      body := '{"acao":"descansos"}'::jsonb,
      timeout_milliseconds := 15000
    );
  end if;
end $$;
revoke all on function public.avisar_descansos() from public, anon, authenticated;

select cron.schedule('avisar-descansos', '5 seconds', $$ select public.avisar_descansos() $$);

-- O histórico de execuções a cada 5 s cresceria rápido: guarda só um dia
select cron.schedule('limpar-historico-cron', '23 3 * * *', $$ delete from cron.job_run_details where end_time < now() - interval '1 day' $$);
