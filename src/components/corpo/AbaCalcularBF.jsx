import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { AlertCircle, Check, Info, Loader2, Ruler, Save } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../Toast";
import { supabase } from "../../lib/supabase.js";
import { formatarData, hojeISO } from "../../lib/datas.js";
import { METODOS, bfDeurenberg, bfNavy, resultadosDisponiveis, fmt } from "../../lib/composicaoCorporal.js";
import ResultadoComposicao from "./ResultadoComposicao";

const HOJE_PERFIL = "perfil";

export default function AbaCalcularBF({ medidas, avaliacoes, bios, base, dataInicial, onSalva, irPara }) {
  const { user } = useAuth();
  const { avisar } = useToast();
  const datas = [...medidas].map((m) => m.data).reverse();
  const [escolha, setEscolha] = useState(dataInicial && datas.includes(dataInicial) ? dataInicial : datas[0] ?? HOJE_PERFIL);
  const [aberto, setAberto] = useState(null);
  const [salvando, setSalvando] = useState(null);

  // Medidas da data escolhida; peso, altura e idade vêm do registro ou, se faltarem, do perfil
  const entrada = useMemo(() => {
    const r = escolha === HOJE_PERFIL ? {} : medidas.find((m) => m.data === escolha) ?? {};
    const de = (campo) => (r[campo] != null ? { v: Number(r[campo]), perfil: false } : { v: base[campo], perfil: base[campo] != null });
    const peso = de("peso_kg"), altura = de("altura_cm"), idade = de("idade");
    return {
      data: escolha === HOJE_PERFIL ? hojeISO() : escolha,
      sexo: base.sexo,
      peso_kg: peso.v, altura_cm: altura.v, idade: idade.v,
      doPerfil: [peso.perfil && "peso", altura.perfil && "altura", idade.perfil && "idade"].filter(Boolean),
      pescoco_cm: r.pescoco_cm, abdomen_cm: r.abdomen_cm, cintura_cm: r.cintura_cm, quadril_cm: r.quadril_cm,
    };
  }, [escolha, medidas, base]);

  const resultados = {
    navy: bfNavy(entrada),
    deurenberg: bfDeurenberg(entrada),
  };
  const bioRecente = resultadosDisponiveis([], bios)[0];

  const salvo = (metodo) => avaliacoes.find((a) => a.data === entrada.data && a.metodo === metodo);

  async function salvar(metodo) {
    const r = resultados[metodo];
    if (!r.valor) return;
    if (!(entrada.peso_kg > 0)) return avisar("Informe o peso para salvar a avaliação.", "erro");
    setSalvando(metodo);
    const linha = {
      user_id: user.id, data: entrada.data, metodo, gordura_pct: r.valor, peso_kg: entrada.peso_kg,
      altura_cm: entrada.altura_cm, idade: entrada.idade, sexo: entrada.sexo, entradas: r.entradas,
    };
    const { data: s, error } = await supabase.from("avaliacoes_bf").upsert(linha, { onConflict: "user_id,data,metodo" }).select().single();
    setSalvando(null);
    if (error) return avisar("Não foi possível salvar o resultado.", "erro");
    onSalva(s);
    avisar(`Resultado (${METODOS[metodo].nome}) salvo no histórico.`);
  }

  if (!base.sexo) {
    return (
      <p className="flex gap-2 rounded-xl border border-white/10 p-4 text-sm text-zinc-300">
        <AlertCircle className="size-5 shrink-0 text-brand-400" />
        <span>As fórmulas são diferentes para homens e mulheres. Informe seu sexo biológico no <Link to="/perfil" className="font-semibold text-brand-400 underline">perfil</Link> para calcular.</span>
      </p>
    );
  }

  return (
    <div className="space-y-4">
      <label className="flex flex-col gap-1 text-xs font-medium text-zinc-400">
        Medidas usadas no cálculo
        <select value={escolha} onChange={(e) => { setEscolha(e.target.value); setAberto(null); }}
          className="min-h-11 rounded-xl border border-white/10 bg-ink-900 px-3 text-base text-white outline-none focus:border-brand-500">
          {datas.map((d) => <option key={d} value={d}>Avaliação de {formatarData(d)}</option>)}
          <option value={HOJE_PERFIL}>Só dados do perfil (hoje)</option>
        </select>
      </label>
      {entrada.doPerfil.length > 0 && (
        <p className="text-xs text-zinc-500">Usando {entrada.doPerfil.join(", ")} do perfil: {fmt(entrada.peso_kg, 2)} kg · {fmt(entrada.altura_cm, 0)} cm · {entrada.idade ?? "–"} anos.</p>
      )}

      {["navy", "deurenberg"].map((metodo) => {
        const r = resultados[metodo];
        const jaSalvo = salvo(metodo);
        const igual = jaSalvo && Number(jaSalvo.gordura_pct) === r.valor;
        return (
          <article key={metodo} className="rounded-xl border border-white/10 p-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-bold">{METODOS[metodo].nome}</p>
                <p className="text-xs text-zinc-500">{METODOS[metodo].descricao}</p>
              </div>
              {r.valor != null && <p className="shrink-0 font-display text-4xl font-extrabold text-brand-400">{fmt(r.valor)}%</p>}
            </div>

            {r.faltam && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white/5 p-2.5 text-sm">
                <span className="text-zinc-300">Faltam: <strong className="text-white">{r.faltam.join(", ")}</strong></span>
                <button onClick={() => irPara("medidas")} className="btn-ghost btn-sm"><Ruler className="size-4" /> Registrar</button>
              </div>
            )}
            {r.erro && <p role="alert" className="mt-3 rounded-lg border border-red-500/30 bg-red-500/10 p-2.5 text-sm text-red-300">{r.erro}</p>}
            {metodo === "deurenberg" && r.valor != null && (
              <p className="mt-2 flex gap-1.5 text-xs text-zinc-400"><Info className="size-3.5 shrink-0 translate-y-0.5" /> IMC {fmt(r.imc)}. Método indireto: pode errar bastante em quem tem muita massa muscular.</p>
            )}

            {r.valor != null && (
              <div className="mt-3 flex flex-wrap gap-2">
                <button onClick={() => setAberto(aberto === metodo ? null : metodo)} className="btn-ghost btn-sm">
                  {aberto === metodo ? "Ocultar resultado" : "Ver resultado completo"}
                </button>
                <button onClick={() => salvar(metodo)} disabled={salvando === metodo || igual} className="btn-primary btn-sm">
                  {salvando === metodo ? <Loader2 className="size-4 animate-spin" /> : igual ? <Check className="size-4" /> : <Save className="size-4" />}
                  {igual ? "Salvo no histórico" : jaSalvo ? "Atualizar no histórico" : "Salvar no histórico"}
                </button>
              </div>
            )}
            {aberto === metodo && r.valor != null && entrada.peso_kg > 0 && (
              <div className="mt-3">
                <ResultadoComposicao gordura_pct={r.valor} peso_kg={entrada.peso_kg} sexo={entrada.sexo} metodo={metodo} data={entrada.data} />
              </div>
            )}
          </article>
        );
      })}

      {/* Bioimpedância fica separada: é medida por aparelho, não um cálculo com as mesmas entradas */}
      <article className="rounded-xl border border-ok-500/25 bg-ok-500/5 p-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="font-bold">Bioimpedância <span className="text-xs font-normal text-zinc-500">(medida por aparelho)</span></p>
            <p className="text-xs text-zinc-500">{bioRecente ? `Último registro: ${formatarData(bioRecente.data)}` : "Nenhum resultado registrado."}</p>
          </div>
          {bioRecente && <p className="shrink-0 font-display text-4xl font-extrabold text-ok-400">{fmt(bioRecente.gordura_pct)}%</p>}
        </div>
        {!bioRecente && <button onClick={() => irPara("bio")} className="btn-ghost btn-sm mt-3">Registrar bioimpedância</button>}
      </article>

      <p className="flex gap-2 text-xs text-zinc-500">
        <Info className="size-4 shrink-0" />
        Os métodos usam informações diferentes e podem dar resultados bem diferentes, por isso não fazemos média entre eles. Compare sempre o mesmo método ao longo do tempo.
      </p>
    </div>
  );
}