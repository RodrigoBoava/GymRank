-- =====================================================================
-- GymRank, desempenho: regras de segurança (RLS) mais rápidas + índices
-- Pode ser executado mais de uma vez. Não altera nem apaga dados.
-- =====================================================================

-- 1) RLS: (select auth.uid()) é calculado UMA vez por consulta, em vez de
--    uma vez por linha. A regra continua exatamente a mesma: cada usuário
--    só vê e altera os próprios dados.
alter policy "cada usuario ve e edita so a propria ficha" on public.perfis
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

alter policy "cada usuario ve e edita so o proprio treino" on public.treino_itens
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

alter policy dono_fichas on public.fichas
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

alter policy dono_ficha_exercicios on public.ficha_exercicios
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

alter policy dono_registros_carga on public.registros_carga
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

alter policy dono_recordes on public.recordes
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

alter policy dono_frequencia on public.frequencia
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

alter policy dono_peso_corporal on public.peso_corporal
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- 2) Índices para as chaves estrangeiras (buscas e exclusões em cascata rápidas)
create index if not exists fichas_user_idx
  on public.fichas (user_id);
create index if not exists ficha_exercicios_user_idx
  on public.ficha_exercicios (user_id);
create index if not exists ficha_exercicios_ficha_user_idx
  on public.ficha_exercicios (ficha_id, user_id);
create index if not exists frequencia_ficha_user_idx
  on public.frequencia (ficha_id, user_id);
create index if not exists registros_carga_ficha_user_idx
  on public.registros_carga (ficha_id, user_id);