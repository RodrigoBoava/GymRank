import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { AlertCircle, ArrowDown, ArrowUp, CheckCircle2, Droplets, Dumbbell, Info, Layers, Shield, Trophy, Weight } from "lucide-react";
import { formatarData, fromISO } from "../../lib/datas.js";
import { formatarVolume } from "../../lib/volume.js";
import { nomeDoGrupo, resumoSemanal } from "../../lib/resumos.js";
import { ligaDe } from "../../lib/ranking.js";

const ICONE_DESTAQUE = { ok: CheckCircle2, info: Info, alerta: AlertCircle };
const COR_DESTAQUE = { ok: "text-ok-400", info: "text-azul-300", alerta: "text-brand-400" };

function Item({ icone: Icone, rotulo, valor, extra, cor = "text-white" }) {
  return (
    <div className="rounded-xl bg-white/5 p-3">
      <p className="flex items-center gap-1.5 text-xs text-zinc-400"><Icone className="size-3.5" /> {rotulo}</p>
      <p className={`mt-0.5 font-display text-2xl font-extrabold leading-tight ${cor}`}>{valor}</p>
      {extra}
    </div>
  );
}

function Variacao({ v }) {
  if (v == null) return null;
  const Icone = v >= 0 ? ArrowUp : ArrowDown;
  return (
    <p className={`flex items-center gap-0.5 text-[11px] font-semibold ${v >= 0 ? "text-ok-400" : "text-zinc-400"}`}>
      <Icone className="size-3" /> {Math.abs(v)}%
    </p>
  );
}

export default function ResumoSemanal({ registros, recordes, eventos, frequencia, hoje, metaTreinos, pontosTotal }) {
  // No domingo a semana acabou de começar: abre mostrando a semana que terminou
  const [qual, setQual] = useState(() => (fromISO(hoje).getDay() === 0 ? "anterior" : "atual"));
  const r = useMemo(
    () => resumoSemanal({ registros, recordes, eventos, frequencia, hoje, qual, metaTreinos }),
    [registros, recordes, eventos, frequencia, hoje, qual, metaTreinos]
  );
  const { liga } = ligaDe(pontosTotal);
  const maxGrupo = r.grupos[0]?.series ?? 1;

  return (
    <section className="cartao mt-4 p-5" aria-label="Resumo da semana">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide">Sua semana</h2>
        <div role="tablist" className="flex rounded-full bg-white/5 p-1 text-xs font-bold">
          {[["atual", "Esta"], ["anterior", "Passada"]].map(([id, nome]) => (
            <button key={id} role="tab" aria-selected={qual === id} onClick={() => setQual(id)}
              className={`min-h-8 rounded-full px-3 ${qual === id ? "bg-brand-500 text-ink-950" : "text-zinc-400"}`}>
              {nome}
            </button>
          ))}
        </div>
      </div>
      <p className="mt-0.5 text-xs text-zinc-500">{formatarData(r.ini)} a {formatarData(r.fim)}</p>

      {r.vazio ? (
        <p className="mt-4 text-sm text-zinc-400">
          {qual === "atual" ? "Nada registrado ainda nesta semana. O primeiro treino já conta pontos!" : "Nenhum treino ou meta de água registrados na semana passada."}
        </p>
      ) : (
        <>
          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Item icone={Dumbbell} rotulo="Treinos" valor={metaTreinos ? `${r.treinos}/${metaTreinos}` : r.treinos}
              cor={metaTreinos && r.treinos >= metaTreinos ? "text-ok-400" : "text-white"} />
            <Item icone={Weight} rotulo="Volume" valor={r.volume ? formatarVolume(r.volume) : "–"} cor="text-brand-400" extra={<Variacao v={r.variacaoVolume} />} />
            <Item icone={Layers} rotulo="Séries" valor={r.series} cor="text-azul-300" />
            <Item icone={Droplets} rotulo="Meta de água" valor={`${r.diasAgua}/${r.dias} d`} cor="text-azul-300" />
          </div>

          {r.destaques.length > 0 && (
            <ul className="mt-4 space-y-1.5">
              {r.destaques.map((d) => {
                const Icone = ICONE_DESTAQUE[d.tipo];
                return (
                  <li key={d.texto} className="flex items-start gap-2 text-sm text-zinc-300">
                    <Icone className={`mt-0.5 size-4 shrink-0 ${COR_DESTAQUE[d.tipo]}`} /> {d.texto}
                  </li>
                );
              })}
            </ul>
          )}

          {r.grupos.length > 0 && (
            <div className="mt-4">
              <p className="text-xs font-semibold text-zinc-400">Séries por músculo</p>
              <ul className="mt-2 space-y-1.5">
                {r.grupos.slice(0, 5).map((g) => (
                  <li key={g.grupo} className="flex items-center gap-2 text-xs">
                    <span className="w-16 shrink-0 text-zinc-300">{nomeDoGrupo(g.grupo)}</span>
                    <span className="h-2 flex-1 overflow-hidden rounded-full bg-white/5">
                      <span className="block h-full rounded-full bg-brand-500" style={{ width: `${(g.series / maxGrupo) * 100}%` }} />
                    </span>
                    <span className="w-6 text-right font-bold">{g.series}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}

      <Link to="/ranking" className="mt-4 flex items-center justify-between gap-2 rounded-xl p-3 text-sm" style={{ background: `${liga.cor}14` }}>
        <span className="flex items-center gap-1.5 font-bold" style={{ color: liga.cor }}>
          <Shield className="size-4" fill="currentColor" fillOpacity={0.3} /> Liga {liga.nome}
        </span>
        <span className="flex items-center gap-3 text-zinc-300">
          {r.recordes > 0 && <span className="flex items-center gap-1"><Trophy className="size-3.5 text-brand-400" />{r.recordes}</span>}
          <strong className="text-white">+{r.pontos} pts</strong>
        </span>
      </Link>
    </section>
  );
}