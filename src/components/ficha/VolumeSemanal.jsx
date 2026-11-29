import { useEffect, useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ChevronLeft, ChevronRight, Layers } from "lucide-react";
import { m as motion } from "framer-motion";
import { supabase } from "../../lib/supabase.js";
import { addDias, formatarData, hojeISO, inicioDaSemana } from "../../lib/datas.js";
import { nomeDoGrupo } from "../../lib/catalogo";
import {
  SERIES_MAX_REF, SERIES_MIN_REF, corDoGrupo, faixaSeries, formatarVolume, volumeSemanal,
} from "../../lib/volume.js";

const SEMANAS = 8;
const METRICAS = [
  { id: "series", nome: "Séries" },
  { id: "volume", nome: "Volume (kg)" },
];

function Dica({ active, payload, label, metrica }) {
  if (!active || !payload?.length) return null;
  const itens = payload.filter((p) => p.value > 0).reverse();
  return (
    <div className="rounded-xl border border-white/10 bg-ink-850 px-3 py-2 text-xs shadow-xl">
      <p className="mb-1 font-semibold text-white">Semana {label === "Esta" ? "atual" : `de ${label}`}</p>
      {itens.length === 0 && <p className="text-zinc-400">Sem treinos registrados</p>}
      {itens.map((p) => (
        <p key={p.dataKey} className="flex items-center gap-2 text-zinc-300">
          <span className="size-2 rounded-sm" style={{ background: p.color }} />
          {nomeDoGrupo(p.dataKey)}: <strong className="text-white">{metrica === "series" ? `${p.value} séries` : formatarVolume(p.value)}</strong>
        </p>
      ))}
    </div>
  );
}

export default function VolumeSemanal() {
  const hoje = hojeISO();
  const [registros, setRegistros] = useState(null);
  const [metrica, setMetrica] = useState("series");
  const [indice, setIndice] = useState(SEMANAS - 1); // semana em detalhe (padrão: a atual)

  useEffect(() => {
    let ativo = true;
    const desde = addDias(inicioDaSemana(hoje), -7 * (SEMANAS - 1));
    supabase
      .from("registros_carga")
      .select("data,grupo,repeticoes,carga_total_kg,tipo_carga")
      .gte("data", desde)
      .limit(5000)
      .then(({ data, error }) => ativo && setRegistros(error ? [] : data ?? []));
    return () => {
      ativo = false;
    };
  }, [hoje]);

  const { semanas, grupos } = useMemo(() => volumeSemanal(registros, hoje, SEMANAS), [registros, hoje]);
  const dados = semanas.map((s) => ({
    rotulo: s.rotulo,
    ...Object.fromEntries(grupos.map((g) => [g, s.porGrupo[g]?.[metrica] ?? 0])),
  }));

  if (registros === null) return <div className="cartao h-72 animate-pulse" />;
  if (!grupos.length) return null; // sem séries de musculação nas últimas semanas

  const semana = semanas[indice];
  const anterior = semanas[indice - 1];
  const linhas = grupos
    .map((g) => ({ g, atual: semana.porGrupo[g]?.[metrica] ?? 0, antes: anterior?.porGrupo[g]?.[metrica] ?? null, series: semana.porGrupo[g]?.series ?? 0 }))
    .sort((a, b) => b.atual - a.atual);
  const maximo = Math.max(1, ...linhas.map((l) => l.atual), metrica === "series" ? SERIES_MAX_REF : 0);
  const fmt = (v) => (metrica === "series" ? `${v}` : formatarVolume(v));

  return (
    <section className="cartao p-4" aria-labelledby="titulo-volume">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id="titulo-volume" className="flex items-center gap-2 font-bold">
          <Layers className="size-4 text-brand-400" /> Volume semanal por grupo muscular
        </h3>
        <div className="flex gap-1.5">
          {METRICAS.map((m) => (
            <button key={m.id} onClick={() => setMetrica(m.id)} aria-pressed={metrica === m.id}
              className={`min-h-9 rounded-full border px-3.5 text-xs font-bold ${metrica === m.id ? "border-brand-500 bg-brand-500 text-ink-950" : "border-white/10 text-zinc-300"}`}>
              {m.nome}
            </button>
          ))}
        </div>
      </div>

      {/* Últimas 8 semanas, empilhado por grupo */}
      <div className="mt-4 h-56" role="img" aria-label={`Gráfico de ${metrica === "series" ? "séries" : "volume"} por grupo muscular nas últimas ${SEMANAS} semanas`}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={dados} margin={{ top: 4, right: 4, bottom: 0, left: -18 }}
            onClick={(e) => e?.activeTooltipIndex != null && setIndice(Number(e.activeTooltipIndex))}
          >
            <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
            <XAxis dataKey="rotulo" stroke="#7a859e" fontSize={11} tickLine={false} axisLine={false} />
            <YAxis stroke="#7a859e" fontSize={11} tickLine={false} axisLine={false} allowDecimals={false}
              tickFormatter={(v) => (metrica === "volume" && v >= 1000 ? `${Math.round(v / 1000)}t` : v)} />
            <Tooltip content={<Dica metrica={metrica} />} cursor={{ fill: "rgba(255,255,255,0.05)" }} />
            {grupos.map((g, i) => (
              <Bar key={g} dataKey={g} stackId="v" fill={corDoGrupo(g)} maxBarSize={30}
                radius={i === grupos.length - 1 ? [6, 6, 0, 0] : 0} animationDuration={600} />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
      <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-zinc-400">
        {grupos.map((g) => (
          <span key={g} className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm" style={{ background: corDoGrupo(g) }} />{nomeDoGrupo(g)}</span>
        ))}
      </p>

      {/* Detalhe da semana escolhida */}
      <div className="mt-5 border-t border-white/10 pt-4">
        <div className="flex items-center justify-between gap-2">
          <button onClick={() => setIndice((i) => Math.max(0, i - 1))} disabled={indice === 0} aria-label="Semana anterior"
            className="grid size-10 place-items-center rounded-xl bg-white/5 disabled:opacity-30"><ChevronLeft className="size-5" /></button>
          <p className="text-center text-sm">
            <span className="font-bold">{indice === SEMANAS - 1 ? "Esta semana" : `Semana de ${formatarData(semana.inicio)}`}</span>
            <span className="block text-xs text-zinc-500">
              {formatarData(semana.inicio)} a {formatarData(semana.fim)} · {fmt(semana.total[metrica])} {metrica === "series" ? "séries" : "no total"}
            </span>
          </p>
          <button onClick={() => setIndice((i) => Math.min(SEMANAS - 1, i + 1))} disabled={indice === SEMANAS - 1} aria-label="Próxima semana"
            className="grid size-10 place-items-center rounded-xl bg-white/5 disabled:opacity-30"><ChevronRight className="size-5" /></button>
        </div>

        <ul className="mt-4 space-y-3">
          {linhas.map(({ g, atual, antes, series }) => {
            const faixa = faixaSeries(series);
            const delta = antes == null ? null : atual - antes;
            return (
              <li key={g}>
                <div className="flex items-baseline justify-between gap-2 text-sm">
                  <span className="font-semibold">{nomeDoGrupo(g)}</span>
                  <span className="text-right">
                    <strong>{fmt(atual)}</strong>{metrica === "series" && <span className="text-zinc-500"> séries</span>}
                    {delta != null && delta !== 0 && (
                      <span className={`ml-2 text-xs ${delta > 0 ? "text-ok-400" : "text-zinc-500"}`}>
                        {delta > 0 ? "▲" : "▼"} {fmt(Math.abs(delta))}
                      </span>
                    )}
                  </span>
                </div>
                <div className="relative mt-1.5 h-2.5 overflow-hidden rounded-full bg-white/5">
                  {metrica === "series" && (
                    <span aria-hidden="true" className="absolute inset-y-0 bg-ok-500/10"
                      style={{ left: `${(SERIES_MIN_REF / maximo) * 100}%`, width: `${((SERIES_MAX_REF - SERIES_MIN_REF) / maximo) * 100}%` }} />
                  )}
                  <motion.span className="absolute inset-y-0 left-0 rounded-full" style={{ background: corDoGrupo(g) }}
                    initial={{ width: 0 }} animate={{ width: `${(atual / maximo) * 100}%` }} transition={{ type: "spring", stiffness: 80, damping: 18 }} />
                </div>
                {metrica === "series" && <p className={`mt-0.5 text-[11px] ${faixa.cor}`}>{faixa.rotulo}</p>}
              </li>
            );
          })}
        </ul>

        <p className="mt-4 text-xs leading-relaxed text-zinc-500">
          {metrica === "series"
            ? `A faixa verde clara marca ${SERIES_MIN_REF} a ${SERIES_MAX_REF} séries por grupo na semana, referência comum para ganho de massa muscular. É uma média: o ideal varia com seu nível e recuperação.`
            : "Volume = soma de carga × repetições de todas as séries. Exercícios só com peso corporal contam como zero aqui; use a visão por séries para eles."}{" "}
          Cardio não entra nesta conta. Toque numa barra do gráfico para ver aquela semana.
        </p>
      </div>
    </section>
  );
}