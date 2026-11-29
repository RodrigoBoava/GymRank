import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { RefreshCw, X } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { adiarRenovacao, avaliarRenovacao, lerAdiamento } from "../lib/renovacaoFicha.js";
import { NIVEIS } from "../lib/sugestaoTreino.js";

// Aparece quando a ficha sugerida pelo GymRank já tem 6 a 8 semanas de uso
export default function CartaoRenovarFicha({ fichas, frequencia, hoje }) {
  const { user } = useAuth();
  const [adiadoAte, setAdiadoAte] = useState(() => (user ? lerAdiamento(user.id) : null));
  const r = useMemo(() => avaliarRenovacao({ fichas, frequencia, hoje, adiadoAte }), [fichas, frequencia, hoje, adiadoAte]);
  if (!r || !user) return null;

  const sobe = r.proximoNivel && r.proximoNivel !== r.nivelAtual;
  const params = new URLSearchParams({ renovar: "1" });
  if (r.proximoNivel) params.set("nivel", r.proximoNivel);

  return (
    <section className="cartao relative mt-4 overflow-hidden border border-ok-500/30 p-5" aria-label="Renovar ficha">
      <button onClick={() => setAdiadoAte(adiarRenovacao(user.id, hoje))} aria-label="Lembrar daqui a 2 semanas"
        className="absolute right-2 top-2 grid size-9 place-items-center rounded-lg text-zinc-500 hover:bg-white/5">
        <X className="size-4" />
      </button>
      <p className="flex items-center gap-2 text-sm font-bold text-ok-400"><RefreshCw className="size-4" /> Hora de renovar a ficha</p>
      <p className="mt-1.5 pr-6 text-sm text-zinc-300">
        Sua ficha sugerida tem <strong className="text-white">{r.semanas} semanas</strong> e {r.treinos} treinos. Trocar os exercícios complementares
        agora traz um estímulo novo. Os principais continuam, para você seguir subindo a carga.
        {sobe && <> Pelo seu histórico, dá para passar para o nível <strong className="text-white">{NIVEIS[r.proximoNivel]?.nome.toLowerCase()}</strong>.</>}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Link to={`/sugestao-treino?${params}`} className="btn-primary btn-sm"><RefreshCw className="size-4" /> Ver ficha renovada</Link>
        <button onClick={() => setAdiadoAte(adiarRenovacao(user.id, hoje))} className="btn-ghost btn-sm">Agora não</button>
      </div>
    </section>
  );
}