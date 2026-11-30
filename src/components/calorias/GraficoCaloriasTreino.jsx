import { Bar, CartesianGrid, Cell, ComposedChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatarData } from "../../lib/datas.js";

function Dica({ active, payload }) {
  if (!active || !payload?.length) return null;
  const s = payload[0].payload;
  return (
    <div className="rounded-xl border border-white/10 bg-ink-850 px-3 py-2 text-xs shadow-xl">
      <p className="font-semibold text-white">{formatarData(s.inicio)} a {formatarData(s.fim)}</p>
      <p className="mt-1 text-brand-400">~{s.kcal} kcal ativas</p>
      <p className="text-zinc-400">{s.treinos} {s.treinos === 1 ? "treino" : "treinos"} · ~{s.minutos} min</p>
    </div>
  );
}

// Barras = calorias ativas gastas nos treinos de cada semana (a atual em destaque)
export default function GraficoCaloriasTreino({ semanas }) {
  return (
    <div className="h-52 w-full" role="img" aria-label="Gráfico das calorias gastas nos treinos por semana, nas últimas 8 semanas">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={semanas} margin={{ top: 8, right: 8, bottom: 0, left: -14 }}>
          <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
          <XAxis dataKey="rotulo" stroke="#7a859e" fontSize={11} tickLine={false} axisLine={false} interval={0} />
          <YAxis stroke="#7a859e" fontSize={11} tickLine={false} axisLine={false} allowDecimals={false} />
          <Tooltip content={<Dica />} cursor={{ fill: "rgba(255,255,255,0.04)" }} />
          <Bar dataKey="kcal" radius={[8, 8, 3, 3]} maxBarSize={34} isAnimationActive={false}>
            {semanas.map((s, i) => (
              <Cell key={s.inicio} fill="#ff6a13" fillOpacity={i === semanas.length - 1 ? 1 : 0.55} />
            ))}
          </Bar>
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
