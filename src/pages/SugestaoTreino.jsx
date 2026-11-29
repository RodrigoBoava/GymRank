import { useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { AnimatePresence, m as motion } from "framer-motion";
import {
  AlertTriangle, CalendarDays, Clock, Dumbbell, HeartPulse, Info, Loader2, RefreshCw, Repeat, Sparkles, Target, X,
} from "lucide-react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../context/AuthContext";
import { useFichas } from "../hooks/useFichas";
import BotaoComoFazer from "../components/BotaoComoFazer";
import { calcularIdade } from "../lib/calorias";
import { ehUnilateral, tipoCargaDoExercicio } from "../lib/cargas";
import { carregarEquipamentos } from "../lib/catalogo";
import {
  DIAS_PERMITIDOS, DIAS_SEMANA, NIVEIS, estiloDoObjetivo, gerarSugestao, nivelAtividadeDosDias, nivelDaExperiencia,
  removerExercicioSugerido, seriesPorSemana, trocarExercicio,
} from "../lib/sugestaoTreino.js";

const CORES = {
  A: { texto: "text-brand-400", fundo: "bg-brand-500", borda: "border-brand-500/40", suave: "bg-brand-500/10" },
  B: { texto: "text-azul-300", fundo: "bg-azul-500", borda: "border-azul-400/40", suave: "bg-azul-500/10" },
  C: { texto: "text-ok-400", fundo: "bg-ok-500", borda: "border-ok-500/40", suave: "bg-ok-500/10" },
};
const NOME_DIA = { seg: "Seg", ter: "Ter", qua: "Qua", qui: "Qui", sex: "Sex", sab: "Sáb", dom: "Dom" };
const ESTILOS = [
  { id: "hipertrofia", nome: "Hipertrofia" },
  { id: "forca", nome: "Força" },
  { id: "condicionamento", nome: "Condicionamento" },
];
const PRIORIDADES = [
  { id: "equilibrado", nome: "Equilibrado" }, { id: "peito", nome: "Peito" }, { id: "costas", nome: "Costas" },
  { id: "pernas", nome: "Pernas" }, { id: "gluteos", nome: "Glúteos" }, { id: "bracos", nome: "Braços" }, { id: "abdomen", nome: "Abdômen" },
];
const RESTRICOES_NOMES = { joelho: "Joelho", lombar: "Lombar / coluna", ombro: "Ombro" };

// Dias iniciais: o número salvo no perfil; senão, a faixa do questionário
function diasIniciais(perfil) {
  const n = Number(perfil?.dias_treino_semana);
  if (n >= 3) return Math.min(6, n);
  if (perfil?.nivel_atividade === "intenso" || perfil?.nivel_atividade === "muito_intenso") return 5;
  if (perfil?.nivel_atividade === "moderado") return 4;
  return 3;
}

// Tempo aproximado: ~40 s por série + descanso, mais o cardio
function duracaoMin(exercicios) {
  const s = exercicios.reduce(
    (t, e) => t + (e.grupo === "cardio" ? (e.duracao_min ?? 0) * 60 : e.series * 40 + Math.max(0, e.series - 1) * e.descanso_seg),
    0
  );
  return Math.round(s / 60 / 5) * 5;
}

function Chips({ titulo, opcoes, valor, onChange }) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-xs font-medium text-zinc-400">{titulo}</legend>
      <div className="flex flex-wrap gap-1.5">
        {opcoes.map((o) => (
          <button
            key={o.id} type="button" aria-pressed={valor === o.id} onClick={() => onChange(o.id)}
            className={`min-h-10 rounded-xl border px-3 text-sm font-bold transition ${
              valor === o.id ? "border-brand-500 bg-brand-500 text-ink-950" : "border-white/10 bg-ink-900 text-zinc-300 hover:border-white/25"
            }`}
          >
            {o.nome}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

function CartaoTreino({ ficha, onTrocar, onRemover, novos }) {
  const cor = CORES[ficha.letra];
  const totalSeries = ficha.exercicios.reduce((t, e) => t + (e.grupo === "cardio" ? 0 : e.series), 0);
  return (
    <motion.li layout className={`cartao overflow-hidden border ${cor.borda}`}>
      <div className={`flex items-center gap-4 p-4 ${cor.suave}`}>
        <span className={`grid size-14 shrink-0 place-items-center rounded-2xl font-display text-4xl font-extrabold text-ink-950 ${cor.fundo}`}>
          {ficha.letra}
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="font-display text-2xl font-extrabold uppercase leading-tight tracking-wide">{ficha.descricao}</h3>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-400">
            <span className="flex items-center gap-1"><CalendarDays className="size-3.5" />{ficha.dias_semana.map((d) => NOME_DIA[d]).join(" e ")}</span>
            <span className="flex items-center gap-1"><Dumbbell className="size-3.5" />{ficha.exercicios.length} exercícios · {totalSeries} séries</span>
            <span className="flex items-center gap-1"><Clock className="size-3.5" />~{duracaoMin(ficha.exercicios)} min</span>
          </p>
        </div>
      </div>
      <ol className="divide-y divide-white/5">
        <AnimatePresence initial={false}>
          {ficha.exercicios.map((e, i) => (
            <motion.li
              key={`${e.slot}-${e.exercicio}`} layout
              initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, height: 0 }}
              className="flex gap-3 p-4"
            >
              <span className={`mt-0.5 grid size-7 shrink-0 place-items-center rounded-full text-xs font-bold ${cor.suave} ${cor.texto}`}>{i + 1}</span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold leading-tight">
                  {e.exercicio}
                  {novos && !novos.has(e.exercicio) && e.grupo !== "cardio" && (
                    <span className="ml-2 rounded-full bg-ok-500/15 px-2 py-0.5 align-middle text-[10px] font-bold uppercase text-ok-400">novo</span>
                  )}
                </p>
                <p className="mt-0.5 text-xs text-zinc-500">{e.rotulo}</p>
                <p className="mt-1.5 text-sm">
                  {e.grupo === "cardio" ? (
                    <strong>{e.duracao_min} min</strong>
                  ) : (
                    <>
                      <strong>{e.series} × {e.exercicio === "Prancha frontal" ? "30–45 s" : e.repeticoes}</strong>
                      <span className="text-zinc-500"> · descanso {e.descanso_seg >= 60 ? `${(e.descanso_seg / 60).toString().replace(".", ",")} min` : `${e.descanso_seg} s`}</span>
                    </>
                  )}
                </p>
                {e.observacao && <p className="mt-1.5 rounded-lg bg-white/5 px-2.5 py-1.5 text-xs text-zinc-300">{e.observacao}</p>}
                <div className="mt-2 flex flex-wrap gap-2">
                  <BotaoComoFazer grupoId={e.grupo} nome={e.exercicio} />
                  {e.alternativas.length > 0 && (
                    <button onClick={() => onTrocar(i)} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-white/10 px-3 text-xs font-bold text-zinc-300 hover:bg-white/5">
                      <Repeat className="size-4" /> Trocar
                    </button>
                  )}
                </div>
              </div>
              <button onClick={() => onRemover(i)} aria-label={`Tirar ${e.exercicio} da sugestão`}
                className="grid size-9 shrink-0 place-items-center rounded-lg text-zinc-500 hover:bg-red-500/10 hover:text-red-400">
                <X className="size-4" />
              </button>
            </motion.li>
          ))}
        </AnimatePresence>
      </ol>
    </motion.li>
  );
}

function Conteudo() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { user, perfil, recarregarPerfil } = useAuth();
  const f = useFichas();

  // Renovação (a cada 6-8 semanas): varia os exercícios complementares da ficha sugerida atual
  const renovar = params.get("renovar") === "1";
  const nivelPedido = params.get("nivel");
  const sugeridas = f.fichas.filter((x) => x.origem === "sugerida");
  const manuais = f.fichas.length - sugeridas.length;
  const chaveAtuais = renovar ? sugeridas.flatMap((x) => f.itensDaFicha(x.id).map((i) => i.exercicio)).sort().join("|") : "";
  const atuais = useMemo(() => new Set(chaveAtuais ? chaveAtuais.split("|") : []), [chaveAtuais]);

  const condicoes = perfil?.condicoes;
  const restricoes = useMemo(() => (condicoes ?? []).filter((c) => c in RESTRICOES_NOMES), [condicoes]);
  const alertaMedico = (perfil?.condicoes ?? []).some((c) => ["cardiaco", "respiratorio", "diabetes", "outra"].includes(c));
  const idade = calcularIdade(perfil?.data_nascimento);
  const semExperiencia = !perfil?.experiencia;

  const [config, setConfig] = useState(() => ({
    nivel: renovar && NIVEIS[nivelPedido] ? nivelPedido : nivelDaExperiencia(perfil?.experiencia),
    estilo: estiloDoObjetivo(perfil?.meta_principal),
    dias: diasIniciais(perfil),
    academia: perfil?.tipo_academia === "basica" ? "basica" : "equipada",
    prioridade: perfil?.musculo_prioritario ?? "equilibrado",
    cardio: perfil?.cardio === "incluir",
  }));
  const [edicoes, setEdicoes] = useState([]); // trocas/remoções aplicadas sobre a sugestão
  const [modoEscolhido, setModo] = useState(null);
  // Padrão: na renovação, troca só as fichas sugeridas; senão, adiciona
  const modo = modoEscolhido ?? (renovar && sugeridas.length ? "renovar" : "adicionar");
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");

  const objetivo = perfil?.meta_principal;
  const base = useMemo(
    () => gerarSugestao({ ...config, restricoes, idade, objetivo, evitar: [...atuais] }),
    [config, restricoes, idade, objetivo, atuais]
  );
  const sugestao = useMemo(
    () => edicoes.reduce((s, ed) => (ed.tipo === "trocar" ? trocarExercicio(s, ed.letra, ed.i) : removerExercicioSugerido(s, ed.letra, ed.i)), base),
    [base, edicoes]
  );
  const volume = seriesPorSemana(sugestao);

  const mudar = (campo, valor) => {
    setConfig((c) => ({ ...c, [campo]: valor }));
    setEdicoes([]); // nova configuração = nova sugestão
  };

  async function salvar() {
    setErro("");
    if (sugestao.fichas.some((x) => x.exercicios.length === 0)) return setErro("Cada treino precisa de pelo menos um exercício.");
    setSalvando(true);
    const equipamentoDoExercicio = await carregarEquipamentos();
    const payload = sugestao.fichas.map((x) => ({
      nome: x.nome, descricao: x.descricao, dias_semana: x.dias_semana, ordem: x.ordem, nivel: x.nivel,
      exercicios: x.exercicios.map((e) => {
        const tipo = e.grupo === "cardio" ? "cardio" : tipoCargaDoExercicio(e.exercicio, equipamentoDoExercicio(e.exercicio), e.grupo);
        return {
          grupo: e.grupo, exercicio: e.exercicio, series: e.series, repeticoes: e.repeticoes, descanso_seg: e.descanso_seg,
          duracao_min: e.duracao_min ?? null, tipo_carga: tipo, unilateral: tipo !== "cardio" && ehUnilateral(e.exercicio),
          observacao: e.observacao,
        };
      }),
    }));
    const { error } = await supabase.rpc("salvar_fichas_sugeridas", {
      p_fichas: payload, p_substituir: modo === "substituir" && f.fichas.length > 0, p_so_sugeridas: modo === "renovar",
    });
    if (error) {
      setSalvando(false);
      return setErro("Não foi possível salvar sua ficha. Verifique a conexão e tente de novo.");
    }
    // Guarda a frequência escolhida no perfil (não mexe em nenhuma outra resposta)
    await supabase.from("perfis").update({ dias_treino_semana: config.dias, nivel_atividade: nivelAtividadeDosDias(config.dias) }).eq("user_id", user.id);
    await recarregarPerfil();
    navigate("/ficha?aba=treinos", { replace: true, state: { sugestaoSalva: true } });
  }

  if (renovar && f.carregando) {
    return (
      <div className="grid min-h-svh place-items-center" role="status">
        <Loader2 className="size-8 animate-spin text-brand-500" />
        <span className="sr-only">Carregando</span>
      </div>
    );
  }

  return (
    <main className="mx-auto max-w-3xl px-4 pb-36 pt-8">
      <p className="flex items-center gap-2 text-sm font-semibold text-ok-400">
        {renovar ? <><RefreshCw className="size-4" /> Renovação da ficha</> : <><Sparkles className="size-4" /> Sugestão do GymRank</>}
      </p>
      <h1 className="mt-1 font-display text-4xl font-extrabold uppercase leading-[0.95] tracking-wide sm:text-5xl">
        {renovar ? <>Ficha <span className="text-brand-500">renovada</span></> : <>Sua ficha <span className="text-brand-500">A/B/C</span></>}
      </h1>
      {renovar && atuais.size > 0 && (
        <p className="mt-2 rounded-xl border border-ok-500/25 bg-ok-500/5 p-3 text-sm text-zinc-300">
          Os exercícios principais continuam, para você seguir subindo a carga e comparar com seus recordes.
          Os complementares mudaram (marcados como <span className="font-bold text-ok-400">novo</span>). Seu histórico de cargas não é apagado.
        </p>
      )}
      <p className="mt-2 text-zinc-400">
        Montada para o nível <strong className="text-white">{NIVEIS[sugestao.nivel].nome.toLowerCase()}</strong>, com {sugestao.dias} treinos por semana.
        Ajuste o que quiser antes de salvar; depois, tudo continua editável na sua ficha.
      </p>

      {alertaMedico && (
        <p className="mt-4 flex gap-2 rounded-xl border border-brand-500/30 bg-brand-500/10 p-3 text-sm text-zinc-200">
          <HeartPulse className="mt-0.5 size-5 shrink-0 text-brand-400" />
          Você informou uma condição de saúde. Converse com seu médico antes de começar e siga as orientações dele sobre intensidade.
        </p>
      )}

      {/* Ajustes */}
      <section className="cartao mt-5 space-y-4 p-4" aria-label="Ajustes da sugestão">
        <Chips titulo="Nível" valor={config.nivel} onChange={(v) => mudar("nivel", v)}
          opcoes={Object.values(NIVEIS).map((n) => ({ id: n.id, nome: n.nome }))} />
        {semExperiencia && <p className="-mt-2 text-xs text-azul-300">Seu nível não foi informado no questionário. Confirme acima.</p>}
        <Chips titulo="Treinos por semana" valor={config.dias} onChange={(v) => mudar("dias", v)}
          opcoes={DIAS_PERMITIDOS.map((n) => ({ id: n, nome: `${n} dias` }))} />
        <Chips titulo="Foco" valor={config.estilo} onChange={(v) => mudar("estilo", v)} opcoes={ESTILOS} />
        <details className="group">
          <summary className="flex min-h-10 cursor-pointer list-none items-center gap-2 text-sm font-semibold text-zinc-300">
            <Target className="size-4 text-brand-400" /> Mais opções (academia, prioridade, cardio)
          </summary>
          <div className="mt-3 space-y-4">
            <Chips titulo="Academia" valor={config.academia} onChange={(v) => mudar("academia", v)}
              opcoes={[{ id: "equipada", nome: "Completa" }, { id: "basica", nome: "Básica (sem máquinas)" }]} />
            <Chips titulo="Músculo prioritário" valor={config.prioridade} onChange={(v) => mudar("prioridade", v)} opcoes={PRIORIDADES} />
            <Chips titulo="Cardio no fim do treino" valor={config.cardio ? "sim" : "nao"} onChange={(v) => mudar("cardio", v === "sim")}
              opcoes={[{ id: "sim", nome: "Incluir" }, { id: "nao", nome: "Sem cardio" }]} />
          </div>
        </details>
        {restricoes.length > 0 && (
          <p className="flex gap-2 text-xs text-zinc-400">
            <AlertTriangle className="size-4 shrink-0 text-azul-300" />
            Adaptado para: {restricoes.map((r) => RESTRICOES_NOMES[r]).join(", ")}. Exercícios de maior risco foram evitados.
          </p>
        )}
      </section>

      {/* Semana */}
      <section className="mt-5" aria-label="Organização da semana">
        <h2 className="text-sm font-semibold text-zinc-300">Sua semana</h2>
        <ol className="mt-2 grid grid-cols-7 gap-1.5">
          {sugestao.semana.map(({ dia, ficha }) => (
            <li key={dia} className={`flex flex-col items-center rounded-xl py-2 ${ficha ? CORES[ficha].suave : "bg-white/3"}`}>
              <span className="text-[11px] font-semibold text-zinc-400">{NOME_DIA[dia]}</span>
              <span className={`font-display text-2xl font-extrabold ${ficha ? CORES[ficha].texto : "text-zinc-500"}`}>{ficha ?? "–"}</span>
            </li>
          ))}
        </ol>
        <p className="mt-2 text-xs text-zinc-500">
          {DIAS_SEMANA.length - sugestao.dias} dias de descanso. A mesma ficha nunca cai em dias seguidos, para o músculo recuperar.
          {sugestao.dias > 3 && " Com mais de 3 dias, a ficha do seu músculo prioritário se repete."}
        </p>
      </section>

      {/* Treinos */}
      <ul className="mt-6 space-y-5">
        {sugestao.fichas.map((x) => (
          <CartaoTreino
            key={x.letra} ficha={x} novos={renovar && atuais.size ? atuais : null}
            onTrocar={(i) => setEdicoes((e) => [...e, { tipo: "trocar", letra: x.letra, i }])}
            onRemover={(i) => setEdicoes((e) => [...e, { tipo: "remover", letra: x.letra, i }])}
          />
        ))}
      </ul>

      {/* Volume */}
      <section className="cartao mt-5 p-4">
        <h2 className="text-sm font-semibold text-zinc-300">Séries por músculo na semana</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {Object.entries(volume).map(([m, n]) => (
            <span key={m} className="rounded-full bg-white/5 px-3 py-1 text-xs text-zinc-300">{m}: <strong className="text-white">{n}</strong></span>
          ))}
        </div>
        <p className="mt-2 text-xs text-zinc-500">
          O volume cresce com o nível, mas a qualidade vem primeiro: execução, progressão de carga e recuperação.
        </p>
      </section>

      {f.fichas.length > 0 && (
        <fieldset className="cartao mt-5 space-y-2 p-4">
          <legend className="sr-only">O que fazer com as fichas atuais</legend>
          <p className="text-sm font-semibold">Você já tem {f.fichas.length} ficha{f.fichas.length === 1 ? "" : "s"}</p>
          {[
            ...(sugeridas.length ? [["renovar", "Renovar as fichas sugeridas", manuais
              ? `Troca só as ${sugeridas.length} fichas sugeridas pelo GymRank. ${manuais === 1 ? "A ficha que você criou continua" : `As ${manuais} fichas que você criou continuam`}.`
              : "Troca as fichas sugeridas pelo GymRank pelas novas."]] : []),
            ["adicionar", "Adicionar as novas fichas", "Suas fichas atuais continuam como estão."],
            ["substituir", "Substituir minhas fichas atuais", "Apaga as fichas atuais. Seu histórico de cargas, recordes e frequência é mantido."],
          ].map(([id, titulo, desc]) => (
            <label key={id} className={`flex cursor-pointer gap-3 rounded-xl border p-3 ${modo === id ? "border-brand-500 bg-brand-500/10" : "border-white/10"}`}>
              <input type="radio" name="modo" checked={modo === id} onChange={() => setModo(id)} className="mt-1 size-4 accent-orange-500" />
              <span><span className="block text-sm font-semibold">{titulo}</span><span className="text-xs text-zinc-400">{desc}</span></span>
            </label>
          ))}
        </fieldset>
      )}

      <p className="mt-5 flex gap-2 text-xs leading-relaxed text-zinc-500">
        <Info className="size-4 shrink-0" />
        Esta ficha é uma recomendação inicial de treino, não uma prescrição médica nem garantia de resultado. Pare se sentir dor
        e procure um profissional de educação física para ajustar a execução e as cargas.
      </p>

      {/* Ações fixas */}
      <div className="fixed inset-x-0 bottom-16 z-40 border-t border-white/10 bg-ink-950/95 p-3 backdrop-blur-xl md:bottom-0">
        <div className="mx-auto flex max-w-3xl flex-col gap-2 sm:flex-row-reverse">
          <button onClick={salvar} disabled={salvando || f.carregando} className="btn-primary flex-1">
            {salvando ? <Loader2 className="size-5 animate-spin" /> : <Sparkles className="size-5" />}
            {salvando ? "Salvando..." : modo === "renovar" ? "Renovar minha ficha" : modo === "substituir" && f.fichas.length ? "Substituir e salvar" : "Salvar minha ficha"}
          </button>
          <Link to="/ficha?aba=treinos" className="btn-ghost sm:flex-none">Prefiro montar o meu</Link>
        </div>
        {erro && <p role="alert" className="mx-auto mt-2 max-w-3xl text-sm text-red-300">{erro}</p>}
      </div>
    </main>
  );
}

// Espera o perfil carregar para montar a sugestão com os dados certos
export default function SugestaoTreino() {
  const { perfilCarregando } = useAuth();
  if (perfilCarregando) {
    return (
      <div className="grid min-h-svh place-items-center" role="status">
        <Loader2 className="size-8 animate-spin text-brand-500" />
        <span className="sr-only">Carregando</span>
      </div>
    );
  }
  return <Conteudo />;
}