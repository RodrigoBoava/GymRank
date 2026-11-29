-- 008: medidas corporais, fotos de progresso (armazenamento privado) e exclusão de conta (LGPD)

-- ===== Medidas corporais (uma linha por dia; só os campos preenchidos) =====
create table if not exists public.medidas_corporais (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  data date not null,
  cintura_cm numeric(5,1) check (cintura_cm between 30 and 250),
  quadril_cm numeric(5,1) check (quadril_cm between 30 and 250),
  peito_cm numeric(5,1) check (peito_cm between 30 and 250),
  braco_cm numeric(5,1) check (braco_cm between 10 and 90),
  coxa_cm numeric(5,1) check (coxa_cm between 20 and 130),
  panturrilha_cm numeric(5,1) check (panturrilha_cm between 15 and 80),
  gordura_pct numeric(4,1) check (gordura_pct between 2 and 70),
  criado_em timestamptz not null default now(),
  unique (user_id, data),
  check (num_nonnulls(cintura_cm, quadril_cm, peito_cm, braco_cm, coxa_cm, panturrilha_cm, gordura_pct) > 0)
);

alter table public.medidas_corporais enable row level security;
create policy "medidas: ver as minhas" on public.medidas_corporais for select to authenticated using (user_id = (select auth.uid()));
create policy "medidas: criar as minhas" on public.medidas_corporais for insert to authenticated with check (user_id = (select auth.uid()));
create policy "medidas: alterar as minhas" on public.medidas_corporais for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "medidas: apagar as minhas" on public.medidas_corporais for delete to authenticated using (user_id = (select auth.uid()));

-- ===== Fotos de progresso (o arquivo fica no bucket privado "progresso", na pasta do usuário) =====
create table if not exists public.fotos_progresso (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  data date not null,
  angulo text not null check (angulo in ('frente', 'lado', 'costas')),
  caminho text not null unique,
  criado_em timestamptz not null default now(),
  check (split_part(caminho, '/', 1) = user_id::text)
);
create index if not exists fotos_progresso_user_data on public.fotos_progresso (user_id, data);

alter table public.fotos_progresso enable row level security;
create policy "fotos: ver as minhas" on public.fotos_progresso for select to authenticated using (user_id = (select auth.uid()));
create policy "fotos: criar as minhas" on public.fotos_progresso for insert to authenticated with check (user_id = (select auth.uid()));
create policy "fotos: apagar as minhas" on public.fotos_progresso for delete to authenticated using (user_id = (select auth.uid()));

-- Bucket privado: até 3 MB por foto, só imagens
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('progresso', 'progresso', false, 3145728, array['image/jpeg', 'image/webp', 'image/png'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- Cada usuário só enxerga e mexe na própria pasta: progresso/<user_id>/...
create policy "progresso: ver minha pasta" on storage.objects for select to authenticated
  using (bucket_id = 'progresso' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "progresso: enviar para minha pasta" on storage.objects for insert to authenticated
  with check (bucket_id = 'progresso' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "progresso: apagar da minha pasta" on storage.objects for delete to authenticated
  using (bucket_id = 'progresso' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ===== Excluir a própria conta (LGPD, art. 18) =====
-- Todas as tabelas do app apagam em cascata junto com o usuário.
-- As fotos precisam ser apagadas antes pelo app (o Storage não deixa apagar arquivos por SQL);
-- se ainda houver alguma, a exclusão é recusada, para não sobrar foto sem dono.
create or replace function public.excluir_minha_conta()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then
    raise exception 'É preciso estar logado';
  end if;
  if exists (
    select 1 from storage.objects o
    where o.bucket_id = 'progresso' and (storage.foldername(o.name))[1] = v_uid::text
  ) then
    raise exception 'Ainda há fotos de progresso. Tente de novo.';
  end if;
  delete from auth.users where id = v_uid;
end;
$$;

revoke execute on function public.excluir_minha_conta() from public, anon;
grant execute on function public.excluir_minha_conta() to authenticated;