-- 012: pontos só para registros feitos em até 2 dias depois da data (e no máximo 1 dia "adiantado").
-- Registros mais antigos continuam salvos no histórico (gráficos, recordes, frequência), mas não pontuam.
-- criado_em passa a ser definido SEMPRE pelo banco: ninguém consegue enviar uma data de criação falsa pela API.

create or replace function public.gr_travar_criado_em()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.criado_em := now();
  else
    new.criado_em := old.criado_em;
  end if;
  return new;
end;
$$;
revoke execute on function public.gr_travar_criado_em() from public, anon, authenticated;

drop trigger if exists travar_criado_em on public.registros_carga;
create trigger travar_criado_em before insert or update on public.registros_carga
  for each row execute function public.gr_travar_criado_em();
drop trigger if exists travar_criado_em on public.recordes;
create trigger travar_criado_em before insert or update on public.recordes
  for each row execute function public.gr_travar_criado_em();
drop trigger if exists travar_criado_em on public.hidratacao_registros;
create trigger travar_criado_em before insert or update on public.hidratacao_registros
  for each row execute function public.gr_travar_criado_em();

-- Mesma pontuação de antes, com o filtro de prazo em treinos, água e recordes
create or replace function public.gr_eventos(p_ate date)
returns table(user_id uuid, data date, tipo text, pontos integer)
language sql
stable security definer
set search_path to 'public'
as $function$
with
treinos as (
  select distinct r.user_id, r.data from registros_carga r
  where r.data <= p_ate and r.data >= gr_inicio()
    and ((r.criado_em at time zone 'America/Sao_Paulo')::date - r.data) between -1 and 2
),
agua_dia as (
  select h.user_id, h.data, sum(h.quantidade_ml) as total
  from hidratacao_registros h where h.data <= p_ate and h.data >= gr_inicio()
    and ((h.criado_em at time zone 'America/Sao_Paulo')::date - h.data) between -1 and 2
  group by h.user_id, h.data
),
agua_ok as (
  select a.user_id, a.data from agua_dia a
  where a.total >= coalesce((
    select m.meta_ml from hidratacao_metas m
    where m.user_id = a.user_id and m.vigente_desde <= a.data
    order by m.vigente_desde desc limit 1), 2000)
),
rec_dia as (
  select distinct rc.user_id, rc.data, rc.exercicio from recordes rc
  where rc.data <= p_ate and rc.data >= gr_inicio()
    and ((rc.criado_em at time zone 'America/Sao_Paulo')::date - rc.data) between -1 and 2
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
$function$;

revoke execute on function public.gr_eventos(date) from public, anon, authenticated;

-- Higiene: função de gatilho antiga não precisa ser executável por visitantes
revoke execute on function public.sincronizar_peso_perfil() from public, anon;
