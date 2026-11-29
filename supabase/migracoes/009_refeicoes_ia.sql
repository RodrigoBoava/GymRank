-- 009: diário de refeições (calorias e macros) e limite diário de uso da IA de calorias por foto

create table if not exists public.refeicoes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  data date not null,
  momento text not null default 'outro' check (momento in ('cafe', 'almoco', 'lanche', 'jantar', 'outro')),
  descricao text check (char_length(descricao) <= 200),
  itens jsonb not null default '[]'::jsonb check (jsonb_typeof(itens) = 'array' and jsonb_array_length(itens) <= 30),
  kcal integer not null check (kcal between 0 and 10000),
  proteina_g numeric(6,1) not null default 0 check (proteina_g between 0 and 1000),
  carbo_g numeric(6,1) not null default 0 check (carbo_g between 0 and 2000),
  gordura_g numeric(6,1) not null default 0 check (gordura_g between 0 and 1000),
  origem text not null default 'manual' check (origem in ('ia', 'manual')),
  criado_em timestamptz not null default now()
);
create index if not exists refeicoes_user_data on public.refeicoes (user_id, data);

alter table public.refeicoes enable row level security;
create policy "refeicoes: ver as minhas" on public.refeicoes for select to authenticated using (user_id = (select auth.uid()));
create policy "refeicoes: criar as minhas" on public.refeicoes for insert to authenticated with check (user_id = (select auth.uid()));
create policy "refeicoes: alterar as minhas" on public.refeicoes for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "refeicoes: apagar as minhas" on public.refeicoes for delete to authenticated using (user_id = (select auth.uid()));

-- Contador de uso da IA por dia (só a função abaixo escreve aqui)
create table if not exists public.ia_uso (
  user_id uuid not null references auth.users(id) on delete cascade,
  data date not null,
  usos integer not null default 0,
  primary key (user_id, data)
);
alter table public.ia_uso enable row level security;
create policy "ia_uso: ver o meu" on public.ia_uso for select to authenticated using (user_id = (select auth.uid()));

-- Consome 1 uso do dia (fuso de Brasília). Devolve quantos restam; recusa ao passar do limite.
create or replace function public.consumir_uso_ia(p_limite integer default 15)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  v_usos integer;
begin
  if v_uid is null then
    raise exception 'É preciso estar logado';
  end if;
  insert into public.ia_uso (user_id, data, usos) values (v_uid, v_hoje, 1)
  on conflict (user_id, data) do update set usos = public.ia_uso.usos + 1
  returning usos into v_usos;
  if v_usos > least(greatest(p_limite, 1), 30) then
    raise exception 'LIMITE_DIARIO';
  end if;
  return least(greatest(p_limite, 1), 30) - v_usos;
end;
$$;

revoke execute on function public.consumir_uso_ia(integer) from public, anon;
grant execute on function public.consumir_uso_ia(integer) to authenticated;