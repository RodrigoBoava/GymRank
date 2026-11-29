import { m as motion } from "framer-motion";
import { Cell, Pie, PieChart, ResponsiveContainer } from "recharts";
import { AlertTriangle } from "lucide-react";
import { formatarData } from "../../lib/datas.js";
import { AVISO_ESTIMATIVA, METODOS, classificarBF, composicao, faixasBF, fmt } from "../../lib/composicaoCorporal.js";


// Barra com as faixas de classificação e um marcador no BF% atual
function EscalaBF({ bf, sexo }) {
  const faixas = faixasBF(sexo);
  const max = sexo === "feminino" ? 45 : 40;
  const pos = Math.min(100, (bf / max) * 100);
  // Largura de cada faixa na barra (do início da faixa ao fim, limitado ao máximo da escala)
  const segmentos = faixas.map((f, i) => {
    const ini = i === 0 ? 0 : Math.min(max, faixas[i - 1].ate);
    return { ...f, largura: ((Math.min(max, f.ate) - ini) / max) * 100 };
  });
  return (
    <div className="mt-4">
      <div className="relative">
        <div className="flex h-2.5 overflow-hidden rounded-full">
          {segmentos.map((f) => <span key={f.nome} style={{ width: `${f.largura}%`, background: f.cor, opacity: 0.75 }} />)}
        </div>
        <motion.span
          initial={{ left: 0 }} animate={{ left: `${pos}%` }} transition={{ duration: 0.8, ease: "easeOut" }}
          className="absolute -top-1 size-4.5 -translate-x-1/2 rounded-full border-2 border-ink-950 bg-white shadow"
          aria-hidden="true"
        />
      </div>
      <div className="mt-1.5 flex justify-between text-[10px] text-zinc-500"><span>0%</span><span>{max}%+</span></div>
    </div>
  );
}

/**
 * Cartão completo de uma avaliação: BF%, peso, massa gorda, massa magra, classificação, método e data.
 * metodo: "navy" | "deurenberg" | "bio"
 */
export default function ResultadoComposicao({ gordura_pct, peso_kg, sexo, metodo, data, extra, children }) {
  const c = composicao(peso_kg, gordura_pct);
  const classe = classificarBF(gordura_pct, sexo);
  const info = METODOS[metodo];
  if (!c) return null;
  const pizza = [
    { nome: "Massa de gordura", valor: c.massa_gordura, cor: "#ff6a13" },
    { nome: "Massa magra", valor: c.massa_magra, cor: "#4aa3ff" },
  ];

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="rounded-2xl border border-white/10 bg-ink-900/60 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${metodo === "bio" ? "bg-ok-500/15 text-ok-400" : "bg-azul-500/15 text-azul-300"}`}>
          {metodo === "bio" ? "Medido · " : "Estimado · "}{info?.nome}
        </span>
        <span className="text-xs text-zinc-500">{formatarData(data)}</span>
      </div>

      <div className="mt-3 flex items-center gap-4">
        <div className="relative size-32 shrink-0">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={pizza} dataKey="valor" innerRadius="70%" outerRadius="100%" startAngle={90} endAngle={-270} stroke="none" isAnimationActive>
                {pizza.map((p) => <Cell key={p.nome} fill={p.cor} />)}
              </Pie>
            </PieChart>
          </ResponsiveContainer>
          <div className="absolute inset-0 grid place-items-center text-center">
            <div>
              <p className="font-display text-3xl font-extrabold leading-none">{fmt(c.gordura_pct)}%</p>
              <p className="text-[10px] uppercase tracking-wide text-zinc-400">gordura</p>
            </div>
          </div>
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs text-zinc-400">Classificação aproximada</p>
          <p className="font-display text-2xl font-extrabold leading-tight" style={{ color: classe?.cor }}>{classe?.nome}</p>
          <p className="mt-1 text-xs text-zinc-500">Faixas do American Council on Exercise ({sexo === "feminino" ? "mulheres" : "homens"})</p>
        </div>
      </div>

      <EscalaBF bf={c.gordura_pct} sexo={sexo} />

      <div className="mt-4 grid grid-cols-3 gap-2 text-center">
        {[
          ["Peso", c.peso, "bg-white/5", "text-white"],
          ["Gordura", c.massa_gordura, "bg-brand-500/10", "text-brand-400"],
          ["Magra", c.massa_magra, "bg-azul-500/10", "text-azul-300"],
        ].map(([rotulo, v, fundo, cor]) => (
          <div key={rotulo} className={`min-w-0 rounded-xl px-1.5 py-2.5 ${fundo}`}>
            <p className="truncate text-[11px] text-zinc-400">{rotulo}</p>
            <p className={`whitespace-nowrap font-display text-xl font-extrabold leading-tight ${cor}`}>{fmt(v, rotulo === "Peso" ? 2 : 1)}<span className="ml-0.5 text-[10px] font-normal text-zinc-500">kg</span></p>
          </div>
        ))}
      </div>
      {extra}

      <p className="mt-3 text-xs text-zinc-500">{info?.precisao}</p>
      <p className="mt-2 flex gap-2 rounded-lg border border-yellow-400/20 bg-yellow-400/5 p-2.5 text-xs text-zinc-300">
        <AlertTriangle className="size-4 shrink-0 text-yellow-400" /> {AVISO_ESTIMATIVA}
      </p>
      {children}
    </motion.div>
  );
}