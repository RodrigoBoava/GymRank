import { useCallback, useEffect, useState } from "react";
import { ChevronDown, Crown, Flag, Loader2, Plus, Swords, Trash2 } from "lucide-react";
import Folha from "../Folha";
import { supabase } from "../../lib/supabase.js";
import { useToast } from "../Toast";
import { METRICAS, metricaDe, organizarDesafios, periodoTexto, periodosProntos, validarDesafio } from "../../lib/desafios.js";

const MEDALHAS = ["#f5c542", "#c0c7d4", "#d98a4b"];

function Placar({ desafio, hoje }) {
  const [estado, setEstado] = useState({ para: null, linhas: null, erro: false });
  const para = `${desafio.id}|${hoje}`;

  useEffect(() => {
    let ativo = true;
    supabase.rpc("desafio_placar", { p_desafio: desafio.id, p_hoje: hoje }).then(({ data, error }) => {
      if (ativo) setEstado({ para, linhas: data ?? [], erro: Boolean(error) });
    });
    return () => { ativo = false; };
  }, [para, desafio.id, hoje]);

  if (estado.para !== para) {
    return <div className="mt-3 space-y-1.5" aria-busy="true">{[0, 1, 2].map((i) => <div key={i} className="h-9 animate-pulse rounded-lg bg-white/5" />)}</div>;
  }
  if (estado.erro) return <p role="alert" className="mt-3 text-sm text-red-300">Não foi possível carregar o placar.</p>;

  const m = metricaDe(desafio.metrica);
  const encerrado = desafio.situacao.id === "fim";
  const lider = estado.linhas[0];
  return (
    <ol className="mt-3 space-y-1">
      {estado.linhas.map((l) => {
        const venceu = encerrado && l.posicao === 1 && lider?.valor > 0;
        return (
          <li key={`${l.posicao}-${l.nome}-${l.eu}`}
            className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm ${l.eu ? "bg-brand-500/10 ring-1 ring-brand-500/30" : "bg-white/3"}`}>
            <span className="grid size-6 shrink-0 place-items-center rounded-full text-xs font-bold"
              style={l.posicao <= 3 && l.valor > 0 ? { background: `${MEDALHAS[l.posicao - 1]}26`, color: MEDALHAS[l.posicao - 1] } : undefined}>
              {l.posicao}
            </span>
            <span className="min-w-0 flex-1 truncate font-semibold">{l.nome}{l.eu && <span className="font-normal text-zinc-400"> (você)</span>}</span>
            {venceu && <Crown className="size-4 shrink-0 text-yellow-400" aria-label="Vencedor" />}
            <span className="shrink-0 tabular-nums text-zinc-300"><strong className="text-white">{l.valor}</strong> {m.unidade(Number(l.valor))}</span>
          </li>
        );
      })}
    </ol>
  );
}

function CartaoDesafio({ desafio, hoje, podeApagar, onApagar }) {
  const [aberto, setAberto] = useState(desafio.situacao.id === "ativo");
  const m = metricaDe(desafio.metrica);
  const s = desafio.situacao;
  const cor = s.id === "ativo" ? "text-ok-400" : s.id === "breve" ? "text-azul-300" : "text-zinc-400";
  return (
    <li className="rounded-xl border border-white/10 bg-ink-900 p-3">
      <div className="flex items-start gap-2">
        <button onClick={() => setAberto((a) => !a)} aria-expanded={aberto} className="flex min-w-0 flex-1 items-start gap-2.5 text-left">
          <Swords className="mt-0.5 size-5 shrink-0 text-brand-400" />
          <span className="min-w-0 flex-1">
            <span className="block font-bold leading-tight">{desafio.nome}</span>
            <span className="mt-0.5 block text-xs text-zinc-400">{m.nome} · {periodoTexto(desafio)} · <span className={`font-semibold ${cor}`}>{s.texto}</span></span>
          </span>
          <ChevronDown className={`mt-0.5 size-5 shrink-0 text-zinc-500 transition ${aberto ? "rotate-180" : ""}`} />
        </button>
        {podeApagar && (
          <button onClick={() => onApagar(desafio)} aria-label={`Apagar o desafio ${desafio.nome}`} className="-mr-1 -mt-1 grid size-9 shrink-0 place-items-center rounded-lg text-zinc-500 hover:bg-red-500/10 hover:text-red-400">
            <Trash2 className="size-4" />
          </button>
        )}
      </div>
      {s.id === "ativo" && (
        <div className="mt-2 h-1 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-ok-500" style={{ width: `${s.progresso * 100}%` }} /></div>
      )}
      {aberto && <Placar desafio={desafio} hoje={hoje} />}
    </li>
  );
}

function FolhaNovoDesafio({ aberta, onFechar, grupoId, hoje, onCriado }) {
  const { avisar } = useToast();
  const prontos = periodosProntos(hoje);
  const [periodo, setPeriodo] = useState(prontos[2].id);
  const [nome, setNome] = useState(prontos[2].sugestao);
  const [nomeEditado, setNomeEditado] = useState(false);
  const [metrica, setMetrica] = useState("dias");
  const [datas, setDatas] = useState({ inicio: prontos[2].inicio, fim: prontos[2].fim });
  const [erro, setErro] = useState("");
  const [salvando, setSalvando] = useState(false);

  function escolherPeriodo(id) {
    setPeriodo(id);
    const p = prontos.find((x) => x.id === id);
    if (p) {
      setDatas({ inicio: p.inicio, fim: p.fim });
      if (!nomeEditado) setNome(p.sugestao);
    }
  }

  async function criar(e) {
    e.preventDefault();
    const problema = validarDesafio({ nome, ...datas }, hoje);
    if (problema) return setErro(problema);
    setErro("");
    setSalvando(true);
    const { data, error } = await supabase.from("grupo_desafios")
      .insert({ grupo_id: grupoId, nome: nome.trim(), metrica, inicio: datas.inicio, fim: datas.fim }).select().single();
    setSalvando(false);
    if (error) return setErro(error.code === "42501" ? "O grupo já tem 5 desafios em andamento. Apague um para criar outro." : "Não foi possível criar o desafio.");
    avisar("Desafio criado! Todo o grupo já pode ver o placar.");
    onCriado(data);
  }

  return (
    <Folha aberta={aberta} onFechar={onFechar} titulo="Novo desafio" largura="max-w-md">
      <form onSubmit={criar} className="space-y-5">
        <fieldset>
          <legend className="text-sm font-semibold text-zinc-300">Quem vence?</legend>
          <div className="mt-2 grid gap-2">
            {METRICAS.map((m) => (
              <label key={m.id} className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 ${metrica === m.id ? "border-brand-500 bg-brand-500/10" : "border-white/10 bg-ink-900"}`}>
                <input type="radio" name="metrica" value={m.id} checked={metrica === m.id} onChange={() => setMetrica(m.id)} className="size-4 accent-brand-500" />
                <span><span className="block text-sm font-bold">{m.nome}</span><span className="block text-xs text-zinc-400">{m.desc}</span></span>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className="text-sm font-semibold text-zinc-300">Período</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {[...prontos, { id: "outro", nome: "Outras datas" }].map((p) => (
              <button key={p.id} type="button" onClick={() => escolherPeriodo(p.id)} aria-pressed={periodo === p.id}
                className={`min-h-10 rounded-xl border px-3 text-sm font-semibold ${periodo === p.id ? "border-brand-500 bg-brand-500 text-ink-950" : "border-white/10 bg-ink-900 text-zinc-300"}`}>
                {p.nome}
              </button>
            ))}
          </div>
          {periodo === "outro" ? (
            <div className="mt-3 grid grid-cols-2 gap-3">
              <label className="flex min-w-0 flex-col gap-1 text-xs text-zinc-400">Início
                <input type="date" value={datas.inicio} onChange={(e) => setDatas((d) => ({ ...d, inicio: e.target.value }))}
                  className="min-h-11 rounded-xl border border-white/10 bg-ink-900 px-3 text-base text-white outline-none focus:border-brand-500" />
              </label>
              <label className="flex min-w-0 flex-col gap-1 text-xs text-zinc-400">Fim
                <input type="date" value={datas.fim} min={datas.inicio} onChange={(e) => setDatas((d) => ({ ...d, fim: e.target.value }))}
                  className="min-h-11 rounded-xl border border-white/10 bg-ink-900 px-3 text-base text-white outline-none focus:border-brand-500" />
              </label>
            </div>
          ) : (
            <p className="mt-2 text-xs text-zinc-500">De {periodoTexto(datas)}.</p>
          )}
        </fieldset>

        <label className="block">
          <span className="text-sm font-semibold text-zinc-300">Nome do desafio</span>
          <input value={nome} onChange={(e) => { setNome(e.target.value.slice(0, 50)); setNomeEditado(true); }} placeholder="Ex.: Quem treina mais em dezembro"
            className="mt-1.5 min-h-12 w-full rounded-xl border border-white/10 bg-ink-900 px-4 text-base text-white outline-none focus:border-brand-500" />
        </label>

        {erro && <p role="alert" className="text-sm text-red-300">{erro}</p>}
        <button type="submit" disabled={salvando} className="btn-primary w-full">
          {salvando ? <Loader2 className="size-5 animate-spin" /> : <Flag className="size-5" />} Lançar desafio
        </button>
        <p className="text-xs text-zinc-500">O placar mostra só o número do critério escolhido. Cargas e medidas continuam privadas.</p>
      </form>
    </Folha>
  );
}

export default function DesafiosGrupo({ grupo, userId, hoje }) {
  const { avisar } = useToast();
  const [carregado, setCarregado] = useState({ grupo: null, lista: [] });
  const [novo, setNovo] = useState(0); // cada abertura cria um formulário novo
  const [folha, setFolha] = useState(false);

  const carregar = useCallback(() => {
    return supabase.from("grupo_desafios").select("*").eq("grupo_id", grupo.id).order("fim", { ascending: false }).limit(30)
      .then(({ data }) => setCarregado({ grupo: grupo.id, lista: data ?? [] }));
  }, [grupo.id]);

  useEffect(() => {
    let ativo = true;
    supabase.from("grupo_desafios").select("*").eq("grupo_id", grupo.id).order("fim", { ascending: false }).limit(30)
      .then(({ data }) => { if (ativo) setCarregado({ grupo: grupo.id, lista: data ?? [] }); });
    return () => { ativo = false; };
  }, [grupo.id]);

  async function apagar(d) {
    const { error } = await supabase.from("grupo_desafios").delete().eq("id", d.id);
    if (error) return avisar("Não foi possível apagar o desafio.", "erro");
    avisar("Desafio apagado.", "info");
    carregar();
  }

  const pronto = carregado.grupo === grupo.id;
  const desafios = organizarDesafios(pronto ? carregado.lista : [], hoje);

  return (
    <section className="mt-3" aria-labelledby="titulo-desafios">
      <div className="flex items-center justify-between gap-2">
        <h2 id="titulo-desafios" className="flex items-center gap-2 font-display text-xl font-extrabold uppercase tracking-wide">
          <Swords className="size-5 text-brand-400" /> Desafios
        </h2>
        <button onClick={() => { setNovo((n) => n + 1); setFolha(true); }} className="btn-ghost btn-sm"><Plus className="size-4" /> Novo desafio</button>
      </div>
      {!pronto ? (
        <div className="mt-2 h-16 animate-pulse rounded-xl bg-white/5" />
      ) : desafios.length === 0 ? (
        <button onClick={() => { setNovo((n) => n + 1); setFolha(true); }} className="mt-2 flex w-full items-center gap-3 rounded-xl border border-dashed border-white/15 p-3 text-left text-sm text-zinc-300 hover:border-white/25">
          <Swords className="size-5 shrink-0 text-brand-400" />
          <span><strong className="text-white">Desafie o grupo.</strong> Ex.: quem treina em mais dias em dezembro.</span>
        </button>
      ) : (
        <ul className="mt-2 space-y-2">
          {desafios.map((d) => (
            <CartaoDesafio key={d.id} desafio={d} hoje={hoje} podeApagar={d.criado_por === userId || grupo.sou_dono} onApagar={apagar} />
          ))}
        </ul>
      )}
      {novo > 0 && (
        <FolhaNovoDesafio key={novo} aberta={folha} onFechar={() => setFolha(false)} grupoId={grupo.id} hoje={hoje}
          onCriado={() => { setFolha(false); carregar(); }} />
      )}
    </section>
  );
}
