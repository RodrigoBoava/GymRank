import { Suspense, lazy, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Flame } from "lucide-react";
import AoAparecer from "../AoAparecer";
import { supabase } from "../../lib/supabase.js";
import { addDias, hojeISO, inicioDaSemana } from "../../lib/datas.js";
import { gastoPorSemana } from "../../lib/gastoTreino.js";

const GraficoCaloriasTreino = lazy(() => import("./GraficoCaloriasTreino"));
const SEMANAS = 8;
const CAMPOS = "exercicio,data,grupo,tipo_carga,repeticoes,carga_total_kg,duracao_min,criado_em";

// Séries das últimas 8 semanas + 90 dias antes (para a carga relativa), em páginas de 1000
async function buscarRegistros(desde) {
  const linhas = [];
  for (let de = 0; de < 6000; de += 1000) {
    const { data, error } = await supabase.from("registros_carga").select(CAMPOS).gte("data", desde).order("data").range(de, de + 999);
    if (error) throw error;
    linhas.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }
  return linhas;
}

function Conteudo({ peso }) {
  const hoje = hojeISO();
  const [estado, setEstado] = useState({ registros: null, erro: false });

  useEffect(() => {
    let ativo = true;
    const desde = addDias(inicioDaSemana(hoje), -7 * (SEMANAS - 1) - 90);
    buscarRegistros(desde)
      .then((registros) => ativo && setEstado({ registros, erro: false }))
      .catch(() => ativo && setEstado({ registros: [], erro: true }));
    return () => { ativo = false; };
  }, [hoje]);

  const semanas = useMemo(
    () => (estado.registros ? gastoPorSemana(estado.registros, { peso, hoje, semanas: SEMANAS }) : null),
    [estado.registros, peso, hoje]
  );

  if (estado.erro) return <p role="alert" className="text-sm text-red-300">Não foi possível carregar seus treinos.</p>;
  if (!semanas) return <div className="h-72 w-full animate-pulse rounded-xl bg-white/5" />;

  const atual = semanas.at(-1);
  const anteriores = semanas.slice(0, -1).filter((s) => s.kcal > 0);
  const media = anteriores.length ? Math.round(anteriores.reduce((t, s) => t + s.kcal, 0) / anteriores.length) : 0;
  const total = semanas.reduce((t, s) => t + s.kcal, 0);

  if (!total) {
    return (
      <p className="text-sm text-zinc-400">
        Ainda não há treinos nas últimas semanas. <Link to="/treino" className="font-semibold text-brand-400 hover:underline">Registre um treino</Link> e
        as calorias aparecem aqui.
      </p>
    );
  }

  return (
    <>
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-xl bg-white/5 px-3 py-2.5">
          <p className="text-xs text-zinc-400">Esta semana</p>
          <p className="font-display text-2xl font-extrabold text-brand-400">~{atual.kcal} <span className="text-sm font-semibold text-zinc-400">kcal</span></p>
          <p className="text-[11px] text-zinc-500">{atual.treinos} {atual.treinos === 1 ? "treino" : "treinos"} · ~{atual.minutos} min</p>
        </div>
        <div className="rounded-xl bg-white/5 px-3 py-2.5">
          <p className="text-xs text-zinc-400">Média por semana</p>
          <p className="font-display text-2xl font-extrabold text-white">{media ? `~${media}` : "–"} <span className="text-sm font-semibold text-zinc-400">kcal</span></p>
          <p className="text-[11px] text-zinc-500">nas semanas anteriores com treino</p>
        </div>
      </div>
      <div className="mt-4">
        <Suspense fallback={<div className="h-52 w-full animate-pulse rounded-xl bg-white/5" />}>
          <GraficoCaloriasTreino semanas={semanas} />
        </Suspense>
      </div>
    </>
  );
}

export default function CaloriasTreinoSemanal({ peso }) {
  return (
    <section className="cartao mt-4 p-5" aria-labelledby="titulo-kcal-treino">
      <h2 id="titulo-kcal-treino" className="flex items-center gap-2 font-display text-2xl font-extrabold uppercase tracking-wide">
        <Flame className="size-5 text-brand-400" /> Calorias nos treinos
      </h2>
      <p className="mb-4 text-xs text-zinc-500">Calorias ativas por semana, estimadas pelas suas cargas, repetições e tempo de treino.</p>
      {peso ? (
        // Fica abaixo da dobra: só busca os dados e monta o gráfico quando a pessoa rola até aqui
        <AoAparecer altura="h-72">
          <Conteudo peso={peso} />
        </AoAparecer>
      ) : (
        <p className="text-sm text-zinc-400">
          <Link to="/perfil" className="font-semibold text-brand-400 hover:underline">Informe seu peso</Link> para ver as calorias dos seus treinos.
        </p>
      )}
    </section>
  );
}
