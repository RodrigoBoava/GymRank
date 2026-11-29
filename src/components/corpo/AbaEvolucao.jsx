import { useMemo, useState } from "react";
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ArrowDown, ArrowUp, Minus, Trash2 } from "lucide-react";
import { useToast } from "../Toast";
import { supabase } from "../../lib/supabase.js";
import { formatarData } from "../../lib/datas.js";
import { DADOS_AVALIACAO, MEDIDAS, evolucaoMedidas } from "../../lib/corpo.js";
import { METODOS, compararRegistros, fmt } from "../../lib/composicaoCorporal.js";

const TOOLTIP = { background: "#11151e", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 12, color: "#fff" };
const CORES = { navy: "#ff6a13", deurenberg: "#4aa3ff", bio: "#22c55e" };

function Grafico({ dados, linhas, unidade, altura = "h-48" }) {
  return (
    <div className={altura} role="img" aria-label={`Gráfico de ${linhas.map((l) => l.nome).join(", ")}`}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={dados} margin={{ top: 8, right: 12, bottom: 0, left: -12 }}>
          <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
          <XAxis dataKey="rotulo" stroke="#7a859e" fontSize={11} tickLine={false} />
          <YAxis stroke="#7a859e" fontSize={11} tickLine={false} axisLine={false} width={44}
            domain={[(min) => Math.floor(min - 1), (max) => Math.ceil(max + 1)]} allowDecimals={false} tickFormatter={(v) => fmt(v, 0)} />
          <Tooltip contentStyle={TOOLTIP} formatter={(v, nome) => [`${fmt(v)} ${unidade}`, nome]} />
          {linhas.length > 1 && <Legend wrapperStyle={{ fontSize: 11 }} />}
          {linhas.map((l) => (
            <Line key={l.chave} type="monotone" dataKey={l.chave} name={l.nome} stroke={l.cor} strokeWidth={3} dot={{ r: 4, fill: l.cor }} connectNulls />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

function Diferenca({ v, unidade }) {
  if (v == null) return null;
  const Icone = v > 0 ? ArrowUp : v < 0 ? ArrowDown : Minus;
  return (
    <span className={`inline-flex items-center gap-0.5 font-semibold ${v === 0 ? "text-zinc-400" : "text-azul-300"}`}>
      <Icone className="size-3" />{v > 0 ? "+" : ""}{fmt(v, 2)} {unidade}
    </span>
  );
}

export default function AbaEvolucao({ medidas, avaliacoes, bios, pesos, onAvaliacaoApagada }) {
  const { avisar } = useToast();
  const [medidaGrafico, setMedidaGrafico] = useState("cintura_cm");
  const datas = medidas.map((m) => m.data);
  const [antes, setAntes] = useState(datas[0] ?? "");
  const [depois, setDepois] = useState(datas.at(-1) ?? "");

  const evolucao = useMemo(() => evolucaoMedidas(medidas).filter((m) => m.atual != null), [medidas]);
  const escolhida = evolucao.find((m) => m.id === medidaGrafico) ?? evolucao[0];

  // BF% ao longo do tempo: uma linha por método (sem misturar)
  const serieBF = useMemo(() => {
    const mapa = new Map();
    const por = (d) => { if (!mapa.has(d)) mapa.set(d, { data: d, rotulo: formatarData(d) }); return mapa.get(d); };
    for (const a of avaliacoes) por(a.data)[a.metodo] = Number(a.gordura_pct);
    for (const b of bios) if (b.gordura_pct != null) por(b.data).bio = Number(b.gordura_pct);
    return [...mapa.values()].sort((a, b) => a.data.localeCompare(b.data));
  }, [avaliacoes, bios]);
  const linhasBF = ["navy", "deurenberg", "bio"].filter((k) => serieBF.some((p) => p[k] != null)).map((k) => ({ chave: k, nome: METODOS[k].nome, cor: CORES[k] }));

  const comparacao = useMemo(() => {
    const a = medidas.find((m) => m.data === antes);
    const b = medidas.find((m) => m.data === depois);
    return a && b && a !== b ? compararRegistros(a, b, [DADOS_AVALIACAO[0], ...MEDIDAS]) : null;
  }, [medidas, antes, depois]);

  async function apagarAvaliacao(a) {
    const { error } = await supabase.from("avaliacoes_bf").delete().eq("id", a.id);
    if (error) return avisar("Não foi possível apagar.", "erro");
    onAvaliacaoApagada(a.id);
    avisar("Resultado apagado do histórico.");
  }

  const vazio = !pesos?.length && !serieBF.length && !medidas.length;
  if (vazio) return <p className="py-6 text-center text-sm text-zinc-400">Registre medidas, peso ou bioimpedância para acompanhar sua evolução aqui.</p>;

  return (
    <div className="space-y-6">
      {pesos?.length >= 2 && (
        <section>
          <h3 className="mb-2 flex items-baseline justify-between text-sm font-bold">
            Peso corporal
            <span className="text-xs font-normal"><Diferenca v={Math.round((pesos.at(-1).peso_kg - pesos[0].peso_kg) * 10) / 10} unidade="kg" /> <span className="text-zinc-500">desde {formatarData(pesos[0].data)}</span></span>
          </h3>
          <Grafico dados={pesos.map((p) => ({ rotulo: formatarData(p.data), peso: p.peso_kg }))} linhas={[{ chave: "peso", nome: "Peso", cor: "#4aa3ff" }]} unidade="kg" />
        </section>
      )}

      {serieBF.length > 0 && (
        <section>
          <h3 className="mb-2 text-sm font-bold">Percentual de gordura (BF%)</h3>
          {serieBF.length >= 2
            ? <Grafico dados={serieBF} linhas={linhasBF} unidade="%" altura="h-56" />
            : <p className="text-xs text-zinc-400">Com dois resultados em datas diferentes, o gráfico aparece aqui.</p>}
          <p className="mt-1 text-[11px] text-zinc-500">Cada método tem sua própria linha. Compare a tendência dentro do mesmo método.</p>
        </section>
      )}

      {evolucao.length > 0 && (
        <section>
          <h3 className="mb-2 text-sm font-bold">Medidas</h3>
          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {evolucao.map((m) => (
              <li key={m.id}>
                <button onClick={() => setMedidaGrafico(m.id)} aria-pressed={escolhida?.id === m.id}
                  className={`w-full rounded-xl border p-2.5 text-left transition ${escolhida?.id === m.id ? "border-brand-500/60 bg-brand-500/10" : "border-white/5 bg-white/5"}`}>
                  <p className="text-[11px] text-zinc-400">{m.nome}</p>
                  <p className="font-display text-xl font-extrabold leading-tight">{fmt(m.atual)} cm</p>
                  <p className="text-[11px]">{m.diferenca != null ? <Diferenca v={m.diferenca} unidade="cm" /> : <span className="text-zinc-500">1 registro</span>}</p>
                </button>
              </li>
            ))}
          </ul>
          {escolhida?.pontos?.length >= 2 && (
            <div className="mt-3">
              <Grafico dados={escolhida.pontos.map((p) => ({ rotulo: formatarData(p.data), valor: p.valor }))} linhas={[{ chave: "valor", nome: escolhida.nome, cor: "#ff6a13" }]} unidade="cm" altura="h-44" />
            </div>
          )}
        </section>
      )}

      {datas.length >= 2 && (
        <section>
          <h3 className="mb-2 text-sm font-bold">Comparar duas avaliações</h3>
          <div className="grid grid-cols-2 gap-2">
            {[["Antes", antes, setAntes], ["Depois", depois, setDepois]].map(([rotulo, v, set]) => (
              <label key={rotulo} className="flex flex-col gap-1 text-xs font-medium text-zinc-400">
                {rotulo}
                <select value={v} onChange={(e) => set(e.target.value)} className="min-h-11 rounded-xl border border-white/10 bg-ink-900 px-2 text-base text-white">
                  {datas.map((d) => <option key={d} value={d}>{formatarData(d)}</option>)}
                </select>
              </label>
            ))}
          </div>
          {comparacao === null ? (
            <p className="mt-2 text-xs text-zinc-400">Escolha duas datas diferentes.</p>
          ) : comparacao.length === 0 ? (
            <p className="mt-2 text-xs text-zinc-400">Essas avaliações não têm medidas em comum.</p>
          ) : (
            <table className="mt-3 w-full text-sm">
              <thead><tr className="text-left text-[11px] text-zinc-500"><th className="font-medium">Medida</th><th className="text-right font-medium">Antes</th><th className="text-right font-medium">Depois</th><th className="text-right font-medium">Diferença</th></tr></thead>
              <tbody className="divide-y divide-white/5">
                {comparacao.map((c) => (
                  <tr key={c.id}>
                    <td className="py-1.5 text-zinc-300">{c.nome}</td>
                    <td className="py-1.5 text-right text-zinc-400">{fmt(c.antes, c.id === "peso_kg" ? 2 : 1)}</td>
                    <td className="py-1.5 text-right font-semibold">{fmt(c.depois, c.id === "peso_kg" ? 2 : 1)}</td>
                    <td className="py-1.5 text-right text-xs"><Diferenca v={c.id === "peso_kg" ? Math.round((c.depois - c.antes) * 100) / 100 : c.diferenca} unidade={c.unidade} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      )}

      {avaliacoes.length > 0 && (
        <section>
          <h3 className="mb-2 text-sm font-bold">Cálculos de BF% salvos</h3>
          <ul className="divide-y divide-white/5 rounded-xl bg-white/5">
            {[...avaliacoes].reverse().map((a) => (
              <li key={a.id} className="flex items-center gap-2 px-3 py-2.5 text-xs">
                <span className="w-12 shrink-0 font-bold text-zinc-200">{formatarData(a.data)}</span>
                <span className="min-w-0 flex-1 truncate text-zinc-400">{METODOS[a.metodo].nome}</span>
                <span className="shrink-0 font-bold" style={{ color: CORES[a.metodo] }}>{fmt(a.gordura_pct)}%</span>
                <span className="w-14 shrink-0 text-right text-zinc-500">{fmt(a.peso_kg, 2)} kg</span>
                <button onClick={() => apagarAvaliacao(a)} aria-label={`Apagar cálculo de ${formatarData(a.data)}`} className="grid size-8 shrink-0 place-items-center rounded-lg text-zinc-500 hover:bg-red-500/10 hover:text-red-400"><Trash2 className="size-4" /></button>
              </li>
            ))}
          </ul>
          <p className="mt-1 text-[11px] text-zinc-500">Para editar um cálculo, ajuste as medidas daquela data e calcule de novo.</p>
        </section>
      )}
    </div>
  );
}