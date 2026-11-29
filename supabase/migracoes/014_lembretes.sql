-- 014 · Lembretes no celular (Web Push)
-- Água, treino do dia e sequência semanal. O envio é feito pela Edge Function
-- "enviar-lembretes", chamada a cada hora pelo pg_cron.

-- Aparelhos inscritos para receber notificações (um usuário pode ter vários)
create table if not exists public.push_inscricoes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  aparelho text,
  criado_em timestamptz not null default now(),
  constraint push_endpoint_https check (endpoint like 'https://%'),
  constraint push_tamanhos check (length(endpoint) <= 1000 and length(p256dh) <= 200 and length(auth) <= 100 and length(coalesce(aparelho, '')) <= 120)
);
create index if not exists push_inscricoes_user on public.push_inscricoes (user_id);
alter table public.push_inscricoes enable row level security;
create policy "push: ver as minhas" on public.push_inscricoes for select using ((select auth.uid()) = user_id);
create policy "push: inscrever" on public.push_inscricoes for insert with check ((select auth.uid()) = user_id);
create policy "push: atualizar as minhas" on public.push_inscricoes for update using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "push: remover as minhas" on public.push_inscricoes for delete using ((select auth.uid()) = user_id);

-- Preferências de cada usuário (horas inteiras no fuso dele)
create table if not exists public.lembretes_config (
  user_id uuid primary key references auth.users (id) on delete cascade,
  agua boolean not null default true,
  agua_inicio smallint not null default 9 check (agua_inicio between 0 and 23),
  agua_fim smallint not null default 21 check (agua_fim between 0 and 23),
  agua_intervalo smallint not null default 2 check (agua_intervalo between 1 and 6),
  treino boolean not null default true,
  treino_hora smallint not null default 7 check (treino_hora between 0 and 23),
  sequencia boolean not null default true,
  sequencia_hora smallint not null default 18 check (sequencia_hora between 0 and 23),
  fuso text not null default 'America/Sao_Paulo' check (length(fuso) between 3 and 64),
  atualizado_em timestamptz not null default now(),
  constraint agua_janela check (agua_fim > agua_inicio)
);
alter table public.lembretes_config enable row level security;
create policy "lembretes: ver os meus" on public.lembretes_config for select using ((select auth.uid()) = user_id);
create policy "lembretes: criar os meus" on public.lembretes_config for insert with check ((select auth.uid()) = user_id);
create policy "lembretes: mudar os meus" on public.lembretes_config for update using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "lembretes: apagar os meus" on public.lembretes_config for delete using ((select auth.uid()) = user_id);

-- O que já foi enviado (evita repetir). Só a Edge Function (service role) usa; RLS sem políticas.
create table if not exists public.lembretes_enviados (
  user_id uuid not null references auth.users (id) on delete cascade,
  tipo text not null,
  chave text not null,
  enviado_em timestamptz not null default now(),
  primary key (user_id, tipo, chave)
);
alter table public.lembretes_enviados enable row level security;

-- Chaves VAPID: geradas pela própria Edge Function no primeiro uso.
-- A privada fica só aqui (RLS sem políticas: só o service role lê). Nunca vai para o git.
create table if not exists public.push_chaves (
  id smallint primary key default 1 check (id = 1),
  publica text not null,
  jwk jsonb not null,
  criado_em timestamptz not null default now()
);
alter table public.push_chaves enable row level security;

-- Segredo que o agendador envia para a Edge Function, gerado aqui mesmo e guardado no Vault
do $$
begin
  if not exists (select 1 from vault.secrets where name = 'lembretes_cron_secret') then
    perform vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'lembretes_cron_secret');
  end if;
end $$;

-- A Edge Function confere o segredo sem precisar conhecê-lo
create or replace function public.lembretes_segredo_ok(p_segredo text)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(p_segredo, '') <> '' and exists (
    select 1 from vault.decrypted_secrets where name = 'lembretes_cron_secret' and decrypted_secret = p_segredo);
$$;
revoke all on function public.lembretes_segredo_ok(text) from public, anon, authenticated;
grant execute on function public.lembretes_segredo_ok(text) to service_role;

-- Dias distintos com treino registrado (uma linha por dia, não por série)
create or replace function public.lembretes_dias_treino(p_user uuid, p_desde date, p_ate date)
returns setof date language sql stable security definer set search_path = '' as $$
  select distinct r.data from public.registros_carga r
  where r.user_id = p_user and r.data between p_desde and p_ate order by 1;
$$;
revoke all on function public.lembretes_dias_treino(uuid, date, date) from public, anon, authenticated;
grant execute on function public.lembretes_dias_treino(uuid, date, date) to service_role;

-- Agendamento: chama a Edge Function no minuto 0 de cada hora
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;
select cron.schedule(
  'enviar-lembretes',
  '0 * * * *',
  $$
  select net.http_post(
    url := 'https://ybmfnhrlchwxysrmbhkn.supabase.co/functions/v1/enviar-lembretes',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'lembretes_cron_secret')
    ),
    body := '{"origem":"cron"}'::jsonb,
    timeout_milliseconds := 55000
  );
  $$
);

-- Limpeza: apaga registros de envio com mais de 14 dias (todo dia às 4h UTC)
select cron.schedule('limpar-lembretes-enviados', '17 4 * * *', $$ delete from public.lembretes_enviados where enviado_em < now() - interval '14 days' $$);

-- Registra o aparelho para a conta logada (se o mesmo celular trocar de conta, passa para a nova)
create or replace function public.registrar_push(p_endpoint text, p_p256dh text, p_auth text, p_aparelho text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := (select auth.uid());
begin
  if v_uid is null then raise exception 'login necessário'; end if;
  if p_endpoint is null or p_endpoint not like 'https://%' or length(p_endpoint) > 1000 then raise exception 'inscrição inválida'; end if;
  delete from public.push_inscricoes where endpoint = p_endpoint and user_id <> v_uid;
  insert into public.push_inscricoes (user_id, endpoint, p256dh, auth, aparelho)
  values (v_uid, p_endpoint, p_p256dh, p_auth, left(p_aparelho, 120))
  on conflict (endpoint) do update set p256dh = excluded.p256dh, auth = excluded.auth, aparelho = excluded.aparelho;
  insert into public.lembretes_config (user_id) values (v_uid) on conflict (user_id) do nothing;
end $$;
revoke all on function public.registrar_push(text, text, text, text) from public, anon;
grant execute on function public.registrar_push(text, text, text, text) to authenticated;
