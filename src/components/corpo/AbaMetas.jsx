import { useMemo, useState } from "react";
import { m as motion } from "framer-motion";
import { AlertTriangle, Calculator, CheckCircle2, Info, Target } from "lucide-react";
import { formatarData } from "../../lib/datas.js";
import { METODOS, metasPadrao, resultadosDisponiveis, simularMeta, fmt } from "../../lib/composicaoCorporal.js";

function CartaoMeta({ m, i }) {
  return (
    <motion.li initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }}
      className={`rounded-xl border p-3 ${m.atingida ? "border-ok-500/30 bg-ok-500/5" : "border-white/10 bg-white/5"}`}>
      <div className="flex items-center justify-between">
        <p className="font-display text-3xl font-extrabold">{fmt(m.alvo)}<span className="text-lg">%</span></p>
        {m.atingida
          ? <span className="flex items-center gap-1 text-xs font-bold text-ok-400"><CheckCircle2 className="size-4" /> Já atingida</span>
          : <span className="text-xs text-zinc-500">de gordura</span>}
      </div>
      {m.atingida ? (
        <p className="mt-2 text-sm text-zinc-300">Pela estimativa, você já está em {fmt(m.alvo)}% ou menos.</p>
      ) : (
        <dl className="mt-2 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-lg bg-ink-900/60 p-2">
            <dt className="text-[10px] text-zinc-400">Peso estimado</dt>
            <dd className="font-display text-xl font-extrabold text-azul-300">{fmt(m.peso_alvo)}<span className="text-[10px] font-normal text-zinc-500"> kg</span></dd>
          </div>
          <div className="rounded-lg bg-ink-900/60 p-2">
            <dt className="text-[10px] text-zinc-400">Gordura a perder</dt>
            <dd className="font-display text-xl font-extrabold text-brand-400">{fmt(m.gordura_a_perder)}<span className="text-[10px] font-normal text-zinc-500"> kg</span></dd>
          </div>
          <div className="rounded-lg bg-ink-900/60 p-2">
            <dt className="text-[10px] text-zinc-400">Diferença de peso</dt>
            <dd className="font-display text-xl font-extrabold">−{fmt(m.diferenca)}<span className="text-[10px] font-normal text-zinc-500"> kg</span></dd>
          </div>
        </dl>
      )}
      {m.abaixoDoSeguro && (
        <p className="mt-2 flex gap-1.5 text-xs text-brand-300"><AlertTriangle className="size-4 shrink-0" /> Abaixo da faixa de gordura essencial: não é recomendado manter sem acompanhamento profissional.</p>
      )}
    </motion.li>
  );
}

// Quanto seria preciso perder para chegar a cada % de gordura, preservando toda a massa magra atual
export default function AbaMetas({ avaliacoes, bios, sexo, irPara }) {
  const fontes = useMemo(() => resultadosDisponiveis(avaliacoes, bios), [avaliacoes, bios]);
  const [fonteId, setFonteId] = useState(fontes[0] ? `${fontes[0].fonte}-${fontes[0].data}` : null);
  const [personalizada, setPersonalizada] = useState("");
  const fonte = fontes.find((f) => `${f.fonte}-${f.data}` === fonteId) ?? fontes[0];

  if (!fonte) {
    return (
      <div className="space-y-3 text-center">
        <Target className="mx-auto size-10 text-zinc-600" />
        <p className="text-sm text-zinc-400">Para simular metas, salve um cálculo de BF% ou registre uma bioimpedância com peso e gordura.</p>
        <div className="flex flex-wrap justify-center gap-2">
          <button onClick={() => irPara("bf")} className="btn-primary btn-sm"><Calculator className="size-4" /> Calcular BF%</button>
          <button onClick={() => irPara("bio")} className="btn-ghost btn-sm">Registrar bioimpedância</button>
        </div>
      </div>
    );
  }

  const alvos = metasPadrao(sexo);
  const extra = Number(String(personalizada).replace(",", "."));
  const lista = [...alvos, ...(extra >= 3 && extra <= 50 && !alvos.includes(extra) ? [extra] : [])]
    .map((alvo) => simularMeta({ peso_kg: fonte.peso_kg, gordura_pct: fonte.gordura_pct, alvo_pct: alvo, sexo }))
    .filter(Boolean);

  return (
    <div className="space-y-4">
      <label className="flex flex-col gap-1 text-xs font-medium text-zinc-400">
        Ponto de partida
        <select value={`${fonte.fonte}-${fonte.data}`} onChange={(e) => setFonteId(e.target.value)}
          className="min-h-11 rounded-xl border border-white/10 bg-ink-900 px-3 text-base text-white outline-none focus:border-brand-500">
          {fontes.map((f) => (
            <option key={`${f.fonte}-${f.data}`} value={`${f.fonte}-${f.data}`}>
              {METODOS[f.fonte].nome} · {formatarData(f.data)} · {fmt(f.gordura_pct)}% · {fmt(f.peso_kg, 2)} kg
            </option>
          ))}
        </select>
      </label>

      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="rounded-xl bg-white/5 p-2.5"><p className="text-[11px] text-zinc-400">Peso atual</p><p className="font-display text-xl font-extrabold">{fmt(fonte.peso_kg, 2)} kg</p></div>
        <div className="rounded-xl bg-white/5 p-2.5"><p className="text-[11px] text-zinc-400">Gordura atual</p><p className="font-display text-xl font-extrabold text-brand-400">{fmt(fonte.gordura_pct)}%</p></div>
        <div className="rounded-xl bg-white/5 p-2.5"><p className="text-[11px] text-zinc-400">Massa magra</p><p className="font-display text-xl font-extrabold text-azul-300">{fmt(fonte.peso_kg * (1 - fonte.gordura_pct / 100))} kg</p></div>
      </div>

      <ul className="space-y-2">
        {lista.map((m, i) => <CartaoMeta key={m.alvo} m={m} i={i} />)}
      </ul>

      <label className="flex items-center gap-2 text-sm text-zinc-300">
        Outra meta:
        <input inputMode="decimal" value={personalizada} onChange={(e) => setPersonalizada(e.target.value)} placeholder="ex.: 18"
          className="min-h-10 w-20 rounded-lg border border-white/10 bg-ink-900 px-2 text-center text-base text-white outline-none focus:border-brand-500" />
        %
      </label>

      {sexo === "feminino" && (
        <p className="text-xs text-zinc-500">Para mulheres, as metas padrão são 25%, 22% e 20%: abaixo de 14% fica a faixa de gordura essencial, que traz riscos hormonais e à saúde.</p>
      )}
      <p className="flex gap-2 rounded-lg border border-yellow-400/20 bg-yellow-400/5 p-2.5 text-xs text-zinc-300">
        <Info className="size-4 shrink-0 text-yellow-400" />
        Projeção, não previsão garantida: considera que toda a sua massa magra atual será preservada, o que depende de treino de força, proteína e um déficit moderado. Parte da perda real pode ser de massa magra.
      </p>
    </div>
  );
}