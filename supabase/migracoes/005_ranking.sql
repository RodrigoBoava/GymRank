-- =====================================================================
-- GymRank, Ranking: pontos, ligas, conquistas e grupos com código de convite
-- Pode ser executado mais de uma vez. Não altera nem apaga dados existentes.
--
-- A pontuação é CALCULADA a partir do que já existe no banco (séries registradas,
-- água, recordes). Não há uma tabela de pontos que alguém possa editar.
--
-- Como pontuar (por pessoa):
--   treino ......... +10 por dia com séries registradas
--   agua ........... +5  por dia em que bateu a meta de água
--   recorde ........ +15 por exercício com recorde pessoal no dia (máx. 3 por dia)
--   semana_treino .. +20 quando completa a meta de treinos da semana (dias do perfil, 2 a 6)
--   semana_agua .... +10 quando bate a meta de água em 5 dias da mesma semana
--   conquista:* .... bônus únicos (primeiro treino, 10/50/100 treinos, recordes, água, sequências)
-- Semanas de domingo a sábado, como no restante do app.
-- =====================================================================

-- ---------- Grupos (amigos, academia) ----------
create table if not exists public.grupos (
  id uuid primary key default gen_random_uuid(),
  nome text not null check (char_length(nome) between 2 and 40),
  codigo text not null unique check (codigo ~ '^[A-Z0-9]{6}$'),
  dono uuid not null default auth.uid() references auth.users(id) on delete cascade,
  criado_em timestamptz not null default now()
);

create table if not exists public.grupo_membros (
  grupo_id uuid not null references public.grupos(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  entrou_em timestamptz not null default now(),
  primary key (grupo_id, user_id)
);
create index if not exists grupo_membros_user_idx on public.grupo_membros (user_id);
create index if not exists grupos_dono_idx on public.grupos (dono);

alter table public.grupos enable row level security;
alter table public.grupo_membros enable row level security;

-- Vê só os grupos de que participa; só o dono apaga o grupo
drop policy if exists grupos_membro_ve on public.grupos;
create policy grupos_membro_ve on public.grupos for select to authenticated
  using (exists (select 1 from public.grupo_membros m where m.grupo_id = grupos.id and m.user_id = (select auth.uid())));
drop policy if exists grupos_dono_apaga on public.grupos;
create policy grupos_dono_apaga on public.grupos for delete to authenticated
  using (dono = (select auth.uid()));

-- Vê e apaga (sai do grupo) só a própria participação. Entrar/criar é feito pelas funções abaixo.
drop policy if exists membros_proprios on public.grupo_membros;
create policy membros_proprios on public.grupo_membros for select to authenticated
  using (user_id = (select auth.uid()));
drop policy if exists membros_sair on public.grupo_membros;
create policy membros_sair on public.grupo_membros for delete to authenticated
  using (user_id = (select auth.uid()));

-- ---------- Eventos de pontuação (uso interno) ----------
create or replace function public.gr_eventos(p_ate date)
returns table (user_id uuid, data date, tipo text, pontos int)
language sql stable security definer set search_path = public
as $$
with
treinos as (
  select distinct r.user_id, r.data from registros_carga r where r.data <= p_ate
),
agua_dia as (
  select h.user_id, h.data, sum(h.quantidade_ml) as total
  from hidratacao_registros h where h.data <= p_ate group by h.user_id, h.data
),
agua_ok as (
  select a.user_id, a.data from agua_dia a
  where a.total >= coalesce((
    select m.meta_ml from hidratacao_metas m
    where m.user_id = a.user_id and m.vigente_desde <= a.data
    order by m.vigente_desde desc limit 1), 2000)
),
rec_dia as (
  select distinct rc.user_id, rc.data, rc.exercicio from recordes rc where rc.data <= p_ate
),
rec as (
  select x.user_id, x.data from (
    select rd.*, row_number() over (partition by rd.user_id, rd.data order by rd.exercicio) as n from rec_dia rd
  ) x where x.n <= 3
),
alvo as (
  select u.id as user_id, least(greatest(coalesce(p.dias_treino_semana, 3), 2), 6) as alvo
  from auth.users u left join perfis p on p.user_id = u.id
),
treino_semana as (
  select t.user_id, t.data, (t.data - extract(dow from t.data)::int) as semana,
         row_number() over (partition by t.user_id, (t.data - extract(dow from t.data)::int) order by t.data) as n
  from treinos t
),
semanas_ok as (
  select ts.user_id, ts.data, ts.semana from treino_semana ts join alvo a on a.user_id = ts.user_id where ts.n = a.alvo
),
agua_semana as (
  select ao.user_id, ao.data,
         row_number() over (partition by ao.user_id, (ao.data - extract(dow from ao.data)::int) order by ao.data) as n
  from agua_ok ao
),
base as (
  select t.user_id, t.data, 'treino'::text as tipo, 10 as pontos from treinos t
  union all select ao.user_id, ao.data, 'agua', 5 from agua_ok ao
  union all select r.user_id, r.data, 'recorde', 15 from rec r
  union all select so.user_id, so.data, 'semana_treino', 20 from semanas_ok so
  union all select aw.user_id, aw.data, 'semana_agua', 10 from agua_semana aw where aw.n = 5
),
ordinais as (
  select b.user_id, b.data, b.tipo, row_number() over (partition by b.user_id, b.tipo order by b.data) as n
  from base b where b.tipo in ('treino', 'agua', 'recorde')
),
sequencia as (
  -- semanas seguidas cumprindo a meta (ilhas de semanas consecutivas)
  select z.user_id, z.data, row_number() over (partition by z.user_id, z.grp order by z.semana) as n
  from (
    select so.user_id, so.data, so.semana,
           so.semana - (row_number() over (partition by so.user_id order by so.semana))::int * 7 as grp
    from semanas_ok so
  ) z
),
conquistas as (
  select o.user_id, o.data, 'conquista:' || c.id, c.pontos
  from ordinais o
  join (values
    ('treino', 1, 'primeiro_treino', 10), ('treino', 10, 'treinos_10', 25),
    ('treino', 50, 'treinos_50', 50), ('treino', 100, 'treinos_100', 100),
    ('recorde', 1, 'primeiro_recorde', 10), ('recorde', 10, 'recordes_10', 25), ('recorde', 50, 'recordes_50', 50),
    ('agua', 7, 'agua_7', 15), ('agua', 30, 'agua_30', 40), ('agua', 100, 'agua_100', 80)
  ) as c(tipo, n, id, pontos) on c.tipo = o.tipo and c.n = o.n
  union all
  (select distinct on (s.user_id) s.user_id, s.data, 'conquista:sequencia_4', 40
   from sequencia s where s.n = 4 order by s.user_id, s.data)
  union all
  (select distinct on (s.user_id) s.user_id, s.data, 'conquista:sequencia_12', 100
   from sequencia s where s.n = 12 order by s.user_id, s.data)
)
select * from base
union all
select * from conquistas;
$$;

revoke execute on function public.gr_eventos(date) from public, anon, authenticated;

-- ---------- Meus pontos (detalhe só da própria pessoa) ----------
create or replace function public.meus_eventos(p_hoje date)
returns table (data date, tipo text, pontos int)
language sql stable security definer set search_path = public
as $$
  select e.data, e.tipo, e.pontos from public.gr_eventos(p_hoje) e
  where e.user_id = (select auth.uid())
  order by e.data;
$$;

-- ---------- Ranking ----------
-- p_periodo: 'semana' | 'mes' | 'geral'. p_sexo: 'masculino' | 'feminino' | null. p_grupo: id do grupo ou null.
-- Mostra só nome e pontos de cada pessoa (nunca cargas, água ou dados de saúde).
create or replace function public.ranking(p_hoje date, p_periodo text default 'semana', p_sexo text default null, p_grupo uuid default null)
returns table (posicao bigint, nome text, pontos bigint, pontos_total bigint, eu boolean)
language plpgsql stable security definer set search_path = public
as $$
#variable_conflict use_column
declare
  v_uid uuid := (select auth.uid());
  v_desde date;
begin
  if v_uid is null then
    raise exception 'É preciso estar logado';
  end if;
  if p_grupo is not null and not exists (
    select 1 from public.grupo_membros m where m.grupo_id = p_grupo and m.user_id = v_uid
  ) then
    raise exception 'Você não participa deste grupo';
  end if;

  v_desde := case p_periodo
    when 'semana' then p_hoje - extract(dow from p_hoje)::int
    when 'mes' then date_trunc('month', p_hoje)::date
    else '2000-01-01'::date
  end;

  return query
  with ev as (
    select e.user_id, e.data, e.pontos from public.gr_eventos(p_hoje) e
  ),
  tot as (
    select ev.user_id, sum(ev.pontos) as total, coalesce(sum(ev.pontos) filter (where ev.data >= v_desde), 0) as periodo
    from ev group by ev.user_id
  ),
  participantes as (
    select u.id,
           coalesce(nullif(trim(p.nome), ''), nullif(trim(u.raw_user_meta_data ->> 'nome'), ''), 'Atleta') as nome
    from auth.users u
    left join public.perfis p on p.user_id = u.id
    where (p_grupo is null or exists (select 1 from public.grupo_membros m where m.grupo_id = p_grupo and m.user_id = u.id))
      and (p_sexo is null or p.sexo = p_sexo)
  ),
  ordenado as (
    select rank() over (order by coalesce(t.periodo, 0) desc, coalesce(t.total, 0) desc) as pos,
           pa.nome, coalesce(t.periodo, 0)::bigint as pts, coalesce(t.total, 0)::bigint as pts_total, pa.id = v_uid as sou_eu
    from participantes pa left join tot t on t.user_id = pa.id
  )
  select o.pos, o.nome, o.pts, o.pts_total, o.sou_eu
  from ordenado o
  where o.pos <= 100 or o.sou_eu
  order by o.pos, o.nome;
end;
$$;

-- ---------- Grupos: criar, entrar, listar ----------
create or replace function public.criar_grupo(p_nome text)
returns table (id uuid, codigo text)
language plpgsql security definer set search_path = public
as $$
#variable_conflict use_column
declare
  v_uid uuid := (select auth.uid());
  v_codigo text;
  v_id uuid;
  v_alfabeto text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; -- sem 0/O e 1/I para evitar confusão
begin
  if v_uid is null then raise exception 'É preciso estar logado'; end if;
  if char_length(trim(coalesce(p_nome, ''))) < 2 then raise exception 'Nome do grupo muito curto'; end if;
  if (select count(*) from public.grupos g where g.dono = v_uid) >= 10 then raise exception 'Limite de 10 grupos criados'; end if;
  loop
    v_codigo := '';
    for i in 1..6 loop
      v_codigo := v_codigo || substr(v_alfabeto, 1 + floor(random() * length(v_alfabeto))::int, 1);
    end loop;
    exit when not exists (select 1 from public.grupos g where g.codigo = v_codigo);
  end loop;
  insert into public.grupos (nome, codigo, dono) values (left(trim(p_nome), 40), v_codigo, v_uid) returning grupos.id into v_id;
  insert into public.grupo_membros (grupo_id, user_id) values (v_id, v_uid);
  return query select v_id, v_codigo;
end;
$$;

create or replace function public.entrar_grupo(p_codigo text)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  v_uid uuid := (select auth.uid());
  v_id uuid;
begin
  if v_uid is null then raise exception 'É preciso estar logado'; end if;
  select g.id into v_id from public.grupos g where g.codigo = upper(trim(p_codigo));
  if v_id is null then raise exception 'Código não encontrado'; end if;
  if (select count(*) from public.grupo_membros m where m.grupo_id = v_id) >= 500 then raise exception 'Grupo cheio'; end if;
  insert into public.grupo_membros (grupo_id, user_id) values (v_id, v_uid) on conflict do nothing;
  return v_id;
end;
$$;

create or replace function public.meus_grupos()
returns table (id uuid, nome text, codigo text, membros bigint, sou_dono boolean)
language sql stable security definer set search_path = public
as $$
  select g.id, g.nome, g.codigo,
         (select count(*) from public.grupo_membros m2 where m2.grupo_id = g.id),
         g.dono = (select auth.uid())
  from public.grupos g
  join public.grupo_membros m on m.grupo_id = g.id and m.user_id = (select auth.uid())
  order by m.entrou_em;
$$;

revoke execute on function public.meus_eventos(date) from public, anon;
revoke execute on function public.ranking(date, text, text, uuid) from public, anon;
revoke execute on function public.criar_grupo(text) from public, anon;
revoke execute on function public.entrar_grupo(text) from public, anon;
revoke execute on function public.meus_grupos() from public, anon;
grant execute on function public.meus_eventos(date) to authenticated;
grant execute on function public.ranking(date, text, text, uuid) to authenticated;
grant execute on function public.criar_grupo(text) to authenticated;
grant execute on function public.entrar_grupo(text) to authenticated;
grant execute on function public.meus_grupos() to authenticated;