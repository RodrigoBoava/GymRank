import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, ChevronRight, CircleCheckBig, ClipboardList, Flag, Flame } from "lucide-react";
import { m as motion } from "framer-motion";
import Folha from "../Folha";
import RegistroSeries from "./RegistroSeries";
import CelebracaoRecorde from "../CelebracaoRecorde";
import ResumoTreino from "./ResumoTreino";
import { useToast } from "../Toast";
import { useAuth } from "../../context/AuthContext";
import { supabase } from "../../lib/supabase.js";
import { diaDaSemanaId, formatarData, hojeISO } from "../../lib/datas.js";
import { pontuaNaData } from "../../lib/ranking.js";
import { formatarKg } from "../../lib/cargas.js";
import { sugerirCarga } from "../../lib/progressao.js";
import { gastoDoTreino, preverGastoDaFicha } from "../../lib/gastoTreino.js";
import { desmarcarFinalizado, horaDe, lerFinalizado, marcarFinalizado } from "../../lib/treinoFinalizado.js";

const SEM_RESUMO = { porExercicio: {}, doDia: [], anteriores: [] };

function textoUltima(linhas) {
  const ordenadas = [...linhas].sort((a, b) => a.serie_num - b.serie_num);
  if (ordenadas[0].duracao_min) return `${ordenadas[0].duracao_min} min`;
  const maior = Math.max(...ordenadas.map((r) => Number(r.carga_total_kg) || 0));
  return `${ordenadas.length} ${ordenadas.length === 1 ? "série" : "séries"} · até ${formatarKg(maior)}`;
}

// Resumo curto da sugestão na lista. Mostra só a direção; os números exatos
// (na unidade de cada equipamento) aparecem ao abrir o exercício.
function chipSugestao(item, linhas) {
  if (!linhas?.length || item.tipo_carga === "cardio") return null;
  const lado = linhas.some((l) => l.lado === "ambos") ? "ambos" : "esquerdo";
  const s = sugerirCarga({
    series: linhas.filter((l) => l.lado === lado).map((l) => ({ reps: l.repeticoes, kg: l.carga_total_kg })),
    alvoReps: item.repeticoes,
    tipo: item.tipo_carga,
  });
  if (!s) return null;
  if (s.acao === "subir") return { texto: "↑ hora de subir a carga", cor: "text-ok-400" };
  if (s.acao === "reps") return { texto: `↑ tente ${s.alvoReps} reps`, cor: "text-ok-400" };
  if (s.acao === "reduzir") return { texto: "↓ considere reduzir a carga", cor: "text-brand-400" };
  return { texto: "= mantenha a carga e busque as reps", cor: "text-azul-300" };
}

export default function AbaRegistrar({ f, fichaInicialId, irParaTreinos, titulo = "Registrar treino" }) {
  const { avisar } = useToast();
  const { user, perfil } = useAuth();
  const peso = Number(perfil?.peso_kg) || 0;
  const [, setMarcas] = useState(0); // muda quando a pessoa finaliza ou reabre o treino
  const [data, setData] = useState(hojeISO());
  const [escolhida, setEscolhida] = useState(fichaInicialId ?? null);
  const [resumoCarregado, setResumo] = useState(SEM_RESUMO);
  const [versao, setVersao] = useState(0);
  const [aberto, setAberto] = useState(null);
  const [celebrar, setCelebrar] = useState(null);
  // Resumo do treino: abre sozinho ao registrar o último exercício (depois da comemoração de recorde)
  const [resumoAberto, setResumoAberto] = useState(false);
  const [resumoPendente, setResumoPendente] = useState(false);

  // Ficha sugerida: a do dia da semana de hoje; senão, a primeira
  const padrao = useMemo(
    () => (f.fichas.find((x) => x.dias_semana.includes(diaDaSemanaId(hojeISO()))) ?? f.fichas[0])?.id ?? null,
    [f.fichas]
  );
  const fichaId = f.fichas.some((x) => x.id === escolhida) ? escolhida : padrao;
  const itens = fichaId ? f.itensDaFicha(fichaId) : [];
  const finalizadoEm = lerFinalizado(user?.id, data, fichaId);
  const chaveNomes = itens.map((i) => i.exercicio).join("|");
  const resumo = chaveNomes ? resumoCarregado : SEM_RESUMO; // ficha sem exercícios: nada a mostrar

  useEffect(() => {
    if (!chaveNomes) return;
    let ativo = true;
    supabase
      .from("registros_carga")
      .select("exercicio,data,grupo,tipo_carga,lado,serie_num,repeticoes,carga_total_kg,duracao_min,criado_em")
      .in("exercicio", chaveNomes.split("|"))
      .order("data", { ascending: false })
      .limit(800)
      .then(({ data: linhas, error }) => {
        if (!ativo || error) return;
        const r = {};
        const doDia = [];
        const anteriores = [];
        for (const l of linhas ?? []) {
          (l.data === data ? doDia : l.data < data ? anteriores : []).push(l);
          const e = (r[l.exercicio] ??= { feito: false, ultima: null, linhasUltima: [] });
          if (l.data === data) e.feito = true;
          else if (l.data < data) {
            if (!e.ultima) e.ultima = l.data;
            if (e.ultima === l.data) e.linhasUltima.push(l);
          }
        }
        setResumo({ porExercicio: r, doDia, anteriores });
      });
    return () => { ativo = false; };
  }, [chaveNomes, data, versao]);

  const feitos = itens.filter((i) => resumo.porExercicio[i.exercicio]?.feito).length;
  // Calorias: o que já foi gasto hoje (cargas e tempo reais) e a previsão da ficha (última sessão de cada exercício)
  const gasto = useMemo(() => gastoDoTreino(resumo.doDia, { peso, historico: resumo.anteriores }), [resumo, peso]);
  const previsao = peso > 0 && itens.length ? preverGastoDaFicha(itens, { peso, historico: resumo.anteriores }) : null;
  const fecharFolha = useCallback(() => setAberto(null), []);
  const fecharCelebracao = useCallback(() => setCelebrar(null), []);
  const fecharResumo = useCallback(() => { setResumoAberto(false); setResumoPendente(false); }, []);
  // Abre sozinho ao terminar o último exercício, mas só depois de fechar a comemoração de recorde
  const mostrarResumo = resumoAberto || (resumoPendente && !celebrar);

  // "Finalizar treino": encerra o treino do dia (mesmo sem fazer todos os exercícios) e mostra o resumo
  function finalizar() {
    if (!finalizadoEm) {
      marcarFinalizado(user?.id, data, fichaId);
      setMarcas((n) => n + 1);
      avisar(feitos === itens.length ? "Treino concluído! 💪" : "Treino finalizado! 💪");
    }
    setResumoAberto(true);
  }

  function reabrir() {
    desmarcarFinalizado(user?.id, data, fichaId);
    setMarcas((n) => n + 1);
  }

  function aoSalvar(eventos, primeiraMarca) {
    const exercicio = aberto.exercicio;
    const todosFeitos = itens.length > 0 && itens.every((i) => i.exercicio === exercicio || resumo.porExercicio[i.exercicio]?.feito);
    const jaEstavaFeito = resumo.porExercicio[exercicio]?.feito; // editar um exercício já registrado não reabre o resumo
    setAberto(null);
    setVersao((v) => v + 1);
    if (todosFeitos && !jaEstavaFeito) {
      // Último exercício registrado: o treino fica finalizado e o resumo abre sozinho
      if (!finalizadoEm) { marcarFinalizado(user?.id, data, fichaId); setMarcas((n) => n + 1); }
      setResumoPendente(true);
    }
    else avisar("Exercício registrado! Dia marcado como treinado.");
    if (eventos.length) setCelebrar({ exercicio, eventos });
    else if (primeiraMarca) setCelebrar({ exercicio, eventos: [{ tipo: "primeira", valor: primeiraMarca.carga, reps: primeiraMarca.reps, lado: "ambos" }] });
  }

  if (f.fichas.length === 0) {
    return (
      <div className="cartao p-8 text-center">
        <ClipboardList className="mx-auto size-12 text-brand-400" />
        <p className="mt-3 font-semibold">Crie uma ficha para começar a registrar suas cargas</p>
        <button onClick={irParaTreinos} className="btn-primary mt-5">Ir para Treinos</button>
      </div>
    );
  }

  return (
    <div>
      {titulo && <h2 className="font-display text-3xl font-extrabold uppercase tracking-wide">{titulo}</h2>}

      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex-1">
          <p className="mb-1.5 text-xs font-medium text-zinc-400">Ficha</p>
          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
            {f.fichas.map((x) => (
              <button key={x.id} onClick={() => setEscolhida(x.id)} aria-pressed={x.id === fichaId}
                className={`shrink-0 rounded-xl border px-4 py-2 text-sm font-bold ${x.id === fichaId ? "border-brand-500 bg-brand-500 text-ink-950" : "border-white/10 bg-ink-900 text-zinc-300"}`}>
                {x.nome}
              </button>
            ))}
          </div>
        </div>
        <label className="flex flex-col gap-1.5 text-xs font-medium text-zinc-400">
          Data
          <input type="date" value={data} max={hojeISO()} onChange={(e) => e.target.value && setData(e.target.value)}
            className="min-h-11 rounded-xl border border-white/10 bg-ink-900 px-3 text-base text-white outline-none focus:border-brand-500" />
        </label>
      </div>
      {!pontuaNaData(data, hojeISO()) && (
        <p className="mt-3 rounded-xl border border-azul-400/25 bg-azul-500/10 px-3 py-2 text-xs text-zinc-300">
          Registros com mais de 2 dias ficam no seu histórico e na evolução, mas não contam pontos no ranking.
        </p>
      )}

      {itens.length === 0 ? (
        <p className="cartao mt-6 p-6 text-center text-sm text-zinc-400">
          Esta ficha ainda não tem exercícios.{" "}
          <button onClick={irParaTreinos} className="font-semibold text-brand-400 hover:underline">Adicionar em Treinos</button>
        </p>
      ) : (
        <>
          <div className="mt-5">
            <div className="mb-1 flex justify-between text-xs text-zinc-400">
              <span>{feitos} de {itens.length} exercícios registrados</span>
              <span>{Math.round((feitos / itens.length) * 100)}%</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-white/10" role="progressbar" aria-label="Exercícios registrados hoje" aria-valuenow={feitos} aria-valuemin={0} aria-valuemax={itens.length}>
              <motion.div className="h-full rounded-full bg-ok-500" animate={{ width: `${(feitos / itens.length) * 100}%` }} />
            </div>
          </div>

          {finalizadoEm && feitos > 0 && (
            <div className="mt-3 flex items-center gap-3 rounded-xl border border-ok-500/30 bg-ok-500/10 p-3" role="status">
              <CircleCheckBig className="size-6 shrink-0 text-ok-400" />
              <div className="min-w-0 flex-1">
                <p className="font-bold text-white">{feitos === itens.length ? "Treino concluído" : "Treino finalizado"}</p>
                <p className="text-xs text-zinc-400">Às {horaDe(finalizadoEm)} · {feitos} de {itens.length} exercícios</p>
              </div>
              {feitos < itens.length && (
                <button onClick={reabrir} className="shrink-0 rounded-lg px-2 py-2 text-xs font-semibold text-zinc-300 hover:bg-white/5">Continuar treinando</button>
              )}
            </div>
          )}

          {(gasto.total > 0 || previsao?.total > 0) && (
            <p className="mt-3 flex items-center gap-2 text-sm text-zinc-300">
              <Flame className="size-4 shrink-0 text-brand-400" />
              {gasto.total > 0 ? (
                <span><strong className="text-white">~{gasto.total} kcal</strong> gastas até agora{previsao?.total > gasto.total ? <span className="text-zinc-500"> · previsão do treino ~{previsao.total} kcal</span> : null}</span>
              ) : (
                <span>Previsão: <strong className="text-white">~{previsao.total} kcal</strong> em ~{previsao.minutos} min<span className="text-zinc-500">{previsao.comHistorico ? " · com base nas suas últimas cargas" : " · pela ficha"}</span></span>
              )}
            </p>
          )}

          <ul className="mt-4 space-y-2">
            {itens.map((item) => {
              const r = resumo.porExercicio[item.exercicio];
              const kcal = r?.feito ? gasto.porExercicio[item.exercicio]?.kcal : 0;
              const chip = r && !r.feito ? chipSugestao(item, r.linhasUltima) : null;
              return (
                <li key={item.id}>
                  <button onClick={() => setAberto(item)}
                    className={`cartao flex w-full items-center gap-3 p-4 text-left transition active:scale-[0.99] ${r?.feito ? "border-ok-500/40" : ""}`}>
                    <span className={`grid size-9 shrink-0 place-items-center rounded-full ${r?.feito ? "bg-ok-500 text-ink-950" : "bg-white/5 text-zinc-500"}`}>
                      <Check className="size-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold leading-tight">{item.exercicio}</span>
                      <span className="block text-xs text-zinc-500">
                        {r?.ultima ? `Última vez (${formatarData(r.ultima)}): ${textoUltima(r.linhasUltima)}` : "Ainda sem registro anterior"}
                      </span>
                      {chip && <span className={`mt-0.5 block text-xs font-semibold ${chip.cor}`}>{chip.texto}</span>}
                      {kcal > 0 && <span className="mt-0.5 flex items-center gap-1 text-xs font-semibold text-brand-400"><Flame className="size-3.5" /> ~{kcal} kcal hoje</span>}
                    </span>
                    <ChevronRight className="size-5 shrink-0 text-zinc-500" />
                  </button>
                </li>
              );
            })}
          </ul>

          {feitos > 0 && (
            <button onClick={finalizar} className={`mt-4 w-full ${finalizadoEm || feitos === itens.length ? "btn-primary" : "btn-ghost"}`}>
              <Flag className="size-5" /> {finalizadoEm || feitos === itens.length ? "Ver resumo do treino" : "Finalizar treino"}
            </button>
          )}
        </>
      )}

      <Folha aberta={!!aberto} onFechar={fecharFolha} titulo={aberto?.exercicio ?? "Exercício"}>
        {aberto && <RegistroSeries key={`${aberto.id}-${data}`} item={aberto} data={data} onSalvo={aoSalvar} />}
      </Folha>

      <ResumoTreino aberto={mostrarResumo} onFechar={fecharResumo} ficha={f.fichas.find((x) => x.id === fichaId)} itens={itens} data={data} finalizado={Boolean(finalizadoEm)} />

      {celebrar && <CelebracaoRecorde exercicio={celebrar.exercicio} eventos={celebrar.eventos} onFechar={fecharCelebracao} />}
    </div>
  );
}