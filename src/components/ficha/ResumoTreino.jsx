import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { m as motion } from "framer-motion";
import { ArrowDown, ArrowUp, Check, Dumbbell, Flame, Image as Imagem, Layers, Loader2, Minus, Share2, Shield, Trophy, Weight } from "lucide-react";
import Folha from "../Folha";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../Toast";
import { supabase } from "../../lib/supabase.js";
import { addDias, formatarData, hojeISO } from "../../lib/datas.js";
import { formatarKg } from "../../lib/cargas.js";
import { formatarVolume } from "../../lib/volume.js";
import { resumoDoTreino, textoCompartilhar } from "../../lib/resumos.js";
import { ligaDe } from "../../lib/ranking.js";
import { gastoDoTreino } from "../../lib/gastoTreino.js";

function Numero({ icone: Icone, rotulo, valor, cor }) {
  return (
    <div className="rounded-xl bg-white/5 p-3">
      <p className="flex items-center gap-1.5 text-xs text-zinc-400"><Icone className="size-3.5" /> {rotulo}</p>
      <p className={`mt-0.5 font-display text-3xl font-extrabold leading-none ${cor}`}>{valor}</p>
    </div>
  );
}

function Comparacao({ comparacao }) {
  if (!comparacao || comparacao.variacao == null) return null;
  const v = comparacao.variacao;
  const Icone = v > 0 ? ArrowUp : v < 0 ? ArrowDown : Minus;
  const cor = v > 0 ? "text-ok-400" : v < 0 ? "text-azul-300" : "text-zinc-300";
  const texto = v === 0
    ? "Mesmo volume da última vez."
    : v > 0 ? `${v}% mais volume que na última vez.` : `${Math.abs(v)}% menos volume que na última vez.`;
  return (
    <p className={`flex items-center gap-2 rounded-xl border border-white/10 p-3 text-sm ${cor}`}>
      <Icone className="size-4 shrink-0" />
      <span>{texto} <span className="text-zinc-500">({formatarData(comparacao.data)}, mesmos exercícios)</span></span>
    </p>
  );
}

// Busca as séries, recordes e pontos do dia e monta o resumo
function useResumo({ aberto, itens, data, peso }) {
  const [estado, setEstado] = useState({ para: null, resumo: null, gasto: null, pontosDia: 0, pontosTotal: 0 });
  const chave = itens.map((i) => i.exercicio).join("|");
  // O resumo carregado vale para esta ficha e esta data; se mudar, mostra "carregando" até chegar o novo
  const para = aberto && chave ? `${data}#${chave}` : null;

  useEffect(() => {
    if (!para) return;
    let ativo = true;
    const nomes = chave.split("|");
    Promise.all([
      supabase.from("registros_carga")
        .select("exercicio,data,grupo,repeticoes,carga_total_kg,duracao_min,tipo_carga,criado_em")
        .in("exercicio", nomes).lte("data", data).gte("data", addDias(data, -90))
        .order("data", { ascending: false }).limit(2000),
      supabase.from("recordes").select("exercicio,tipo").eq("data", data).in("exercicio", nomes),
      supabase.rpc("meus_eventos", { p_hoje: hojeISO() }),
    ]).then(([regs, recs, evs]) => {
      if (!ativo) return;
      const eventos = evs.data ?? [];
      const historico = regs.data ?? [];
      setEstado({
        para,
        erro: Boolean(regs.error),
        resumo: resumoDoTreino({ itens: nomes.map((exercicio) => ({ exercicio })), historico, recordes: recs.data ?? [], data }),
        gasto: gastoDoTreino(historico.filter((r) => r.data === data), { peso, historico: historico.filter((r) => r.data < data) }),
        pontosDia: eventos.filter((e) => e.data === data).reduce((s, e) => s + e.pontos, 0),
        pontosTotal: eventos.reduce((s, e) => s + e.pontos, 0),
      });
    });
    return () => { ativo = false; };
  }, [para, chave, data, peso]);

  return { ...estado, carregando: estado.para !== para };
}

// Gera a imagem do resumo (card de stories) assim que os dados chegam, e a prévia para mostrar na tela
function useCartao({ aberto, carregando, resumo, fichaNome, data, gasto, pontos }) {
  const [cartao, setCartao] = useState({ chave: null, arquivo: null, url: null });
  const chave = aberto && !carregando && resumo?.feitos ? JSON.stringify([fichaNome, data, resumo.series, resumo.volume, resumo.recordes, gasto?.total, pontos]) : null;

  useEffect(() => {
    if (!chave) return;
    let ativo = true;
    let url = null;
    import("../../lib/cartaoResumo.js")
      .then(({ dadosDoCartao, gerarCartao }) => gerarCartao(dadosDoCartao({ resumo, fichaNome, data, gasto, pontos })))
      .then((arquivo) => {
        if (!ativo) return;
        url = URL.createObjectURL(arquivo);
        setCartao({ chave, arquivo, url });
      })
      .catch(() => {});
    return () => { ativo = false; if (url) URL.revokeObjectURL(url); };
    // a chave resume tudo o que muda a imagem
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave]);

  return cartao.chave === chave ? cartao : { arquivo: null, url: null };
}

export default function ResumoTreino({ aberto, onFechar, ficha, itens, data, finalizado = false }) {
  const { avisar } = useToast();
  const { perfil } = useAuth();
  const peso = Number(perfil?.peso_kg) || 0;
  const { carregando, erro, resumo, gasto, pontosDia, pontosTotal } = useResumo({ aberto, itens, data, peso });
  const { liga, proxima, progresso, faltam } = ligaDe(pontosTotal);
  const cartao = useCartao({ aberto, carregando, resumo, fichaNome: ficha?.nome, data, gasto, pontos: pontosDia });
  const texto = resumo ? textoCompartilhar(resumo, ficha?.nome ?? "Treino", pontosDia, gasto?.total) : "";

  async function compartilhar() {
    try {
      if (navigator.share) await navigator.share({ text: texto });
      else {
        await navigator.clipboard.writeText(texto);
        avisar("Resumo copiado. É só colar onde quiser.");
      }
    } catch { /* o usuário cancelou o compartilhamento */ }
  }

  // A imagem já fica pronta ao abrir o resumo: no iPhone, compartilhar precisa sair direto do toque
  async function compartilharImagem() {
    if (!cartao.arquivo) return;
    try {
      const { compartilharCartao } = await import("../../lib/cartaoResumo.js");
      const r = await compartilharCartao(cartao.arquivo, texto);
      if (r === "baixado") avisar("Imagem salva. Poste nos stories!");
    } catch (e) {
      if (e?.name !== "AbortError") avisar("Não foi possível compartilhar a imagem.", "erro");
    }
  }

  const titulo = resumo?.completo ? "Treino concluído!" : finalizado ? "Treino finalizado!" : "Resumo do treino";

  return (
    <Folha aberta={aberto} onFechar={onFechar} titulo={titulo}>
      {carregando || !resumo ? (
        <div className="grid place-items-center py-12" role="status">
          <Loader2 className="size-8 animate-spin text-brand-500" />
          <span className="sr-only">Montando o resumo</span>
        </div>
      ) : erro ? (
        <p role="alert" className="text-sm text-red-300">Não foi possível carregar o resumo. Verifique sua conexão.</p>
      ) : (
        <div className="space-y-4">
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 220, damping: 16 }}
            className="text-center"
          >
            <p className="text-5xl" aria-hidden="true">{resumo.completo || finalizado ? "💪" : "📋"}</p>
            <p className="mt-2 font-display text-3xl font-extrabold uppercase tracking-wide">
              {ficha?.nome} <span className="text-brand-500">{resumo.completo ? "feito" : `${resumo.feitos}/${resumo.total}`}</span>
            </p>
            {finalizado && !resumo.completo && (
              <p className="mt-1 text-sm text-zinc-300">Bom treino! Os exercícios que faltaram ficam para a próxima.</p>
            )}
            {pontosDia > 0 && (
              <p className="mt-1 text-sm font-bold text-ok-400">+{pontosDia} pontos hoje no ranking</p>
            )}
          </motion.div>

          <div className="grid grid-cols-2 gap-2">
            <Numero icone={Dumbbell} rotulo="Exercícios" valor={`${resumo.feitos}/${resumo.total}`} cor="text-white" />
            <Numero icone={Layers} rotulo="Séries" valor={resumo.series} cor="text-azul-300" />
            <Numero icone={Weight} rotulo="Volume" valor={resumo.volume ? formatarVolume(resumo.volume) : "–"} cor="text-brand-400" />
            <Numero icone={Trophy} rotulo="Recordes" valor={resumo.recordes} cor={resumo.recordes ? "text-ok-400" : "text-zinc-500"} />
          </div>
          {resumo.cardioMin > 0 && <p className="text-center text-sm text-zinc-400">+ {resumo.cardioMin} min de cardio</p>}

          {gasto?.total > 0 ? (
            <div className="flex items-center gap-3 rounded-xl border border-brand-500/25 bg-brand-500/10 p-3">
              <Flame className="size-6 shrink-0 text-brand-400" />
              <div className="min-w-0 flex-1">
                <p className="font-display text-2xl font-extrabold leading-none text-white">
                  ~{gasto.total} kcal <span className="text-sm font-semibold text-zinc-400">em ~{gasto.minutos} min</span>
                </p>
                <p className="mt-1 text-[11px] leading-snug text-zinc-400">
                  Calorias ativas estimadas pelas suas cargas, repetições, tipo de exercício e tempo entre os registros. Margem de erro de 15% a 25%.
                </p>
              </div>
            </div>
          ) : !peso && (
            <p className="text-xs text-zinc-500">
              <Link to="/perfil" onClick={onFechar} className="font-semibold text-brand-400 hover:underline">Informe seu peso</Link> para ver as calorias gastas no treino.
            </p>
          )}

          <Comparacao comparacao={resumo.comparacao} />

          <ul className="divide-y divide-white/5 rounded-xl border border-white/10">
            {resumo.exercicios.map((e) => (
              <li key={e.exercicio} className="flex items-center gap-3 px-3 py-2.5 text-sm">
                <span className={`grid size-6 shrink-0 place-items-center rounded-full ${e.feito ? "bg-ok-500 text-ink-950" : "bg-white/5 text-zinc-600"}`}>
                  <Check className="size-3.5" />
                </span>
                <span className={`min-w-0 flex-1 truncate ${e.feito ? "" : "text-zinc-500"}`}>{e.exercicio}</span>
                {e.recorde && <Trophy className="size-4 shrink-0 text-brand-400" aria-label="Recorde pessoal" />}
                <span className="shrink-0 text-xs text-zinc-400">
                  {!e.feito ? "não feito" : e.cardioMin ? `${e.cardioMin} min` : `${e.series} × · até ${formatarKg(e.maiorCarga)}`}
                  {e.feito && gasto?.porExercicio[e.exercicio]?.kcal > 0 && <span className="text-brand-400"> · ~{gasto.porExercicio[e.exercicio].kcal} kcal</span>}
                </span>
              </li>
            ))}
          </ul>

          {resumo.destaque && resumo.feitos > 1 && (
            <p className="text-sm text-zinc-400">
              Maior volume: <strong className="text-white">{resumo.destaque.exercicio}</strong> ({formatarVolume(resumo.destaque.volume)}).
            </p>
          )}

          <Link to="/ranking" onClick={onFechar} className="block rounded-xl p-3" style={{ background: `${liga.cor}14` }}>
            <p className="flex items-center justify-between text-sm">
              <span className="flex items-center gap-1.5 font-bold" style={{ color: liga.cor }}>
                <Shield className="size-4" fill="currentColor" fillOpacity={0.3} /> Liga {liga.nome}
              </span>
              <span className="text-xs text-zinc-400">{proxima ? `faltam ${faltam} pts para ${proxima.nome}` : "liga máxima"}</span>
            </p>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
              <motion.div className="h-full rounded-full" style={{ background: liga.cor }} initial={{ width: 0 }} animate={{ width: `${progresso * 100}%` }} transition={{ duration: 0.8 }} />
            </div>
          </Link>

          {!resumo.completo && resumo.faltaram.length > 0 && (
            <p className="text-xs text-zinc-500">
              Ainda dá para registrar {resumo.faltaram.length === 1 ? "o exercício que faltou" : `os ${resumo.faltaram.length} que faltaram`} hoje: é só fechar e tocar nele.
            </p>
          )}

          {cartao.url && (
            <button onClick={compartilharImagem} className="mx-auto block w-36 overflow-hidden rounded-xl border border-white/10 shadow-lg" aria-label="Compartilhar imagem do resumo">
              <img src={cartao.url} alt="Prévia da imagem do resumo para os stories" className="aspect-9/16 w-full object-cover" />
            </button>
          )}

          <div className="flex flex-col gap-2 sm:flex-row">
            <button onClick={compartilharImagem} disabled={!cartao.arquivo} className="btn-ghost flex-1 disabled:opacity-60">
              {cartao.arquivo ? <Imagem className="size-5" /> : <Loader2 className="size-5 animate-spin" />} Imagem para stories
            </button>
            <button onClick={compartilhar} className="btn-ghost flex-1"><Share2 className="size-5" /> Texto</button>
            <button onClick={onFechar} className="btn-primary flex-1">{resumo.completo ? "Fechar" : "Continuar"}</button>
          </div>
        </div>
      )}
    </Folha>
  );
}