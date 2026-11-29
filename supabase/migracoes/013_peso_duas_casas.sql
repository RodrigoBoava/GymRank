-- 013: peso com 2 casas decimais (ex.: 81,25 kg), em todas as tabelas que guardam peso.
-- O gatilho que copia o peso mais recente para o perfil depende da coluna: é recriado igual.
drop trigger if exists peso_corporal_sincroniza on public.peso_corporal;
alter table public.perfis alter column peso_kg type numeric(5,2);
alter table public.peso_corporal alter column peso_kg type numeric(5,2);
alter table public.medidas_corporais alter column peso_kg type numeric(5,2);
alter table public.bioimpedancias alter column peso_kg type numeric(5,2);
alter table public.avaliacoes_bf alter column peso_kg type numeric(5,2);
create trigger peso_corporal_sincroniza after insert or update of peso_kg, data on public.peso_corporal
  for each row execute function public.sincronizar_peso_perfil();