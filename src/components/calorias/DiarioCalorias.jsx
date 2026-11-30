import { Suspense, lazy, useCallback, useEffect, useMemo, useState } from "react";
import { m as motion } from "framer-motion";
import { Camera, ChefHat, ChevronLeft, ChevronRight, Dumbbell, PenLine, Sparkles, Trash2 } from "lucide-react";
import { useToast } from "../Toast";
import { supabase } from "../../lib/supabase.js";
import { addDias, formatarDataLonga, hojeISO } from "../../lib/datas.js";
import { gastoDoTreino } from "../../lib/gastoTreino.js";
import { resumoDoDia } from "../../lib/refeicoes.js";

const MACROS = [
  { id: "proteina_g", nome: "Proteína", cor: "bg-azul-400" },
  { id: "carbo_g", nome: "Carboidrato", cor: "bg-brand-500" },
  { id: "gordura_g", nome: "Gordura", cor: "bg-yellow-400" },
];
const fmt = (n) => String(Math.round(Number(n) * 10) / 10).replace(".", ",");
const NovaRefeicao = lazy(() => import("./NovaRefeicao"));
const CardapioDoDia = lazy(() => import("./CardapioDoDia"));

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
  const [abertura, setAbertura] = useState(0);
  const [cardapioAberto, setCardapioAberto] = useState(false);
  const [cardapioUsado, setCardapioUsado] = useState(false); // a folha só é baixada na primeira vez que abre // cada abertura cria um formulário novo (limpo)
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
        <button onClick={() => { setCardapioUsado(true); setCardapioAberto(true); }} className="btn-ghost col-span-2 border-brand-500/40! sm:col-span-3">
          <ChefHat className="size-5 text-brand-400" /> Sugerir alimentação do dia
        </button>
      </div>

      {/* Refeições */}
      {refeicoes === null ? (
        // Reserva o espaço de uma refeição enquanto carrega, para a página não "pular"
        <div className="mt-5 space-y-2" role="status" aria-label="Carregando refeições">
          <div className="h-3 w-28 animate-pulse rounded bg-white/10" />
          <div className="h-14 animate-pulse rounded-xl bg-white/5" />
        </div>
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

      {cardapioUsado && (
        <Suspense fallback={null}>
          <CardapioDoDia key={data} aberta={cardapioAberto} onFechar={() => setCardapioAberto(false)} meta={meta} peso={peso} data={data}
            refeicoes={refeicoes ?? []} onSalva={(salva) => { setRefeicoes((l) => [...(l ?? []), salva]); avisar(`${salva.kcal} kcal adicionadas ao diário.`); }} />
        </Suspense>
      )}
      {abertura > 0 && (
        <Suspense fallback={null}>
          <NovaRefeicao key={abertura} aberta={!!nova} modoInicial={nova ?? "foto"} data={data} onFechar={fechar}
            onSalva={(salva) => { setRefeicoes((l) => [...(l ?? []), salva]); setNova(null); avisar(`${salva.kcal} kcal adicionadas.`); }} />
        </Suspense>
      )}
    </section>
  );
}