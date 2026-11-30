import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { m as motion } from "framer-motion";
import { Camera, ChevronLeft, ChevronRight, Dumbbell, Info, Loader2, PenLine, Plus, Sparkles, Trash2, X } from "lucide-react";
import Folha from "../Folha";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../Toast";
import { supabase } from "../../lib/supabase.js";
import { addDias, formatarDataLonga, hojeISO } from "../../lib/datas.js";
import { comprimirImagem } from "../../lib/corpo.js";
import { gastoDoTreino } from "../../lib/gastoTreino.js";
import {
  MOMENTOS, ajustarGramas, linhaDaRefeicao, mensagemErroIA, momentoPelaHora, resumoDoDia, somarItens,
} from "../../lib/refeicoes.js";

const MACROS = [
  { id: "proteina_g", nome: "Proteína", cor: "bg-azul-400" },
  { id: "carbo_g", nome: "Carboidrato", cor: "bg-brand-500" },
  { id: "gordura_g", nome: "Gordura", cor: "bg-yellow-400" },
];
const fmt = (n) => String(Math.round(Number(n) * 10) / 10).replace(".", ",");
const itemVazio = () => ({ nome: "", porcao: "", gramas: 0, kcal: 0, proteina_g: 0, carbo_g: 0, gordura_g: 0 });

const paraBase64 = (blob) =>
  new Promise((ok, falha) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result).split(",")[1]);
    r.onerror = falha;
    r.readAsDataURL(blob);
  });

function Campo({ rotulo, ...props }) {
  return (
    <label className="flex min-w-0 flex-col gap-0.5 text-[11px] font-medium text-zinc-500">
      {rotulo}
      <input {...props} className="min-h-10 w-full min-w-0 rounded-lg border border-white/10 bg-ink-900 px-2 text-sm text-white outline-none focus:border-brand-500" />
    </label>
  );
}

// Folha para adicionar uma refeição: foto, descrição ou manual. A IA só sugere; a pessoa revisa antes de salvar.
function NovaRefeicao({ aberta, modoInicial, data, onFechar, onSalva }) {
  const { user } = useAuth();
  const modo = modoInicial; // fixo durante a abertura (cada abertura recria o formulário)
  const [foto, setFoto] = useState(null); // { blob, url }
  const [descricao, setDescricao] = useState("");
  const [analisando, setAnalisando] = useState(false);
  const [resultado, setResultado] = useState(null); // { confianca, observacao, restantes }
  const [itens, setItens] = useState(() => (modoInicial === "manual" ? [itemVazio()] : null));
  // Momento provável pela hora em que a folha foi aberta (calculado uma vez, ao criar o formulário)
  const [momento, setMomento] = useState(() => momentoPelaHora(new Date().getHours()));
  const [erro, setErro] = useState("");
  const [salvando, setSalvando] = useState(false);
  const entrada = useRef(null);

  async function escolherFoto(e) {
    const arquivo = e.target.files?.[0];
    e.target.value = "";
    if (!arquivo) return;
    setErro("");
    try {
      const blob = await comprimirImagem(arquivo, 1024, 900 * 1024);
      setFoto({ blob, url: URL.createObjectURL(blob) });
    } catch {
      setErro("Não foi possível ler esta imagem. Tente outra foto.");
    }
  }

  async function analisar() {
    setErro("");
    if (!foto && descricao.trim().length < 3) return setErro(modo === "foto" ? "Escolha uma foto do prato." : "Descreva o que você comeu.");
    setAnalisando(true);
    try {
      const corpo = { descricao: descricao.trim() };
      if (foto) { corpo.imagem = await paraBase64(foto.blob); corpo.mime = "image/jpeg"; }
      const { data: r, error } = await supabase.functions.invoke("analisar-refeicao", { body: corpo });
      if (error) {
        let info = {};
        try { info = await error.context?.json(); } catch { /* resposta sem JSON */ }
        throw Object.assign(new Error("ia"), { codigo: info.erro, mensagem: info.mensagem });
      }
      if (!r.eh_comida) {
        setErro("Não identifiquei comida nesta foto. Tente outra imagem ou descreva a refeição.");
      } else {
        setItens(r.itens);
        setResultado({ confianca: r.confianca, observacao: r.observacao, restantes: r.restantes });
      }
    } catch (e) {
      setErro(mensagemErroIA(e.codigo, e.mensagem));
    } finally {
      setAnalisando(false);
    }
  }

  const mudarItem = (i, campo, valor) =>
    setItens((lista) => lista.map((it, idx) => {
      if (idx !== i) return it;
      if (campo === "gramas" && modo !== "manual") return ajustarGramas(it, String(valor).replace(",", "."));
      return { ...it, [campo]: campo === "nome" ? valor : String(valor).replace(",", ".") };
    }));

  async function salvar() {
    setErro("");
    const { linha, erro: e } = linhaDaRefeicao({ userId: user.id, data, momento, descricao, itens, origem: modo === "manual" ? "manual" : "ia" });
    if (e) return setErro(e);
    setSalvando(true);
    const { data: salva, error } = await supabase.from("refeicoes").insert(linha).select().single();
    setSalvando(false);
    if (error) return setErro("Não foi possível salvar. Verifique sua conexão.");
    onSalva(salva);
  }

  const total = itens ? somarItens(itens) : null;
  const titulo = modo === "foto" ? "Calorias por foto" : modo === "texto" ? "Descrever refeição" : "Adicionar manualmente";

  return (
    <Folha aberta={aberta} onFechar={onFechar} titulo={titulo}>
      {!itens ? (
        <div className="space-y-4">
          {modo === "foto" && (
            <>
              <input ref={entrada} type="file" accept="image/*" onChange={escolherFoto} className="hidden" />
              {foto ? (
                <div className="relative overflow-hidden rounded-xl">
                  <img src={foto.url} alt="Foto da refeição" className="max-h-72 w-full object-cover" />
                  <button onClick={() => setFoto(null)} aria-label="Trocar foto" className="absolute right-2 top-2 grid size-9 place-items-center rounded-full bg-black/60"><X className="size-4" /></button>
                </div>
              ) : (
                <button onClick={() => entrada.current?.click()} className="grid w-full place-items-center gap-2 rounded-xl border-2 border-dashed border-white/15 py-10 text-zinc-300 hover:border-brand-500/50">
                  <Camera className="size-10 text-brand-400" />
                  <span className="font-semibold">Tirar ou escolher foto do prato</span>
                  <span className="text-xs text-zinc-500">De cima, com o prato inteiro e boa luz</span>
                </button>
              )}
            </>
          )}
          <label className="flex flex-col gap-1 text-sm font-medium text-zinc-300">
            {modo === "foto" ? "Detalhes (opcional)" : "O que você comeu?"}
            <textarea
              value={descricao} onChange={(e) => setDescricao(e.target.value)} maxLength={300} rows={modo === "foto" ? 2 : 4}
              placeholder={modo === "foto" ? "Ex.: frango frito, 2 colheres de arroz, refrigerante zero" : "Ex.: 2 ovos mexidos, 1 pão francês com manteiga e um café com leite"}
              className="rounded-xl border border-white/10 bg-ink-900 p-3 text-base text-white outline-none placeholder:text-zinc-600 focus:border-brand-500"
            />
          </label>
          {erro && <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">{erro}</p>}
          <button onClick={analisar} disabled={analisando} className="btn-primary w-full">
            {analisando ? <><Loader2 className="size-5 animate-spin" /> Analisando a refeição…</> : <><Sparkles className="size-5" /> Calcular calorias</>}
          </button>
          <p className="flex gap-2 text-xs text-zinc-500">
            <Info className="size-4 shrink-0" />
            {modo === "foto"
              ? "A foto é enviada ao Google Gemini só para a análise e não fica salva no GymRank. Evite fotos com pessoas ou documentos."
              : "A descrição é analisada pelo Google Gemini. Quanto mais detalhes (quantidade, preparo), melhor a estimativa."}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {resultado && (
            <div className="rounded-xl border border-white/10 p-3 text-sm">
              <p className="flex flex-wrap items-center gap-2">
                <Sparkles className="size-4 text-ok-400" />
                <span className="font-semibold">Estimativa da IA</span>
                <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${resultado.confianca === "alta" ? "bg-ok-500/15 text-ok-400" : resultado.confianca === "media" ? "bg-azul-500/15 text-azul-300" : "bg-brand-500/15 text-brand-400"}`}>
                  confiança {resultado.confianca === "media" ? "média" : resultado.confianca}
                </span>
              </p>
              {resultado.observacao && <p className="mt-1.5 text-zinc-400">{resultado.observacao}</p>}
              <p className="mt-1.5 text-xs text-zinc-500">Confira e ajuste as quantidades antes de salvar.</p>
            </div>
          )}

          <ul className="space-y-2">
            {itens.map((it, i) => (
              <li key={i} className="rounded-xl bg-white/5 p-3">
                <div className="flex items-end gap-2">
                  <div className="min-w-0 flex-1"><Campo rotulo="Alimento" value={it.nome} onChange={(e) => mudarItem(i, "nome", e.target.value)} placeholder="Ex.: Arroz branco" /></div>
                  <button onClick={() => setItens((l) => l.filter((_, idx) => idx !== i))} aria-label={`Remover ${it.nome || "alimento"}`}
                    className="grid size-10 shrink-0 place-items-center rounded-lg text-zinc-500 hover:bg-red-500/10 hover:text-red-400"><Trash2 className="size-4" /></button>
                </div>
                {modo === "manual" ? (
                  <div className="mt-2 grid grid-cols-4 gap-2">
                    <Campo rotulo="kcal" inputMode="decimal" value={it.kcal || ""} onChange={(e) => mudarItem(i, "kcal", e.target.value)} />
                    <Campo rotulo="Prot. (g)" inputMode="decimal" value={it.proteina_g || ""} onChange={(e) => mudarItem(i, "proteina_g", e.target.value)} />
                    <Campo rotulo="Carb. (g)" inputMode="decimal" value={it.carbo_g || ""} onChange={(e) => mudarItem(i, "carbo_g", e.target.value)} />
                    <Campo rotulo="Gord. (g)" inputMode="decimal" value={it.gordura_g || ""} onChange={(e) => mudarItem(i, "gordura_g", e.target.value)} />
                  </div>
                ) : (
                  <div className="mt-2 flex items-end gap-3">
                    <div className="w-24"><Campo rotulo="Gramas" inputMode="decimal" value={it.gramas || ""} onChange={(e) => mudarItem(i, "gramas", e.target.value)} /></div>
                    <p className="pb-2 text-xs text-zinc-400">
                      {it.porcao && <span className="block text-zinc-500">{it.porcao}</span>}
                      <strong className="text-white">{Math.round(it.kcal)} kcal</strong> · P {fmt(it.proteina_g)} · C {fmt(it.carbo_g)} · G {fmt(it.gordura_g)}
                    </p>
                  </div>
                )}
              </li>
            ))}
          </ul>
          {modo === "manual" && (
            <button onClick={() => setItens((l) => [...l, itemVazio()])} className="btn-ghost btn-sm"><Plus className="size-4" /> Outro alimento</button>
          )}

          <div>
            <p className="mb-1.5 text-xs font-medium text-zinc-400">Refeição</p>
            <div className="flex flex-wrap gap-1.5">
              {MOMENTOS.map((m) => (
                <button key={m.id} onClick={() => setMomento(m.id)} aria-pressed={momento === m.id}
                  className={`min-h-9 rounded-full border px-3 text-xs font-bold ${momento === m.id ? "border-brand-500 bg-brand-500 text-ink-950" : "border-white/10 text-zinc-300"}`}>
                  {m.emoji} {m.nome}
                </button>
              ))}
            </div>
          </div>

          <p className="flex items-baseline justify-between rounded-xl bg-white/5 p-3">
            <span className="text-sm text-zinc-400">Total</span>
            <span><strong className="font-display text-3xl text-brand-400">{total.kcal}</strong> <span className="text-sm text-zinc-400">kcal</span></span>
          </p>

          {erro && <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">{erro}</p>}
          <div className="flex flex-col gap-2 sm:flex-row-reverse">
            <button onClick={salvar} disabled={salvando} className="btn-primary flex-1">
              {salvando && <Loader2 className="size-5 animate-spin" />} Salvar no diário
            </button>
            {modo !== "manual" && <button onClick={() => { setItens(null); setResultado(null); }} className="btn-ghost">Refazer</button>}
          </div>
          {resultado?.restantes != null && <p className="text-center text-xs text-zinc-500">Análises restantes hoje: {resultado.restantes}</p>}
        </div>
      )}
    </Folha>
  );
}

export default function DiarioCalorias({ meta, peso }) {
  const { avisar } = useToast();
  const [data, setData] = useState(hojeISO());
  // Refeições guardadas junto com a data a que pertencem: ao trocar de dia, a lista some na hora
  // (mostra "Carregando…") sem precisar zerar o estado dentro de um efeito
  const [carregadas, setCarregadas] = useState({ data: null, linhas: null });
  const refeicoes = carregadas.data === data ? carregadas.linhas : null;
  const setRefeicoes = useCallback(
    (f) => setCarregadas((c) => ({ ...c, linhas: typeof f === "function" ? f(c.linhas) : f })),
    []
  );
  const [nova, setNova] = useState(null); // "foto" | "texto" | "manual"
  const [abertura, setAbertura] = useState(0); // cada abertura cria um formulário novo (limpo)
  const abrir = (modo) => { setAbertura((n) => n + 1); setNova(modo); };
  const hoje = hojeISO();

  useEffect(() => {
    let ativo = true;
    supabase.from("refeicoes").select("*").eq("data", data).order("criado_em").then(({ data: linhas, error }) => {
      if (!ativo) return;
      if (error) avisar("Não foi possível carregar suas refeições.", "erro");
      setCarregadas({ data, linhas: error ? [] : linhas ?? [] });
    });
    return () => { ativo = false; };
  }, [data, avisar]);

  // Treino registrado no dia: séries do dia + histórico desses exercícios (para a carga relativa)
  const [treino, setTreino] = useState({ data: null, doDia: [], anteriores: [] });
  useEffect(() => {
    if (!peso) return;
    let ativo = true;
    const campos = "exercicio,data,grupo,tipo_carga,repeticoes,carga_total_kg,duracao_min,criado_em";
    supabase.from("registros_carga").select(campos).eq("data", data).limit(500).then(({ data: doDia, error }) => {
      if (!ativo || error) return;
      const nomes = [...new Set((doDia ?? []).map((l) => l.exercicio))];
      if (!nomes.length) return setTreino({ data, doDia: [], anteriores: [] });
      supabase.from("registros_carga").select(campos).in("exercicio", nomes).lt("data", data).gte("data", addDias(data, -90))
        .limit(2000).then(({ data: anteriores }) => {
          if (ativo) setTreino({ data, doDia: doDia ?? [], anteriores: anteriores ?? [] });
        });
    });
    return () => { ativo = false; };
  }, [data, peso]);
  const gastoTreino = useMemo(
    () => (treino.data === data ? gastoDoTreino(treino.doDia, { peso, historico: treino.anteriores }) : null),
    [treino, data, peso]
  );

  const r = useMemo(() => resumoDoDia(refeicoes ?? [], meta, peso), [refeicoes, meta, peso]);
  const fechar = useCallback(() => setNova(null), []);

  async function apagar(ref) {
    const { error } = await supabase.from("refeicoes").delete().eq("id", ref.id);
    if (error) return avisar("Não foi possível apagar.", "erro");
    setRefeicoes((l) => l.filter((x) => x.id !== ref.id));
    avisar("Refeição removida.", "ok", {
      acao: { rotulo: "Desfazer", onClick: async () => {
        const { id: _id, ...resto } = ref;
        const { data: volta } = await supabase.from("refeicoes").insert(resto).select().single();
        if (volta) setRefeicoes((l) => [...l, volta].sort((a, b) => a.criado_em.localeCompare(b.criado_em)));
      } },
    });
  }

  const passou = r.restante != null && r.restante < 0;

  return (
    <section className="cartao mt-4 p-5" aria-label="Diário de calorias">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide">Comi hoje</h2>
        <div className="flex items-center gap-1">
          <button onClick={() => setData((d) => addDias(d, -1))} aria-label="Dia anterior" className="grid size-9 place-items-center rounded-lg hover:bg-white/5"><ChevronLeft className="size-5" /></button>
          <button onClick={() => setData((d) => (d < hoje ? addDias(d, 1) : d))} disabled={data >= hoje} aria-label="Próximo dia" className="grid size-9 place-items-center rounded-lg hover:bg-white/5 disabled:opacity-30"><ChevronRight className="size-5" /></button>
        </div>
      </div>
      <p className="text-xs capitalize text-zinc-500">{data === hoje ? "Hoje" : formatarDataLonga(data)}</p>

      {/* Calorias do dia x meta */}
      <div className="mt-4">
        <div className="flex items-end justify-between">
          <p><span className="font-display text-4xl font-extrabold text-white">{r.kcal}</span> <span className="text-sm text-zinc-400">{r.meta ? `de ${r.meta} kcal` : "kcal"}</span></p>
          {r.restante != null && (
            <p className={`text-right text-sm font-semibold ${passou ? "text-brand-400" : "text-ok-400"}`}>
              {passou ? `${Math.abs(r.restante)} kcal acima` : `faltam ${r.restante} kcal`}
            </p>
          )}
        </div>
        {r.meta && (
          <div className="mt-2 h-3 overflow-hidden rounded-full bg-white/10">
            <motion.div className={`h-full rounded-full ${passou ? "bg-brand-500" : "bg-ok-500"}`} animate={{ width: `${Math.min(100, r.progresso * 100)}%` }} />
          </div>
        )}
        {gastoTreino?.total > 0 && (
          <div className="mt-4 rounded-xl bg-white/5 p-3">
            <div className="grid grid-cols-3 gap-2 text-center">
              <div>
                <p className="text-[11px] text-zinc-400">Comeu</p>
                <p className="font-display text-xl font-extrabold">{r.kcal}</p>
              </div>
              <div>
                <p className="flex items-center justify-center gap-1 text-[11px] text-zinc-400"><Dumbbell className="size-3" /> Treino</p>
                <p className="font-display text-xl font-extrabold text-brand-400">−{gastoTreino.total}</p>
              </div>
              <div>
                <p className="text-[11px] text-zinc-400">Saldo</p>
                <p className="font-display text-xl font-extrabold text-azul-300">{r.kcal - gastoTreino.total}</p>
              </div>
            </div>
            <p className="mt-2 text-[11px] leading-snug text-zinc-500">
              Calorias ativas do treino registrado ({gastoTreino.minutos} min), estimadas pelas cargas, repetições e tempo. Sua meta diária já considera o seu nível de atividade.
            </p>
          </div>
        )}
        {r.macros && (
          <div className="mt-4 grid grid-cols-3 gap-3">
            {MACROS.map((m) => (
              <div key={m.id}>
                <p className="text-[11px] text-zinc-400">{m.nome}</p>
                <p className="text-sm font-bold">{fmt(r[m.id])}<span className="font-normal text-zinc-500"> / {r.macros[m.id]} g</span></p>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10">
                  <div className={`h-full rounded-full ${m.cor}`} style={{ width: `${Math.min(100, (r[m.id] / r.macros[m.id]) * 100)}%` }} />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Adicionar */}
      <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-3">
        <button onClick={() => abrir("foto")} className="btn-primary col-span-2 sm:col-span-1"><Camera className="size-5" /> Foto do prato</button>
        <button onClick={() => abrir("texto")} className="btn-ghost"><Sparkles className="size-4" /> Descrever</button>
        <button onClick={() => abrir("manual")} className="btn-ghost"><PenLine className="size-4" /> Manual</button>
      </div>

      {/* Refeições */}
      {refeicoes === null ? (
        <p className="py-6 text-center text-sm text-zinc-400">Carregando…</p>
      ) : r.porMomento.length === 0 ? (
        <p className="mt-4 text-sm text-zinc-400">Nenhuma refeição registrada {data === hoje ? "hoje" : "neste dia"}. Tire uma foto do prato e a IA estima as calorias para você.</p>
      ) : (
        <ul className="mt-5 space-y-4">
          {r.porMomento.map((m) => (
            <li key={m.id}>
              <p className="flex justify-between text-xs font-semibold text-zinc-400"><span>{m.emoji} {m.nome}</span><span>{m.kcal} kcal</span></p>
              <ul className="mt-1.5 divide-y divide-white/5 rounded-xl bg-white/5">
                {m.refeicoes.map((ref) => (
                  <li key={ref.id} className="flex items-center gap-2 px-3 py-2.5">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{ref.descricao}</p>
                      <p className="text-[11px] text-zinc-500">
                        P {fmt(ref.proteina_g)} · C {fmt(ref.carbo_g)} · G {fmt(ref.gordura_g)}
                        {ref.origem === "ia" && <span className="ml-1.5 text-ok-400">· IA</span>}
                      </p>
                    </div>
                    <span className="shrink-0 text-sm font-bold">{ref.kcal}</span>
                    <button onClick={() => apagar(ref)} aria-label={`Apagar ${ref.descricao}`} className="grid size-8 shrink-0 place-items-center rounded-lg text-zinc-500 hover:bg-red-500/10 hover:text-red-400"><Trash2 className="size-4" /></button>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}

      <p className="mt-4 text-xs text-zinc-500">
        Valores estimados, que podem variar de 10% a 30%. Não substituem a orientação de um nutricionista.
      </p>

      <NovaRefeicao key={abertura} aberta={!!nova} modoInicial={nova ?? "foto"} data={data} onFechar={fechar}
        onSalva={(salva) => { setRefeicoes((l) => [...(l ?? []), salva]); setNova(null); avisar(`${salva.kcal} kcal adicionadas.`); }} />
    </section>
  );
}