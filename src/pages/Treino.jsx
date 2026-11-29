import { Link, useNavigate } from "react-router-dom";
import { CalendarDays, ClipboardList, Dumbbell, Flame, Moon, TrendingUp } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useFichas } from "../hooks/useFichas";
import ToastProvider from "../components/ToastProvider";
import { DescansoProvider } from "../components/ficha/Descanso";
import AbaRegistrar from "../components/ficha/AbaRegistrar";
import { DIAS } from "../data/exercicios";
import { diaDaSemanaId, formatarDataLonga, hojeISO } from "../lib/datas";
import { estimarGastoTreino } from "../lib/calorias";

// "Treino de hoje": abre direto a ficha marcada para o dia da semana, com registro de cargas,
// cronômetro de descanso e sugestão de carga. As fichas são montadas e editadas na aba Ficha.
function Conteudo() {
  const navigate = useNavigate();
  const { perfil } = useAuth();
  const f = useFichas();
  const hoje = hojeISO();
  const diaId = diaDaSemanaId(hoje);
  const nomeDia = DIAS.find((d) => d.id === diaId)?.nome.toLowerCase() ?? "";
  const fichaDoDia = f.fichas.find((x) => x.dias_semana?.includes(diaId));
  const peso = Number(perfil?.peso_kg);
  const gasto = fichaDoDia && peso > 0 ? estimarGastoTreino(f.itensDaFicha(fichaDoDia.id), peso) : null;
  const irParaFichas = () => navigate("/ficha?aba=treinos");

  return (
    <main className="mx-auto max-w-3xl px-4 py-8">
      <p className="flex items-center gap-2 text-sm font-semibold capitalize text-zinc-400">
        <CalendarDays className="size-4 text-brand-400" /> {formatarDataLonga(hoje)}
      </p>
      <h1 className="mt-1 font-display text-4xl font-extrabold uppercase tracking-wide sm:text-5xl">
        Treino de <span className="text-brand-500">hoje</span>
      </h1>

      {!f.carregando && f.fichas.length > 0 && (
        fichaDoDia ? (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-brand-500/15 px-3 py-1 text-sm font-bold text-brand-400">{fichaDoDia.nome}</span>
            {gasto && gasto.total > 0 && (
              <span className="flex items-center gap-1.5 rounded-full bg-white/5 px-3 py-1 text-sm text-zinc-300">
                <Flame className="size-4 text-brand-400" /> ~{Math.round(gasto.total)} kcal estimadas
              </span>
            )}
          </div>
        ) : (
          <div className="cartao mt-4 flex items-start gap-3 p-4">
            <Moon className="mt-0.5 size-5 shrink-0 text-azul-300" />
            <p className="text-sm text-zinc-300">
              Nenhuma ficha está marcada para {nomeDia}. Se for dia de descanso, aproveite. Vai treinar mesmo assim? Escolha uma ficha abaixo.
            </p>
          </div>
        )
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        <Link to="/ficha?aba=treinos" className="btn-ghost btn-sm"><ClipboardList className="size-4" /> Editar fichas</Link>
        <Link to="/ficha?aba=evolucao" className="btn-ghost btn-sm"><TrendingUp className="size-4" /> Ver evolução</Link>
        <Link to="/exercicios" className="btn-ghost btn-sm"><Dumbbell className="size-4" /> Exercícios</Link>
      </div>

      {f.erro && <p role="alert" className="mt-5 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">{f.erro}</p>}

      <div className="mt-6">
        {f.carregando ? (
          <div className="space-y-2" aria-busy="true">
            {[0, 1, 2].map((i) => <div key={i} className="cartao h-16 animate-pulse" />)}
          </div>
        ) : (
          <AbaRegistrar f={f} titulo={null} fichaInicialId={fichaDoDia?.id} irParaTreinos={irParaFichas} />
        )}
      </div>
    </main>
  );
}

export default function Treino() {
  return (
    <ToastProvider>
      <DescansoProvider>
        <Conteudo />
      </DescansoProvider>
    </ToastProvider>
  );
}