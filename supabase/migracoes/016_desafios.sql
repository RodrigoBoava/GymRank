-- =====================================================================
-- Desafios entre amigos nos grupos ("quem treina mais em dezembro").
-- Qualquer membro cria um desafio com período e critério; todos do grupo
-- veem o placar. Critérios: dias treinados, pontos do ranking ou séries feitas.
-- Cargas e medidas continuam privadas: o placar mostra só o número do critério.
-- =====================================================================

create table if not exists public.grupo_desafios (
  id uuid primary key default gen_random_uuid(),
  grupo_id uuid not null references public.grupos (id) on delete cascade,
  nome text not null check (char_length(trim(nome)) between 3 and 50),
  metrica text not null check (metrica in ('dias', 'pontos', 'series')),
  inicio date not null,
  fim date not null,
  criado_por uuid not null default auth.uid() references auth.users (id) on delete cascade,
  criado_em timestamptz not null default now(),
  check (fim >= inicio and fim - inicio <= 92)
);
create index if not exists grupo_desafios_grupo_idx on public.grupo_desafios (grupo_id, fim desc);
create index if not exists grupo_desafios_criador_idx on public.grupo_desafios (criado_por);

alter table public.grupo_desafios enable row level security;

create policy "desafios: membros veem" on public.grupo_desafios
  for select to authenticated using (
    exists (select 1 from public.grupo_membros m where m.grupo_id = grupo_desafios.grupo_id and m.user_id = (select auth.uid()))
  );
-- Conta os desafios em andamento do grupo (função à parte: contar direto na regra dava recursão).
-- Só responde para quem é membro do grupo.
create or replace function public.desafios_em_andamento(p_grupo uuid)
returns bigint language sql stable security definer set search_path = '' as $$
  select count(*) from public.grupo_desafios d
  where d.grupo_id = p_grupo and d.fim >= current_date
    and exists (select 1 from public.grupo_membros m where m.grupo_id = p_grupo and m.user_id = (select auth.uid()))
$$;
revoke all on function public.desafios_em_andamento(uuid) from public, anon;
grant execute on function public.desafios_em_andamento(uuid) to authenticated;

-- Só cria em grupo de que participa, em seu próprio nome, e com até 5 desafios em andamento por grupo
create policy "desafios: membros criam" on public.grupo_desafios
  for insert to authenticated with check (
    criado_por = (select auth.uid())
    and exists (select 1 from public.grupo_membros m where m.grupo_id = grupo_desafios.grupo_id and m.user_id = (select auth.uid()))
    and fim >= current_date - 1
    and public.desafios_em_andamento(grupo_id) < 5
  );
-- Apaga quem criou ou o dono do grupo
create policy "desafios: criador ou dono apagam" on public.grupo_desafios
  for delete to authenticated using (
    criado_por = (select auth.uid())
    or exists (select 1 from public.grupos g where g.id = grupo_desafios.grupo_id and g.dono = (select auth.uid()))
  );

-- Placar do desafio: só para quem participa do grupo
create or replace function public.desafio_placar(p_desafio uuid, p_hoje date)
returns table (posicao bigint, nome text, valor bigint, eu boolean)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
declare
  v_uid uuid := (select auth.uid());
  d public.grupo_desafios;
  v_ate date;
begin
  if v_uid is null then raise exception 'É preciso estar logado'; end if;
  select * into d from public.grupo_desafios where id = p_desafio;
  if d.id is null or not exists (select 1 from public.grupo_membros m where m.grupo_id = d.grupo_id and m.user_id = v_uid) then
    raise exception 'Desafio não encontrado';
  end if;
  v_ate := least(d.fim, p_hoje);

  return query
  with membros as (
    select u.id,
           coalesce(nullif(trim(p.nome), ''), nullif(trim(u.raw_user_meta_data ->> 'nome'), ''), 'Atleta') as nome
    from public.grupo_membros m
    join auth.users u on u.id = m.user_id
    left join public.perfis p on p.user_id = u.id
    where m.grupo_id = d.grupo_id
  ),
  valores as (
    select mb.id, mb.nome,
      case d.metrica
        when 'dias' then (
          select count(distinct f.data) from public.frequencia f
          where f.user_id = mb.id and f.status = 'treinou' and f.data between d.inicio and v_ate)
        when 'series' then (
          select count(*) from public.registros_carga r
          where r.user_id = mb.id and r.data between d.inicio and v_ate and coalesce(r.repeticoes, 0) > 0 and r.tipo_carga <> 'cardio')
        else (
          select coalesce(sum(e.pontos), 0) from public.gr_eventos(p_hoje) e
          where e.user_id = mb.id and e.data between d.inicio and v_ate)
      end::bigint as valor
    from membros mb
  )
  select rank() over (order by v.valor desc), v.nome, v.valor, v.id = v_uid
  from valores v
  order by 1, v.nome;
end $$;
revoke all on function public.desafio_placar(uuid, date) from public, anon;
grant execute on function public.desafio_placar(uuid, date) to authenticated;
