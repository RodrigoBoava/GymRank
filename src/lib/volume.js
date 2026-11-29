import { addDias, formatarData, inicioDaSemana } from "./datas.js";
const FMT_T = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });

// Faixa usada com frequência para hipertrofia (Schoenfeld e cols.): ~10 a 20 séries
// por grupo muscular na semana. Serve como referência, não como regra.
export const SERIES_MIN_REF = 10;
export const SERIES_MAX_REF = 20;

export const CORES_GRUPO = {
  perna: "#ff6a13", costas: "#4aa3ff", peito: "#34d399", ombro: "#f5c542",
  biceps: "#c084fc", triceps: "#f472b6", abdomen: "#22d3ee",
};
export const corDoGrupo = (g) => CORES_GRUPO[g] ?? "#7a859e";

// registros: [{ data, grupo, repeticoes, carga_total_kg, tipo_carga }]
// Semanas de domingo a sábado (igual ao calendário de frequência), da mais antiga à atual.
// Séries = séries registradas; volume = soma de carga × repetições (kg).
export function volumeSemanal(registros, hoje, semanas = 8) {
  const atual = inicioDaSemana(hoje);
  const lista = Array.from({ length: semanas }, (_, i) => {
    const inicio = addDias(atual, -7 * (semanas - 1 - i));
    return {
      inicio, fim: addDias(inicio, 6), rotulo: i === semanas - 1 ? "Esta" : formatarData(inicio),
      total: { series: 0, volume: 0 }, porGrupo: {},
    };
  });
  const porInicio = new Map(lista.map((s) => [s.inicio, s]));
  const totaisGrupo = {};

  for (const r of registros ?? []) {
    const reps = Number(r.repeticoes);
    if (r.tipo_carga === "cardio" || r.grupo === "cardio" || !(reps >= 1)) continue;
    const semana = porInicio.get(inicioDaSemana(r.data));
    if (!semana) continue;
    const volume = (Number(r.carga_total_kg) || 0) * reps;
    const g = (semana.porGrupo[r.grupo] ??= { series: 0, volume: 0 });
    g.series += 1;
    g.volume += volume;
    semana.total.series += 1;
    semana.total.volume += volume;
    totaisGrupo[r.grupo] = (totaisGrupo[r.grupo] ?? 0) + 1;
  }

  for (const s of lista) {
    s.total.volume = Math.round(s.total.volume);
    for (const g of Object.values(s.porGrupo)) g.volume = Math.round(g.volume);
  }
  const grupos = Object.keys(totaisGrupo).sort((a, b) => totaisGrupo[b] - totaisGrupo[a]);
  return { semanas: lista, grupos };
}

// Situação de um grupo na semana em relação à faixa de referência
export function faixaSeries(series) {
  if (series === 0) return { id: "zero", rotulo: "sem treino", cor: "text-zinc-500" };
  if (series < SERIES_MIN_REF) return { id: "abaixo", rotulo: "abaixo da faixa", cor: "text-azul-300" };
  if (series <= SERIES_MAX_REF) return { id: "faixa", rotulo: "na faixa", cor: "text-ok-400" };
  return { id: "acima", rotulo: "acima da faixa", cor: "text-brand-400" };
}

export const formatarVolume = (kg) =>
  kg >= 1000 ? `${FMT_T.format(kg / 1000)} t` : `${Math.round(kg)} kg`;