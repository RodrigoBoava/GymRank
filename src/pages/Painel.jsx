import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { CalendarCheck, ClipboardList, Flame, Trophy } from "lucide-react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../context/AuthContext";
import { useFichas } from "../hooks/useFichas";
import { diaDaSemanaId, hojeISO, addDias, mesDe, formatarData, inicioDaSemana } from "../lib/datas";
import { estatisticasFrequencia } from "../lib/frequencia";
import { formatarKg } from "../lib/cargas";
import ResumoSemanal from "../components/painel/ResumoSemanal";
import CartaoRenovarFicha from "../components/CartaoRenovarFicha";
import ConviteLembretes from "../components/painel/ConviteLembretes";

const ROTULO_TIPO = { carga: "Maior carga", e1rm: "1RM estimado", repeticoes: "Repetições" };

function Numero({ icone: Icone, rotulo, valor, cor = "text-brand-500" }) {
  return (
    <div className="cartao p-4">
      <p className="flex items-center gap-2 text-sm text-zinc-400"><Icone className="size-4" /> {rotulo}</p>
      <p className={`mt-1 font-display text-4xl font-extrabold ${cor}`}>{valor}</p>
    </div>
  );
}

export default function Painel() {
  const { user, perfil } = useAuth();
  const f = useFichas();
  const [freqCarregada, setFreq] = useState(null); // null = ainda carregando
  const [recordes, setRecordes] = useState([]);
  const [semanaCarregada, setSemana] = useState(null);
  const hoje = hojeISO();

  useEffect(() => {
    if (!user) return;
    supabase.from("frequencia").select("data,status").gte("data", addDias(hoje, -400)).order("data")
      .then(({ data }) => setFreq(data ?? []));
    supabase.from("recordes").select("exercicio,tipo,valor,carga_ref_kg,data").order("data", { ascending: false }).order("criado_em", { ascending: false }).limit(4)
      .then(({ data }) => setRecordes(data ?? []));
    // Resumo semanal: esta semana, a passada e a anterior (para comparar)
    const desde = addDias(inicioDaSemana(hoje), -14);
    Promise.all([
      supabase.from("registros_carga").select("data,grupo,repeticoes,carga_total_kg,duracao_min,tipo_carga").gte("data", desde).limit(5000),
      supabase.from("recordes").select("data").gte("data", desde),
      supabase.rpc("meus_eventos", { p_hoje: hoje }),
    ]).then(([regs, recs, evs]) =>
      setSemana({ registros: regs.data ?? [], recordes: recs.data ?? [], eventos: evs.data ?? [] })
    );
  }, [user, hoje]);

  const freq = useMemo(() => freqCarregada ?? [], [freqCarregada]);
  const semana = semanaCarregada ?? { registros: [], recordes: [], eventos: [] };
  // O resumo e os cartões abaixo do treino só aparecem com os dados prontos (a página não "pula")
  const resumoPronto = freqCarregada !== null && semanaCarregada !== null;

  const est = useMemo(
    () => estatisticasFrequencia({ registros: freq, diasPlanejados: f.diasPlanejados, hoje, mes: mesDe(hoje) }),
    [freq, f.diasPlanejados, hoje]
  );

  const nome = (user?.user_metadata?.nome ?? "atleta").split(" ")[0];
  const fichasDeHoje = f.fichas.filter((x) => (x.dias_semana ?? []).includes(diaDaSemanaId(hoje)));
  // Mesma meta usada na pontuação do ranking (dias do perfil, entre 2 e 6)
  const metaTreinos = Math.min(6, Math.max(2, Number(perfil?.dias_treino_semana) || 3));
  const pontosTotal = semana.eventos.reduce((t, e) => t + e.pontos, 0);
  const treinouHoje = freq.some((r) => r.data === hoje && r.status === "treinou");

  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="font-display text-4xl font-extrabold uppercase tracking-wide sm:text-5xl">
        Olá, <span className="text-brand-500">{nome}</span>
      </h1>
      <p className="mt-1 text-zinc-400">{user?.email}</p>

      <div className="mt-6 grid grid-cols-3 gap-3">
        <Numero icone={Flame} rotulo="Sequência" valor={`${est.sequencia} d`} />
        <Numero icone={CalendarCheck} rotulo="Treinos no mês" valor={est.treinosMes} cor="text-azul-300" />
        <Numero icone={ClipboardList} rotulo="Na semana" valor={est.planejadosSemana ? `${est.treinosSemana}/${est.planejadosSemana}` : est.treinosSemana} cor="text-ok-400" />
      </div>

      <section className="cartao mt-6 p-5">
        <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide">Treino de hoje</h2>
        {f.carregando ? (
          <div className="mt-3 h-15 animate-pulse rounded-xl bg-white/5" role="status" aria-label="Carregando treino de hoje" />
        ) : fichasDeHoje.length === 0 ? (
          <p className="mt-3 text-zinc-400">
            Nenhuma ficha marcada para hoje. <Link to="/ficha" className="font-semibold text-brand-400 hover:underline">Monte sua ficha</Link>.
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {fichasDeHoje.map((x) => (
              <li key={x.id} className="flex items-center justify-between gap-3 rounded-xl bg-white/5 p-3">
                <span className="font-semibold">{x.nome}</span>
                <Link to={`/ficha?aba=registrar&ficha=${x.id}`} className="btn-primary btn-sm">
                  {treinouHoje ? "Registrar mais" : "Registrar treino"}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {resumoPronto ? (
        <>
          <CartaoRenovarFicha fichas={f.fichas} frequencia={freq} hoje={hoje} />
          <ConviteLembretes />
          <ResumoSemanal
            registros={semana.registros} recordes={semana.recordes} eventos={semana.eventos} frequencia={freq}
            hoje={hoje} metaTreinos={metaTreinos} pontosTotal={pontosTotal}
          />
        </>
      ) : (
        <div className="cartao mt-4 h-112 animate-pulse" aria-hidden="true" />
      )}

      <section className="cartao mt-4 p-5">
        <h2 className="flex items-center gap-2 font-display text-2xl font-extrabold uppercase tracking-wide">
          <Trophy className="size-5 text-brand-500" /> Recordes recentes
        </h2>
        {recordes.length === 0 ? (
          <p className="mt-3 text-zinc-400">Seus recordes aparecem aqui assim que você registrar cargas.</p>
        ) : (
          <ul className="mt-3 divide-y divide-white/5">
            {recordes.map((r, i) => (
              <li key={i} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{r.exercicio}</span>
                  <span className="text-xs text-zinc-500">{ROTULO_TIPO[r.tipo]} · {formatarData(r.data)}</span>
                </span>
                <span className="shrink-0 whitespace-nowrap font-mono font-bold text-brand-400">
                  {r.tipo === "repeticoes" ? `${r.valor} reps` : formatarKg(Number(r.valor))}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}