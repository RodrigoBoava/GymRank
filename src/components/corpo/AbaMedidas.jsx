import { useMemo, useState } from "react";
import { Calculator, ChevronDown, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../Toast";
import { supabase } from "../../lib/supabase.js";
import { formatarData, hojeISO } from "../../lib/datas.js";
import { DADOS_AVALIACAO, MEDIDAS, evolucaoMedidas, formatarMedida, validarMedidas } from "../../lib/corpo.js";
import CampoNumero from "./CampoNumero";

const CAMPOS = [...DADOS_AVALIACAO, ...MEDIDAS];
const texto = (v) => (v == null ? "" : String(v).replace(".", ","));
const TRONCO = MEDIDAS.filter((m) => m.grupo === "tronco");
const PARES = [["braco_cm", "braco_esq_cm"], ["coxa_cm", "coxa_esq_cm"], ["panturrilha_cm", "panturrilha_esq_cm"]];
const medida = (id) => MEDIDAS.find((m) => m.id === id);
const doPerfil = (base) => ({ peso_kg: texto(base.peso_kg), altura_cm: texto(base.altura_cm), idade: texto(base.idade) });
const origemPerfil = (base) => ({ peso_kg: base.peso_kg && "do perfil", altura_cm: base.altura_cm && "do perfil", idade: base.idade && "do perfil" });

export default function AbaMedidas({ medidas, base, onSalva, onApagada, onCalcular }) {
  const { user } = useAuth();
  const { avisar } = useToast();
  const [aberto, setAberto] = useState(medidas.length === 0);
  const [data, setData] = useState(hojeISO());
  const [valores, setValores] = useState(() => (medidas.length === 0 ? doPerfil(base) : {}));
  const [origem, setOrigem] = useState(() => (medidas.length === 0 ? origemPerfil(base) : {}));
  const [salvando, setSalvando] = useState(false);
  const [salvaAgora, setSalvaAgora] = useState(null);

  const ultimo = medidas[medidas.length - 1];
  const evolucao = useMemo(() => evolucaoMedidas(medidas).filter((m) => m.atual != null), [medidas]);

  // Preenche o formulário: registro existente da data (edição) ou dados do perfil (nova avaliação)
  function abrir(d) {
    const existente = medidas.find((m) => m.data === d);
    setData(d);
    setSalvaAgora(null);
    if (existente) {
      setValores(Object.fromEntries(CAMPOS.map((c) => [c.id, texto(existente[c.id])])));
      setOrigem({});
    } else {
      setValores(doPerfil(base));
      setOrigem(origemPerfil(base));
    }
    setAberto(true);
  }

  const mudar = (id) => (v) => { setValores((x) => ({ ...x, [id]: v })); setOrigem((o) => ({ ...o, [id]: null })); };

  async function salvar(e) {
    e.preventDefault();
    const { linha, erro } = validarMedidas(valores);
    if (erro) return avisar(erro, "erro");
    setSalvando(true);
    const completa = { user_id: user.id, data, ...Object.fromEntries(CAMPOS.map((c) => [c.id, linha[c.id] ?? null])) };
    const { data: salva, error } = await supabase.from("medidas_corporais").upsert(completa, { onConflict: "user_id,data" }).select().single();
    if (error) { setSalvando(false); return avisar("Não foi possível salvar as medidas.", "erro"); }
    await onSalva(salva);
    setSalvando(false);
    setValores({});
    setAberto(false);
    setSalvaAgora(salva.data);
    avisar("Avaliação salva.");
  }

  async function apagar(r) {
    const { error } = await supabase.from("medidas_corporais").delete().eq("id", r.id);
    if (error) return avisar("Não foi possível apagar.", "erro");
    onApagada(r.id);
    avisar(`Medidas de ${formatarData(r.data)} apagadas.`);
  }

  return (
    <div className="space-y-4">
      {salvaAgora && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-ok-500/30 bg-ok-500/10 p-3 text-sm">
          <span>Medidas de {formatarData(salvaAgora)} salvas.</span>
          <button onClick={() => onCalcular(salvaAgora)} className="btn-primary btn-sm"><Calculator className="size-4" /> Calcular BF%</button>
        </div>
      )}

      {!aberto ? (
        <button onClick={() => abrir(hojeISO())} className="btn-primary w-full"><Plus className="size-5" /> Registrar medidas</button>
      ) : (
        <form onSubmit={salvar} className="space-y-4 rounded-xl border border-white/10 p-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-bold">{medidas.some((m) => m.data === data) ? "Editar avaliação" : "Nova avaliação"}</p>
            <button type="button" onClick={() => setAberto(false)} className="-my-2 inline-flex min-h-8 items-center rounded-lg px-2 text-xs font-semibold text-zinc-400 hover:bg-white/5 hover:text-white">Cancelar</button>
          </div>

          <fieldset className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <legend className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-500">Dados da avaliação</legend>
            <label className="col-span-2 flex flex-col gap-1 text-xs font-medium text-zinc-400 min-[360px]:col-span-1">
              Data
              <input type="date" value={data} max={hojeISO()} onChange={(e) => e.target.value && abrir(e.target.value)}
                className="min-h-11 rounded-xl border border-white/10 bg-ink-900 px-3 text-base text-white outline-none focus:border-brand-500" />
            </label>
            {DADOS_AVALIACAO.map((c) => (
              <CampoNumero key={c.id} id={`av-${c.id}`} rotulo={c.nome} unidade={c.unidade} valor={valores[c.id] ?? ""} onChange={mudar(c.id)} origem={origem[c.id]} />
            ))}
          </fieldset>

          <fieldset className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <legend className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-500">Tronco</legend>
            {TRONCO.map((m) => (
              <CampoNumero key={m.id} id={`av-${m.id}`} rotulo={m.nome} unidade="cm" dica={m.dica} valor={valores[m.id] ?? ""} onChange={mudar(m.id)}
                placeholder={ultimo?.[m.id] != null ? texto(ultimo[m.id]) : undefined} />
            ))}
          </fieldset>

          <fieldset className="space-y-3">
            <legend className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-500">Braços e pernas</legend>
            {PARES.map((par) => (
              <div key={par[0]} className="grid grid-cols-2 gap-3">
                {par.map((id) => (
                  <CampoNumero key={id} id={`av-${id}`} rotulo={medida(id).nome} unidade="cm" dica={medida(id).dica} valor={valores[id] ?? ""} onChange={mudar(id)}
                    placeholder={ultimo?.[id] != null ? texto(ultimo[id]) : undefined} />
                ))}
              </div>
            ))}
          </fieldset>

          <details className="text-xs text-zinc-400">
            <summary className="flex cursor-pointer list-none items-center gap-1 font-semibold text-zinc-300"><ChevronDown className="size-4" /> Como medir</summary>
            <ul className="mt-2 space-y-1">
              {MEDIDAS.filter((m) => !m.id.endsWith("_esq_cm")).map((m) => <li key={m.id}><strong className="text-zinc-300">{m.nome.replace(" direito", "").replace(" direita", "")}:</strong> {m.dica}.</li>)}
              <li>Meça de manhã, em jejum, com a fita reta e firme, sem apertar a pele. Repita cada medida 2 vezes e use a média.</li>
            </ul>
          </details>

          <button type="submit" disabled={salvando} className="btn-primary w-full">
            {salvando && <Loader2 className="size-5 animate-spin" />} Salvar avaliação
          </button>
          <p className="text-xs text-zinc-500">
            Preencha só o que quiser. Para o US Navy, homens precisam de pescoço e abdômen; mulheres, de pescoço, cintura e quadril. O peso informado entra no seu histórico de peso.
          </p>
        </form>
      )}

      {evolucao.length > 0 && (
        <div>
          <p className="mb-2 text-xs font-semibold text-zinc-400">Últimas medidas</p>
          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {evolucao.map((m) => (
              <li key={m.id} className="rounded-xl bg-white/5 p-3">
                <p className="text-xs text-zinc-400">{m.nome}</p>
                <p className="font-display text-2xl font-extrabold leading-tight">{formatarMedida(m.atual, m.unidade)}</p>
                {m.diferenca != null && (
                  <p className={`text-[11px] font-semibold ${m.diferenca === 0 ? "text-zinc-400" : "text-azul-300"}`}>
                    {m.diferenca > 0 ? "+" : ""}{texto(m.diferenca)} cm desde {formatarData(m.desde)}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {medidas.length > 0 && (
        <div>
          <p className="mb-2 text-xs font-semibold text-zinc-400">Avaliações registradas ({medidas.length})</p>
          <ul className="divide-y divide-white/5 rounded-xl bg-white/5">
            {[...medidas].reverse().map((r) => (
              <li key={r.id} className="flex items-center gap-2 px-3 py-2.5 text-xs">
                <span className="w-12 shrink-0 font-bold text-zinc-200">{formatarData(r.data)}</span>
                <span className="min-w-0 flex-1 truncate text-zinc-400">
                  {[r.peso_kg && `${texto(r.peso_kg)} kg`, ...MEDIDAS.filter((m) => r[m.id] != null).map((m) => `${m.curto ?? m.nome} ${texto(r[m.id])}`)].filter(Boolean).join(" · ")}
                </span>
                <button onClick={() => abrir(r.data)} aria-label={`Editar avaliação de ${formatarData(r.data)}`} className="grid size-8 shrink-0 place-items-center rounded-lg text-zinc-400 hover:bg-white/10"><Pencil className="size-4" /></button>
                <button onClick={() => apagar(r)} aria-label={`Apagar avaliação de ${formatarData(r.data)}`} className="grid size-8 shrink-0 place-items-center rounded-lg text-zinc-500 hover:bg-red-500/10 hover:text-red-400"><Trash2 className="size-4" /></button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}