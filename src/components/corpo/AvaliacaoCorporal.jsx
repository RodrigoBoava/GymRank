import { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, m as motion } from "framer-motion";
import { Activity, Calculator, LineChart as IconeGrafico, Ruler, Target } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../Toast";
import { supabase } from "../../lib/supabase.js";
import { calcularIdade } from "../../lib/calorias.js";
import AbaMedidas from "./AbaMedidas";
import AbaCalcularBF from "./AbaCalcularBF";
import AbaBioimpedancia from "./AbaBioimpedancia";
import AbaMetas from "./AbaMetas";
import AbaEvolucao from "./AbaEvolucao";

const ABAS = [
  { id: "medidas", nome: "Medidas", icone: Ruler },
  { id: "bf", nome: "Calcular BF%", icone: Calculator },
  { id: "bio", nome: "Bioimpedância", icone: Activity },
  { id: "metas", nome: "Metas", icone: Target },
  { id: "evolucao", nome: "Evolução", icone: IconeGrafico },
];

const porData = (a, b) => a.data.localeCompare(b.data);

// Avaliação corporal (Ficha → Corpo): medidas, BF% por métodos antropométricos, bioimpedância, metas e evolução.
// Cada tabela é protegida por RLS: cada usuário só lê e grava as próprias avaliações.
export default function AvaliacaoCorporal({ pesos, onPesoSalvo }) {
  const { user, perfil, recarregarPerfil } = useAuth();
  const { avisar } = useToast();
  const [aba, setAba] = useState("medidas");
  const [medidas, setMedidas] = useState(null);
  const [avaliacoes, setAvaliacoes] = useState(null);
  const [bios, setBios] = useState(null);
  const [dataBF, setDataBF] = useState(null); // data de medidas escolhida para calcular

  useEffect(() => {
    Promise.all([
      supabase.from("medidas_corporais").select("*").order("data"),
      supabase.from("avaliacoes_bf").select("*").order("data"),
      supabase.from("bioimpedancias").select("*").order("data"),
    ]).then(([m, a, b]) => {
      if (m.error || a.error || b.error) avisar("Não foi possível carregar parte da sua avaliação corporal.", "erro");
      setMedidas(m.data ?? []);
      setAvaliacoes(a.data ?? []);
      setBios(b.data ?? []);
    });
  }, [avisar]);

  // Dados do perfil usados para preencher a avaliação
  const base = useMemo(() => ({
    sexo: perfil?.sexo ?? null,
    idade: calcularIdade(perfil?.data_nascimento),
    altura_cm: Number(perfil?.altura_cm) || null,
    peso_kg: Number(perfil?.peso_kg) || null,
  }), [perfil]);

  const substituir = (setter) => (linha) => setter((l) => [...(l ?? []).filter((x) => x.id !== linha.id && !(x.data === linha.data && (x.metodo ?? null) === (linha.metodo ?? null))), linha].sort(porData));
  const remover = (setter) => (id) => setter((l) => l.filter((x) => x.id !== id));

  const aoSalvarMedidas = useCallback(async (linha) => {
    substituir(setMedidas)(linha);
    // O peso da avaliação também entra no histórico de peso (e atualiza o perfil, se for o mais recente)
    if (linha.peso_kg) {
      const { error } = await supabase.from("peso_corporal").upsert({ user_id: user.id, data: linha.data, peso_kg: linha.peso_kg }, { onConflict: "user_id,data" });
      if (!error) onPesoSalvo?.(linha.data, Number(linha.peso_kg));
    }
    // Altura alterada na avaliação atualiza o perfil (usado nas metas de calorias e água)
    if (linha.altura_cm && Number(linha.altura_cm) !== Number(perfil?.altura_cm)) {
      await supabase.from("perfis").update({ altura_cm: linha.altura_cm }).eq("user_id", user.id);
    }
    recarregarPerfil?.();
  }, [user, perfil, onPesoSalvo, recarregarPerfil]);

  const carregando = medidas === null || avaliacoes === null || bios === null;

  return (
    <section className="cartao mt-5 overflow-hidden p-0" aria-label="Avaliação corporal">
      <div className="p-4 pb-0">
        <p className="flex items-center gap-2 text-sm font-bold"><Ruler className="size-4 text-brand-400" /> Avaliação corporal</p>
        <p className="mt-0.5 text-xs text-zinc-500">Medidas, percentual de gordura, bioimpedância, metas e evolução.</p>
      </div>

      <div role="tablist" aria-label="Seções da avaliação corporal" className="mt-3 flex gap-1.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
        {ABAS.map(({ id, nome, icone: Icone }) => (
          <button key={id} role="tab" aria-selected={aba === id} onClick={() => setAba(id)}
            className={`flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-xs font-bold transition ${aba === id ? "border-brand-500 bg-brand-500 text-ink-950" : "border-white/10 text-zinc-300 hover:bg-white/5"}`}>
            <Icone className="size-4" /> {nome}
          </button>
        ))}
      </div>

      <div className="p-4">
        {carregando ? (
          <p className="py-10 text-center text-sm text-zinc-400" role="status">Carregando…</p>
        ) : (
          <AnimatePresence mode="wait">
            <motion.div key={aba} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }} transition={{ duration: 0.18 }}>
              {aba === "medidas" && (
                <AbaMedidas medidas={medidas} base={base} onSalva={aoSalvarMedidas} onApagada={remover(setMedidas)}
                  onCalcular={(d) => { setDataBF(d); setAba("bf"); }} />
              )}
              {aba === "bf" && (
                <AbaCalcularBF medidas={medidas} avaliacoes={avaliacoes} bios={bios} base={base} dataInicial={dataBF}
                  onSalva={substituir(setAvaliacoes)} irPara={setAba} />
              )}
              {aba === "bio" && <AbaBioimpedancia bios={bios} base={base} onSalva={substituir(setBios)} onApagada={remover(setBios)} />}
              {aba === "metas" && <AbaMetas avaliacoes={avaliacoes} bios={bios} sexo={base.sexo} irPara={setAba} />}
              {aba === "evolucao" && (
                <AbaEvolucao medidas={medidas} avaliacoes={avaliacoes} bios={bios} pesos={pesos} onAvaliacaoApagada={remover(setAvaliacoes)} />
              )}
            </motion.div>
          </AnimatePresence>
        )}
      </div>
    </section>
  );
}