-- 011: avaliação corporal completa
-- 1) medidas_corporais ganha lados direito/esquerdo, pescoço, abdômen e os dados da avaliação (peso, altura, idade)
--    (braco_cm, coxa_cm e panturrilha_cm passam a ser o lado DIREITO)
-- 2) bioimpedancias: resultados digitados de balança/aparelho (separados dos cálculos)
-- 3) avaliacoes_bf: cálculos de BF% por método antropométrico (US Navy e Deurenberg), cada um identificado

alter table public.medidas_corporais
  add column if not exists braco_esq_cm numeric(5,1) check (braco_esq_cm between 10 and 90),
  add column if not exists coxa_esq_cm numeric(5,1) check (coxa_esq_cm between 20 and 130),
  add column if not exists panturrilha_esq_cm numeric(5,1) check (panturrilha_esq_cm between 15 and 80),
  add column if not exists pescoco_cm numeric(5,1) check (pescoco_cm between 20 and 70),
  add column if not exists abdomen_cm numeric(5,1) check (abdomen_cm between 30 and 250),
  add column if not exists peso_kg numeric(5,1) check (peso_kg between 20 and 400),
  add column if not exists altura_cm numeric(5,1) check (altura_cm between 100 and 250),
  add column if not exists idade smallint check (idade between 14 and 110);

alter table public.medidas_corporais drop constraint if exists medidas_corporais_check;
alter table public.medidas_corporais add constraint medidas_corporais_alguma_medida check (
  num_nonnulls(cintura_cm, quadril_cm, peito_cm, braco_cm, braco_esq_cm, coxa_cm, coxa_esq_cm,
               panturrilha_cm, panturrilha_esq_cm, pescoco_cm, abdomen_cm, peso_kg, gordura_pct) > 0
);

-- ===== Bioimpedância =====
create table if not exists public.bioimpedancias (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  data date not null,
  gordura_pct numeric(4,1) check (gordura_pct between 2 and 70),
  peso_kg numeric(5,1) check (peso_kg between 20 and 400),
  massa_gordura_kg numeric(5,1) check (massa_gordura_kg between 0.5 and 300),
  massa_muscular_kg numeric(5,1) check (massa_muscular_kg between 5 and 200),
  massa_magra_kg numeric(5,1) check (massa_magra_kg between 10 and 300),
  agua_pct numeric(4,1) check (agua_pct between 20 and 80),
  gordura_visceral numeric(4,1) check (gordura_visceral between 1 and 60),
  idade_metabolica smallint check (idade_metabolica between 10 and 110),
  criado_em timestamptz not null default now(),
  unique (user_id, data),
  check (num_nonnulls(gordura_pct, peso_kg, massa_gordura_kg, massa_muscular_kg, massa_magra_kg, agua_pct, gordura_visceral, idade_metabolica) > 0),
  check (massa_gordura_kg is null or peso_kg is null or massa_gordura_kg < peso_kg),
  check (massa_magra_kg is null or peso_kg is null or massa_magra_kg <= peso_kg)
);
alter table public.bioimpedancias enable row level security;
create policy "bio: ver as minhas" on public.bioimpedancias for select to authenticated using (user_id = (select auth.uid()));
create policy "bio: criar as minhas" on public.bioimpedancias for insert to authenticated with check (user_id = (select auth.uid()));
create policy "bio: alterar as minhas" on public.bioimpedancias for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "bio: apagar as minhas" on public.bioimpedancias for delete to authenticated using (user_id = (select auth.uid()));

-- ===== Cálculos de BF% =====
create table if not exists public.avaliacoes_bf (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  data date not null,
  metodo text not null check (metodo in ('navy', 'deurenberg')),
  gordura_pct numeric(4,1) not null check (gordura_pct between 2 and 70),
  peso_kg numeric(5,1) not null check (peso_kg between 20 and 400),
  altura_cm numeric(5,1) check (altura_cm between 100 and 250),
  idade smallint check (idade between 14 and 110),
  sexo text not null check (sexo in ('masculino', 'feminino')),
  entradas jsonb not null default '{}'::jsonb,
  criado_em timestamptz not null default now(),
  unique (user_id, data, metodo)
);
alter table public.avaliacoes_bf enable row level security;
create policy "bf: ver as minhas" on public.avaliacoes_bf for select to authenticated using (user_id = (select auth.uid()));
create policy "bf: criar as minhas" on public.avaliacoes_bf for insert to authenticated with check (user_id = (select auth.uid()));
create policy "bf: alterar as minhas" on public.avaliacoes_bf for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "bf: apagar as minhas" on public.avaliacoes_bf for delete to authenticated using (user_id = (select auth.uid()));