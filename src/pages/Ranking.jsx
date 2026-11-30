import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, m as motion } from "framer-motion";
import {
  ChevronDown, Copy, Crown, Droplet, Dumbbell, Flame, Loader2, LogOut, Medal, Plus, Share2, Shield, Star, Trophy, UserPlus, Users,
} from "lucide-react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../components/Toast";
import ToastProvider from "../components/ToastProvider";
import Folha from "../components/Folha";
import DesafiosGrupo from "../components/ranking/DesafiosGrupo";
import { formatarData, hojeISO } from "../lib/datas";
import {
  CATEGORIAS, LIGAS, NOME_EVENTO, PERIODOS, REGRAS, ligaDe, normalizarCodigo, resumoEventos,
} from "../lib/ranking.js";

const ICONES = { dumbbell: Dumbbell, crown: Crown, trophy: Trophy, droplet: Droplet, flame: Flame };

function SeloLiga({ pontos, tamanho = "sm" }) {
  const { liga } = ligaDe(pontos);
  const grande = tamanho === "lg";
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full font-bold ${grande ? "px-3 py-1 text-sm" : "px-2 py-0.5 text-[11px]"}`}
      style={{ color: liga.cor, background: `${liga.cor}22` }}
    >
      <Shield className={grande ? "size-4" : "size-3"} fill="currentColor" fillOpacity={0.25} /> {liga.nome}
    </span>
  );
}

function Chips({ opcoes, valor, onChange, rotulo }) {
  return (
    <div role="group" aria-label={rotulo} className="flex gap-1.5 overflow-x-auto pb-1">
      {opcoes.map((o) => (
        <button
          key={String(o.id)} onClick={() => onChange(o.id)} aria-pressed={valor === o.id}
          className={`min-h-10 shrink-0 rounded-full border px-4 text-sm font-bold transition ${
            valor === o.id ? "border-brand-500 bg-brand-500 text-ink-950" : "border-white/10 text-zinc-300 hover:border-white/25"
          }`}
        >
          {o.nome}
        </button>
      ))}
    </div>
  );
}

function CartaoMinhaLiga({ resumo }) {
  const { liga, proxima, progresso, faltam } = ligaDe(resumo.total);
  return (
    <section className="cartao relative overflow-hidden p-5" aria-label="Minha liga">
      <div aria-hidden="true" className="absolute -right-16 -top-16 size-48 rounded-full blur-3xl" style={{ background: `${liga.cor}33` }} />
      <div className="relative flex items-center gap-4">
        <motion.span
          initial={{ scale: 0.6, rotate: -10 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 200, damping: 12 }}
          className="grid size-16 shrink-0 place-items-center rounded-2xl" style={{ background: `${liga.cor}22`, color: liga.cor }}
        >
          <Shield className="size-9" fill="currentColor" fillOpacity={0.3} />
        </motion.span>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">Sua liga · {liga.n} de {LIGAS.length}</p>
          <p className="font-display text-4xl font-extrabold uppercase leading-none tracking-wide" style={{ color: liga.cor }}>{liga.nome}</p>
          <p className="mt-1 text-sm text-zinc-300"><strong className="text-white">{resumo.total}</strong> pontos no total</p>
        </div>
      </div>
      <div className="relative mt-4">
        <div className="h-2.5 overflow-hidden rounded-full bg-white/10">
          <motion.div className="h-full rounded-full" style={{ background: liga.cor }} initial={{ width: 0 }} animate={{ width: `${progresso * 100}%` }} transition={{ duration: 0.8 }} />
        </div>
        <p className="mt-1.5 text-xs text-zinc-400">
          {proxima ? <>Faltam <strong className="text-white">{faltam} pts</strong> para a liga <strong style={{ color: proxima.cor }}>{proxima.nome}</strong></> : "Você chegou à liga mais alta!"}
        </p>
      </div>
      <div className="relative mt-4 grid grid-cols-3 gap-2">
        {[
          { icone: Flame, cor: "text-brand-400", valor: resumo.sequenciaSemanas, rotulo: resumo.sequenciaSemanas === 1 ? "semana seguida" : "semanas seguidas" },
          { icone: Droplet, cor: "text-azul-300", valor: resumo.sequenciaAgua, rotulo: resumo.sequenciaAgua === 1 ? "dia de água" : "dias de água" },
          { icone: Star, cor: "text-ok-400", valor: resumo.semana, rotulo: "pts na semana" },
        ].map(({ icone: Icone, cor, valor, rotulo }) => (
          <div key={rotulo} className="rounded-xl bg-white/5 px-2 py-2.5 text-center">
            <Icone className={`mx-auto size-5 ${cor}`} />
            <p className="font-display text-2xl font-extrabold leading-tight">{valor}</p>
            <p className="text-[11px] leading-tight text-zinc-400">{rotulo}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

function Lista({ linhas, carregando, erro }) {
  if (carregando) return <div className="space-y-2">{[0, 1, 2, 3].map((i) => <div key={i} className="cartao h-16 animate-pulse" />)}</div>;
  if (erro) return <p className="cartao p-4 text-sm text-red-300">{erro}</p>;
  if (!linhas.length) return <p className="cartao p-6 text-center text-sm text-zinc-400">Ninguém nesta categoria ainda.</p>;
  return (
    <ol className="space-y-2">
      {linhas.map((l, i) => {
        const top = l.posicao <= 3 && l.pontos > 0;
        const corMedalha = ["", "#f5c542", "#c0c7d1", "#cd7f32"][l.posicao];
        return (
          <motion.li
            key={`${l.posicao}-${l.nome}-${i}`} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(i, 10) * 0.03 }}
            className={`cartao flex items-center gap-3 p-3 ${l.eu ? "border-brand-500/60 bg-brand-500/10" : ""}`}
          >
            <span className="grid w-10 shrink-0 place-items-center">
              {top ? <Medal className="size-7" style={{ color: corMedalha }} /> : <span className="font-display text-2xl font-extrabold text-zinc-500">{l.posicao}</span>}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{l.nome}{l.eu && <span className="ml-1.5 text-xs font-bold text-brand-400">(você)</span>}</p>
              <SeloLiga pontos={l.pontos_total} />
            </div>
            <span className="text-right">
              <span className="font-display text-2xl font-extrabold">{l.pontos}</span>
              <span className="block text-[11px] text-zinc-500">pts</span>
            </span>
          </motion.li>
        );
      })}
    </ol>
  );
}

function FolhaGrupos({ aberta, onFechar, onPronto }) {
  const { avisar } = useToast();
  const [modo, setModo] = useState("entrar");
  const [nome, setNome] = useState("");
  const [codigo, setCodigo] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState("");

  async function enviar(e) {
    e.preventDefault();
    setErro("");
    setOcupado(true);
    if (modo === "criar") {
      const { data, error } = await supabase.rpc("criar_grupo", { p_nome: nome });
      setOcupado(false);
      if (error) return setErro(error.message.includes("Limite") ? error.message : "Não foi possível criar o grupo.");
      avisar(`Grupo criado! Código: ${data?.[0]?.codigo}`);
      onPronto(data?.[0]?.id);
    } else {
      const { data, error } = await supabase.rpc("entrar_grupo", { p_codigo: normalizarCodigo(codigo) });
      setOcupado(false);
      if (error) return setErro(error.message.includes("não encontrado") ? "Código não encontrado. Confira as letras e números." : error.message.includes("cheio") ? "Este grupo está cheio." : "Não foi possível entrar no grupo.");
      avisar("Você entrou no grupo!");
      onPronto(data);
    }
    setNome("");
    setCodigo("");
  }

  return (
    <Folha aberta={aberta} onFechar={onFechar} titulo="Grupos" largura="max-w-md">
      <div className="grid grid-cols-2 gap-2 rounded-xl bg-white/5 p-1">
        {[["entrar", "Entrar com código"], ["criar", "Criar grupo"]].map(([id, t]) => (
          <button key={id} onClick={() => { setModo(id); setErro(""); }} aria-pressed={modo === id}
            className={`min-h-10 rounded-lg text-sm font-bold ${modo === id ? "bg-brand-500 text-ink-950" : "text-zinc-300"}`}>{t}</button>
        ))}
      </div>
      <form onSubmit={enviar} className="mt-4 space-y-3">
        {modo === "entrar" ? (
          <>
            <label htmlFor="codigo-grupo" className="block text-sm text-zinc-300">Código do grupo (6 letras e números)</label>
            <input
              id="codigo-grupo" value={codigo} onChange={(e) => setCodigo(normalizarCodigo(e.target.value))} placeholder="EX: 2FQ3GB" autoCapitalize="characters" autoFocus
              className="min-h-14 w-full rounded-xl border border-white/10 bg-ink-900 px-4 text-center font-mono text-2xl font-bold tracking-[0.3em] text-white outline-none placeholder:text-zinc-600 focus:border-brand-500"
            />
          </>
        ) : (
          <>
            <label htmlFor="nome-grupo" className="block text-sm text-zinc-300">Nome do grupo</label>
            <input
              id="nome-grupo" value={nome} onChange={(e) => setNome(e.target.value.slice(0, 40))} placeholder="Ex.: Academia Fit Center, Galera do treino" autoFocus
              className="min-h-12 w-full rounded-xl border border-white/10 bg-ink-900 px-4 text-white outline-none placeholder:text-zinc-600 focus:border-brand-500"
            />
            <p className="text-xs text-zinc-500">Depois é só compartilhar o código com seus amigos ou colegas de academia.</p>
          </>
        )}
        {erro && <p role="alert" className="text-sm text-red-300">{erro}</p>}
        <button type="submit" disabled={ocupado || (modo === "entrar" ? codigo.length !== 6 : nome.trim().length < 2)} className="btn-primary w-full disabled:opacity-50">
          {ocupado && <Loader2 className="size-5 animate-spin" />} {modo === "entrar" ? "Entrar no grupo" : "Criar grupo"}
        </button>
      </form>
    </Folha>
  );
}

function Conquistas({ lista }) {
  const feitas = lista.filter((c) => c.data).length;
  return (
    <section className="mt-8" aria-labelledby="titulo-conquistas">
      <h2 id="titulo-conquistas" className="flex items-center justify-between font-display text-2xl font-extrabold uppercase tracking-wide">
        Conquistas <span className="font-sans text-sm font-semibold normal-case tracking-normal text-zinc-400">{feitas} de {lista.length}</span>
      </h2>
      <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {lista.map((c) => {
          const Icone = ICONES[c.icone] ?? Trophy;
          // Bloqueada: só o ícone fica apagado; o texto continua legível (contraste mínimo 4,5)
          return (
            <li key={c.id} className={`cartao p-3 ${c.data ? "border-ok-500/40" : ""}`}>
              <div className="flex items-start justify-between">
                <span className={`grid size-10 place-items-center rounded-xl ${c.data ? "bg-ok-500/15 text-ok-400" : "bg-white/5 text-zinc-500 opacity-70"}`}>
                  <Icone className="size-5" />
                </span>
                <span className={`text-xs font-bold ${c.data ? "text-ok-400" : "text-zinc-500"}`}>+{c.pontos}</span>
              </div>
              <p className="mt-2 text-sm font-bold leading-tight">{c.nome}</p>
              <p className="mt-0.5 text-[11px] leading-snug text-zinc-400">{c.desc}</p>
              {c.data ? (
                <p className="mt-2 text-[11px] font-semibold text-ok-400">Conquistada em {formatarData(c.data)}</p>
              ) : (
                <div className="mt-2">
                  <div className="h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-brand-500" style={{ width: `${c.progresso * 100}%` }} /></div>
                  <p className="mt-1 text-[11px] text-zinc-500">{c.atual} de {c.alvo}</p>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Conteudo() {
  const { user } = useAuth();
  const { avisar } = useToast();
  const hoje = hojeISO();
  const [periodo, setPeriodo] = useState("semana");
  const [sexo, setSexo] = useState(null);
  const [grupoId, setGrupoId] = useState(null);
  // Resultado guardado junto com a consulta que o gerou: ao trocar filtro, mostra "carregando" na hora
  const consulta = `${hoje}|${periodo}|${sexo}|${grupoId}`;
  const [resultado, setResultado] = useState({ consulta: null, linhas: [], erro: "" });
  const { linhas, erro } = resultado;
  const carregando = resultado.consulta !== consulta;
  const [eventos, setEventos] = useState(null);
  const [grupos, setGrupos] = useState([]);
  const [folhaGrupos, setFolhaGrupos] = useState(false);

  const carregarGrupos = useCallback(async () => {
    const { data } = await supabase.rpc("meus_grupos");
    setGrupos(data ?? []);
  }, []);

  useEffect(() => {
    let ativo = true;
    supabase.rpc("meus_eventos", { p_hoje: hoje }).then(({ data }) => ativo && setEventos(data ?? []));
    supabase.rpc("meus_grupos").then(({ data }) => ativo && setGrupos(data ?? []));
    return () => { ativo = false; };
  }, [hoje]);

  useEffect(() => {
    let ativo = true;
    supabase
      .rpc("ranking", { p_hoje: hoje, p_periodo: periodo, p_sexo: sexo, p_grupo: grupoId })
      .then(({ data, error }) => {
        if (!ativo) return;
        setResultado({ consulta, linhas: data ?? [], erro: error ? "Não foi possível carregar o ranking. Tente de novo." : "" });
      });
    return () => {
      ativo = false;
    };
  }, [consulta, hoje, periodo, sexo, grupoId]);

  const resumo = useMemo(() => resumoEventos(eventos, hoje), [eventos, hoje]);
  const grupo = grupos.find((g) => g.id === grupoId);
  const escopos = [{ id: null, nome: "Global" }, ...grupos.map((g) => ({ id: g.id, nome: g.nome }))];

  async function compartilhar() {
    const texto = `Entre no meu grupo "${grupo.nome}" no GymRank! Código: ${grupo.codigo} · ${window.location.origin}/ranking`;
    try {
      if (navigator.share) await navigator.share({ title: "GymRank", text: texto });
      else {
        await navigator.clipboard.writeText(texto);
        avisar("Convite copiado!");
      }
    } catch {
      /* compartilhamento cancelado */
    }
  }

  async function sairDoGrupo() {
    const { error } = await supabase.from("grupo_membros").delete().eq("grupo_id", grupo.id).eq("user_id", user.id);
    if (error) return avisar("Não foi possível sair do grupo.", "erro");
    avisar(`Você saiu de ${grupo.nome}.`, "info");
    setGrupoId(null);
    carregarGrupos();
  }

  return (
    <main className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="font-display text-4xl font-extrabold uppercase tracking-wide sm:text-5xl">
        <Trophy className="mr-2 inline size-9 text-brand-500" />Ran<span className="text-brand-500">king</span>
      </h1>

      <div className="mt-5">{eventos ? <CartaoMinhaLiga resumo={resumo} /> : <div className="cartao h-64 animate-pulse" />}</div>

      {/* Filtros */}
      <section className="mt-6 space-y-3" aria-label="Filtros do ranking">
        <div className="flex items-center gap-2">
          <div className="min-w-0 flex-1"><Chips rotulo="Ranking" opcoes={escopos} valor={grupoId} onChange={setGrupoId} /></div>
          <button onClick={() => setFolhaGrupos(true)} className="btn-ghost btn-sm shrink-0 px-3!" aria-label="Criar ou entrar em um grupo">
            <UserPlus className="size-4" /><span className="hidden sm:inline">Grupos</span>
          </button>
        </div>
        <Chips rotulo="Período" opcoes={PERIODOS} valor={periodo} onChange={setPeriodo} />
        <Chips rotulo="Categoria" opcoes={CATEGORIAS} valor={sexo} onChange={setSexo} />
      </section>

      <AnimatePresence>
        {grupo && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
            <div className="cartao mt-3 p-3">
              <div className="flex items-center gap-3">
                <Users className="size-5 shrink-0 text-azul-300" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold">{grupo.nome}</p>
                  <p className="text-xs text-zinc-400">{grupo.membros} {grupo.membros === 1 ? "membro" : "membros"} · código <span className="font-mono font-bold tracking-widest text-white">{grupo.codigo}</span></p>
                </div>
              </div>
              <div className="mt-3 flex gap-2">
                <button onClick={compartilhar} className="btn-primary btn-sm flex-1"><Share2 className="size-4" /> Convidar</button>
                <button onClick={() => navigator.clipboard?.writeText(grupo.codigo).then(() => avisar("Código copiado!"))} className="btn-ghost btn-sm px-3!" aria-label="Copiar código"><Copy className="size-4" /></button>
                <button onClick={sairDoGrupo} className="btn-ghost btn-sm px-3!" aria-label="Sair do grupo"><LogOut className="size-4" /></button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {grupo && <DesafiosGrupo key={grupo.id} grupo={grupo} userId={user.id} hoje={hoje} />}

      <div className="mt-4"><Lista linhas={linhas} carregando={carregando} erro={erro} /></div>

      {grupos.length === 0 && (
        <button onClick={() => setFolhaGrupos(true)} className="cartao mt-3 flex w-full items-center gap-3 border-dashed p-4 text-left hover:border-white/25">
          <Plus className="size-5 shrink-0 text-brand-400" />
          <span className="text-sm text-zinc-300"><strong className="text-white">Dispute com seus amigos.</strong> Crie um grupo para sua academia ou entre com um código de convite.</span>
        </button>
      )}

      {/* Como pontuar */}
      <details className="cartao mt-6 p-4 [&_summary::-webkit-details-marker]:hidden">
        <summary className="flex min-h-10 cursor-pointer list-none items-center justify-between font-bold">
          Como pontuar <ChevronDown className="size-5 text-zinc-400" />
        </summary>
        <ul className="mt-3 space-y-2">
          {REGRAS.map((r) => (
            <li key={r.tipo} className="flex items-start justify-between gap-3 text-sm">
              <span className="text-zinc-300">{r.texto}</span>
              <span className="shrink-0 font-bold text-ok-400">{r.pontos ? `+${r.pontos}` : "bônus"}</span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-zinc-500">
          Treinos, água e recordes contam pontos quando registrados em até 2 dias. Registros mais antigos ficam no seu histórico, mas não pontuam.
        </p>
        <p className="mt-4 text-sm font-bold">Ligas (pela pontuação total)</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {LIGAS.map((l) => (
            <span key={l.n} className="rounded-full px-2.5 py-1 text-xs font-bold" style={{ color: l.cor, background: `${l.cor}1f` }}>
              {l.nome} · {l.min}+
            </span>
          ))}
        </div>
        <p className="mt-3 text-xs text-zinc-500">
          Os pontos vêm do que você registra no app. Semana e mês recomeçam do zero; a liga usa o total acumulado.
        </p>
      </details>

      {eventos && <Conquistas lista={resumo.conquistas} />}

      {eventos && resumo.recentes.length > 0 && (
        <section className="mt-8">
          <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide">Últimos pontos</h2>
          <ul className="mt-3 divide-y divide-white/5 rounded-xl bg-white/3">
            {resumo.recentes.map((e, i) => {
              const conquista = e.tipo.startsWith("conquista:") ? resumo.conquistas.find((c) => c.id === e.tipo.slice(10)) : null;
              return (
                <li key={`${e.tipo}-${e.data}-${i}`} className="flex items-center justify-between px-3 py-2.5 text-sm">
                  <span>
                    {conquista ? `Conquista: ${conquista.nome}` : NOME_EVENTO[e.tipo] ?? e.tipo}
                    <span className="block text-xs text-zinc-500">{formatarData(e.data)}</span>
                  </span>
                  <span className="font-bold text-ok-400">+{e.pontos}</span>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <p className="mt-8 text-xs text-zinc-500">
        Todos os atletas participam do ranking. Aparecem só o seu nome (pode ser alterado em <Link to="/perfil" className="inline-flex min-h-8 items-center text-brand-400 hover:underline">Meus dados</Link>) e seus pontos.
        Cargas, medidas e dados de saúde nunca são mostrados.
      </p>

      <FolhaGrupos
        aberta={folhaGrupos} onFechar={() => setFolhaGrupos(false)}
        onPronto={async (id) => {
          setFolhaGrupos(false);
          await carregarGrupos();
          if (id) setGrupoId(id);
        }}
      />
    </main>
  );
}

function ParaVisitantes() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="font-display text-4xl font-extrabold uppercase tracking-wide sm:text-5xl">
        <Trophy className="mr-2 inline size-9 text-brand-500" />Ran<span className="text-brand-500">king</span>
      </h1>
      <p className="mt-2 text-zinc-300">Treine, registre e suba de liga. Dispute com todos os atletas, com sua academia ou com seus amigos.</p>
      <ul className="mt-6 space-y-2">
        {REGRAS.map((r) => (
          <li key={r.tipo} className="cartao flex items-center justify-between gap-3 p-3 text-sm">
            <span className="text-zinc-300">{r.texto}</span>
            <span className="shrink-0 font-bold text-ok-400">{r.pontos ? `+${r.pontos}` : "bônus"}</span>
          </li>
        ))}
      </ul>
      <div className="mt-6 flex flex-wrap gap-1.5">
        {LIGAS.map((l) => (
          <span key={l.n} className="rounded-full px-2.5 py-1 text-xs font-bold" style={{ color: l.cor, background: `${l.cor}1f` }}>{l.nome}</span>
        ))}
      </div>
      <Link to="/cadastro" className="btn-primary mt-8 w-full sm:w-auto">Criar conta e entrar no ranking</Link>
    </main>
  );
}

export default function Ranking() {
  const { user, carregando } = useAuth();
  if (carregando) return <div className="grid min-h-svh place-items-center"><Loader2 className="size-8 animate-spin text-brand-500" /></div>;
  if (!user) return <ParaVisitantes />;
  return (
    <ToastProvider>
      <Conteudo />
    </ToastProvider>
  );
}