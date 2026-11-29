import { useEffect, useMemo, useState } from "react";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ChevronDown, Loader2, Ruler, Trash2 } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../Toast";
import { supabase } from "../../lib/supabase.js";
import { formatarData, hojeISO } from "../../lib/datas.js";
import { MEDIDAS, evolucaoMedidas, formatarMedida, validarMedidas } from "../../lib/corpo.js";

const vazio = () => Object.fromEntries(MEDIDAS.map((m) => [m.id, ""]));

export default function MedidasCorporais() {
  const { user } = useAuth();
  const { avisar } = useToast();
  const [registros, setRegistros] = useState(null);
  const [valores, setValores] = useState(vazio);
  const [data, setData] = useState(hojeISO());
  const [salvando, setSalvando] = useState(false);
  const [formAberto, setFormAberto] = useState(false);
  const [grafico, setGrafico] = useState("cintura_cm");

  useEffect(() => {
    supabase.from("medidas_corporais").select("*").order("data").then(({ data: linhas, error }) => {
      if (error) avisar("Não foi possível carregar suas medidas.", "erro");
      setRegistros(error ? [] : linhas ?? []);
    });
  }, [avisar]);

  const evolucao = useMemo(() => evolucaoMedidas(registros), [registros]);
  const comDados = evolucao.filter((m) => m.atual != null);
  const escolhida = evolucao.find((m) => m.id === grafico && m.atual != null) ?? comDados[0];

  // Ao escolher uma data já registrada, carrega os valores dela para editar
  function mudarData(d) {
    setData(d);
    const r = registros?.find((x) => x.data === d);
    setValores(r ? Object.fromEntries(MEDIDAS.map((m) => [m.id, r[m.id] == null ? "" : String(r[m.id]).replace(".", ",")])) : vazio());
  }

  async function salvar(e) {
    e.preventDefault();
    const { linha, erro } = validarMedidas(valores);
    if (erro) return avisar(erro, "erro");
    setSalvando(true);
    // Campos vazios ficam nulos: editar uma data substitui as medidas daquele dia
    const completa = { user_id: user.id, data, ...Object.fromEntries(MEDIDAS.map((m) => [m.id, linha[m.id] ?? null])) };
    const { data: salva, error } = await supabase.from("medidas_corporais").upsert(completa, { onConflict: "user_id,data" }).select().single();
    setSalvando(false);
    if (error) return avisar("Não foi possível salvar as medidas.", "erro");
    setRegistros((a) => [...(a ?? []).filter((r) => r.data !== data), salva].sort((x, y) => x.data.localeCompare(y.data)));
    setValores(vazio());
    setFormAberto(false);
    avisar("Medidas salvas.");
  }

  async function apagar(r) {
    const { error } = await supabase.from("medidas_corporais").delete().eq("id", r.id);
    if (error) return avisar("Não foi possível apagar.", "erro");
    setRegistros((a) => a.filter((x) => x.id !== r.id));
    avisar(`Medidas de ${formatarData(r.data)} apagadas.`);
  }

  const ultimo = registros?.[registros.length - 1];

  return (
    <section className="cartao mt-5 p-4" aria-label="Medidas corporais">
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-sm font-bold"><Ruler className="size-4 text-brand-400" /> Medidas corporais</p>
        <button onClick={() => (formAberto ? setFormAberto(false) : (mudarData(hojeISO()), setFormAberto(true)))} className="btn-ghost btn-sm">
          {formAberto ? "Fechar" : "Registrar medidas"}
        </button>
      </div>

      {formAberto && (
        <form onSubmit={salvar} className="mt-4 space-y-3">
          <label className="flex flex-col gap-1 text-xs font-medium text-zinc-400">
            Data
            <input type="date" value={data} max={hojeISO()} onChange={(e) => e.target.value && mudarData(e.target.value)}
              className="min-h-11 rounded-xl border border-white/10 bg-ink-900 px-3 text-base text-white outline-none focus:border-brand-500" />
          </label>
          <div className="grid grid-cols-2 gap-3">
            {MEDIDAS.map((m) => (
              <label key={m.id} className="flex flex-col gap-1 text-xs font-medium text-zinc-400" title={m.dica}>
                {m.nome} ({m.unidade})
                <input
                  inputMode="decimal" value={valores[m.id]} onChange={(e) => setValores((v) => ({ ...v, [m.id]: e.target.value }))}
                  placeholder={ultimo?.[m.id] != null ? String(ultimo[m.id]).replace(".", ",") : "–"}
                  className="min-h-11 rounded-xl border border-white/10 bg-ink-900 px-3 text-base text-white outline-none placeholder:text-zinc-600 focus:border-brand-500"
                />
              </label>
            ))}
          </div>
          <details className="text-xs text-zinc-400">
            <summary className="flex cursor-pointer list-none items-center gap-1 font-semibold text-zinc-300"><ChevronDown className="size-4" /> Como medir</summary>
            <ul className="mt-2 space-y-1">
              {MEDIDAS.map((m) => <li key={m.id}><strong className="text-zinc-300">{m.nome}:</strong> {m.dica}.</li>)}
              <li>Meça de manhã, em jejum, sempre do mesmo lado do corpo e com a fita reta, sem apertar.</li>
            </ul>
          </details>
          <button type="submit" disabled={salvando} className="btn-primary w-full">
            {salvando && <Loader2 className="size-5 animate-spin" />} Salvar medidas
          </button>
          <p className="text-xs text-zinc-500">Preencha só o que quiser. Medir a cada 2 a 4 semanas já mostra a tendência.</p>
        </form>
      )}

      {registros === null ? (
        <p className="py-6 text-center text-sm text-zinc-400">Carregando…</p>
      ) : comDados.length === 0 ? (
        !formAberto && <p className="mt-3 text-sm text-zinc-400">A balança não conta tudo: ao ganhar músculo e perder gordura, as medidas mostram a mudança que o peso esconde.</p>
      ) : (
        <>
          <ul className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {comDados.map((m) => (
              <li key={m.id}>
                <button onClick={() => setGrafico(m.id)} aria-pressed={escolhida?.id === m.id}
                  className={`w-full rounded-xl border p-3 text-left transition ${escolhida?.id === m.id ? "border-brand-500/60 bg-brand-500/10" : "border-white/5 bg-white/5"}`}>
                  <p className="text-xs text-zinc-400">{m.nome}</p>
                  <p className="font-display text-2xl font-extrabold leading-tight">{formatarMedida(m.atual, m.unidade)}</p>
                  {m.diferenca != null && (
                    <p className={`text-[11px] font-semibold ${m.diferenca === 0 ? "text-zinc-400" : "text-azul-300"}`}>
                      {m.diferenca > 0 ? "+" : ""}{String(m.diferenca).replace(".", ",")} desde {formatarData(m.desde)}
                    </p>
                  )}
                </button>
              </li>
            ))}
          </ul>

          {escolhida && escolhida.pontos.length >= 2 && (
            <div className="mt-4 h-44" role="img" aria-label={`Gráfico de ${escolhida.nome}`}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={escolhida.pontos.map((p) => ({ data: formatarData(p.data), valor: p.valor }))} margin={{ top: 8, right: 12, bottom: 0, left: -12 }}>
                  <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
                  <XAxis dataKey="data" stroke="#7a859e" fontSize={11} tickLine={false} />
                  <YAxis stroke="#7a859e" fontSize={11} tickLine={false} axisLine={false} domain={["dataMin - 1", "dataMax + 1"]} />
                  <Tooltip contentStyle={{ background: "#11151e", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 12, color: "#fff" }}
                    formatter={(v) => [formatarMedida(v, escolhida.unidade), escolhida.nome]} />
                  <Line type="monotone" dataKey="valor" stroke="#ff6a13" strokeWidth={3} dot={{ r: 4, fill: "#ff6a13" }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}

          <details className="mt-3">
            <summary className="cursor-pointer text-xs font-semibold text-zinc-400">Histórico ({registros.length})</summary>
            <ul className="mt-2 divide-y divide-white/5">
              {[...registros].reverse().map((r) => (
                <li key={r.id} className="flex items-center gap-2 py-2 text-xs">
                  <span className="w-12 shrink-0 font-bold text-zinc-300">{formatarData(r.data)}</span>
                  <span className="min-w-0 flex-1 text-zinc-400">
                    {MEDIDAS.filter((m) => r[m.id] != null).map((m) => `${m.nome} ${formatarMedida(r[m.id], m.unidade)}`).join(" · ")}
                  </span>
                  <button onClick={() => apagar(r)} aria-label={`Apagar medidas de ${formatarData(r.data)}`}
                    className="grid size-8 shrink-0 place-items-center rounded-lg text-zinc-500 hover:bg-red-500/10 hover:text-red-400">
                    <Trash2 className="size-4" />
                  </button>
                </li>
              ))}
            </ul>
          </details>
        </>
      )}
    </section>
  );
}