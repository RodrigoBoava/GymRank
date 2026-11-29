import { useState } from "react";
import { Activity, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../Toast";
import { supabase } from "../../lib/supabase.js";
import { formatarData, hojeISO } from "../../lib/datas.js";
import { CAMPOS_BIO, resultadosDisponiveis, validarBio, fmt } from "../../lib/composicaoCorporal.js";
import CampoNumero from "./CampoNumero";
import ResultadoComposicao from "./ResultadoComposicao";

const texto = (v) => (v == null ? "" : String(v).replace(".", ","));

// Resultados digitados de balança/aparelho de bioimpedância. Ficam separados dos cálculos antropométricos.
export default function AbaBioimpedancia({ bios, base, onSalva, onApagada }) {
  const { user } = useAuth();
  const { avisar } = useToast();
  const [aberto, setAberto] = useState(bios.length === 0);
  const [data, setData] = useState(hojeISO());
  const [valores, setValores] = useState({});
  const [salvando, setSalvando] = useState(false);

  const recente = resultadosDisponiveis([], bios)[0];
  const ultimo = bios[bios.length - 1];

  function abrir(d) {
    const existente = bios.find((b) => b.data === d);
    setData(d);
    setValores(existente ? Object.fromEntries(CAMPOS_BIO.map((c) => [c.id, texto(existente[c.id])])) : {});
    setAberto(true);
  }

  async function salvar(e) {
    e.preventDefault();
    const { linha, erro } = validarBio(valores);
    if (erro) return avisar(erro, "erro");
    setSalvando(true);
    const completa = { user_id: user.id, data, ...Object.fromEntries(CAMPOS_BIO.map((c) => [c.id, linha[c.id] ?? null])) };
    const { data: s, error } = await supabase.from("bioimpedancias").upsert(completa, { onConflict: "user_id,data" }).select().single();
    setSalvando(false);
    if (error) return avisar("Não foi possível salvar a bioimpedância.", "erro");
    onSalva(s);
    setValores({});
    setAberto(false);
    avisar("Bioimpedância salva.");
  }

  async function apagar(b) {
    const { error } = await supabase.from("bioimpedancias").delete().eq("id", b.id);
    if (error) return avisar("Não foi possível apagar.", "erro");
    onApagada(b.id);
    avisar(`Bioimpedância de ${formatarData(b.data)} apagada.`);
  }

  return (
    <div className="space-y-4">
      <p className="flex gap-2 text-xs text-zinc-400">
        <Activity className="size-4 shrink-0 text-ok-400" />
        Digite os valores da sua balança ou do exame de bioimpedância. Eles ficam separados dos cálculos por fórmula, porque são medições de outro tipo.
      </p>

      {!aberto ? (
        <button onClick={() => abrir(hojeISO())} className="btn-primary w-full"><Plus className="size-5" /> Registrar bioimpedância</button>
      ) : (
        <form onSubmit={salvar} className="space-y-3 rounded-xl border border-white/10 p-3">
          <div className="flex items-center justify-between">
            <p className="text-sm font-bold">{bios.some((b) => b.data === data) ? "Editar resultado" : "Novo resultado"}</p>
            {bios.length > 0 && <button type="button" onClick={() => setAberto(false)} className="-my-2 inline-flex min-h-8 items-center rounded-lg px-2 text-xs font-semibold text-zinc-400 hover:bg-white/5 hover:text-white">Cancelar</button>}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="col-span-2 flex flex-col gap-1 text-xs font-medium text-zinc-400 sm:col-span-1">
              Data
              <input type="date" value={data} max={hojeISO()} onChange={(e) => e.target.value && abrir(e.target.value)}
                className="min-h-11 rounded-xl border border-white/10 bg-ink-900 px-3 text-base text-white outline-none focus:border-brand-500" />
            </label>
            {CAMPOS_BIO.map((c) => (
              <CampoNumero key={c.id} id={`bio-${c.id}`} rotulo={`${c.nome}${c.opcional ? " (opcional)" : ""}`} unidade={c.unidade === "nível" ? "" : c.unidade}
                valor={valores[c.id] ?? ""} onChange={(v) => setValores((x) => ({ ...x, [c.id]: v }))}
                placeholder={c.id === "peso_kg" && base.peso_kg ? texto(base.peso_kg) : ultimo?.[c.id] != null ? texto(ultimo[c.id]) : undefined} />
            ))}
          </div>
          <button type="submit" disabled={salvando} className="btn-primary w-full">
            {salvando && <Loader2 className="size-5 animate-spin" />} Salvar resultado
          </button>
          <p className="text-xs text-zinc-500">
            Para comparar bem, meça sempre nas mesmas condições: de manhã, em jejum, depois de ir ao banheiro e antes de treinar.
          </p>
        </form>
      )}

      {recente && (
        <ResultadoComposicao gordura_pct={recente.gordura_pct} peso_kg={recente.peso_kg} sexo={base.sexo} metodo="bio" data={recente.data}
          extra={(() => {
            const b = bios.find((x) => x.data === recente.data);
            const itens = [["Massa muscular", b?.massa_muscular_kg, "kg"], ["Água corporal", b?.agua_pct, "%"], ["Gordura visceral", b?.gordura_visceral, ""], ["Idade metabólica", b?.idade_metabolica, "anos"]].filter((x) => x[1] != null);
            return itens.length ? (
              <div className="mt-2 grid grid-cols-2 gap-2">
                {itens.map(([nome, v, u]) => (
                  <div key={nome} className="rounded-xl bg-ok-500/10 p-2.5">
                    <p className="text-[11px] text-zinc-400">{nome}</p>
                    <p className="font-display text-xl font-extrabold text-ok-400">{fmt(v)} <span className="text-xs font-normal text-zinc-500">{u}</span></p>
                  </div>
                ))}
              </div>
            ) : null;
          })()} />
      )}

      {bios.length > 0 && (
        <div>
          <p className="mb-2 text-xs font-semibold text-zinc-400">Resultados registrados ({bios.length})</p>
          <ul className="divide-y divide-white/5 rounded-xl bg-white/5">
            {[...bios].reverse().map((b) => (
              <li key={b.id} className="flex items-center gap-2 px-3 py-2.5 text-xs">
                <span className="w-12 shrink-0 font-bold text-zinc-200">{formatarData(b.data)}</span>
                <span className="min-w-0 flex-1 truncate text-zinc-400">
                  {CAMPOS_BIO.filter((c) => b[c.id] != null).map((c) => `${c.nome} ${texto(b[c.id])}${c.unidade === "%" ? "%" : c.unidade === "kg" ? " kg" : ""}`).join(" · ")}
                </span>
                <button onClick={() => abrir(b.data)} aria-label={`Editar bioimpedância de ${formatarData(b.data)}`} className="grid size-8 shrink-0 place-items-center rounded-lg text-zinc-400 hover:bg-white/10"><Pencil className="size-4" /></button>
                <button onClick={() => apagar(b)} aria-label={`Apagar bioimpedância de ${formatarData(b.data)}`} className="grid size-8 shrink-0 place-items-center rounded-lg text-zinc-500 hover:bg-red-500/10 hover:text-red-400"><Trash2 className="size-4" /></button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}