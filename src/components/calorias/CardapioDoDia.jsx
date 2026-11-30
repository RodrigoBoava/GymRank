import { useState } from "react";
import { AlertTriangle, Check, ChefHat, ChevronDown, Info, Loader2, RefreshCw, Sparkles, Utensils } from "lucide-react";
import Folha from "../Folha";
import { useAuth } from "../../context/AuthContext";
import { supabase } from "../../lib/supabase.js";
import { MOMENTOS, linhaDaRefeicao, mensagemErroIA, metaMacros, somarItens } from "../../lib/refeicoes.js";
import {
  PREFERENCIAS, guardarCardapio, guardarPreferencias, lerCardapio, lerPreferencias, metasDoCardapio, totalDosItens,
} from "../../lib/cardapio.js";

const fmt = (n) => String(Math.round(Number(n) * 10) / 10).replace(".", ",");
const nomeDoMomento = (id) => MOMENTOS.find((m) => m.id === id) ?? { nome: id, emoji: "🍽️" };
const CONDICOES_ALIMENTARES = ["diabetes", "cardiaco", "outra"];

const AVISOS = {
  "gordura-passou": "A gordura de hoje já passou da meta: o resto do dia vem com pouca gordura.",
  "carbo-passou": "O carboidrato de hoje já passou da meta: o resto do dia vem com pouco carboidrato.",
};

async function pedirCardapio(corpo) {
  const { data, error } = await supabase.functions.invoke("sugerir-cardapio", { body: corpo });
  if (error) {
    let info = {};
    try { info = await error.context?.json(); } catch { /* resposta sem JSON */ }
    throw new Error(info.erro === "LIMITE_DIARIO" || info.erro === "COTA_GEMINI" ? info.mensagem : mensagemErroIA(info.erro, info.mensagem ?? "Não foi possível montar o cardápio agora. Tente de novo."));
  }
  return data;
}

function Preferencias({ prefs, onMudar }) {
  const alternar = (id) => onMudar({ ...prefs, lista: prefs.lista.includes(id) ? prefs.lista.filter((p) => p !== id) : [...prefs.lista, id] });
  const marcadas = prefs.lista.length + (prefs.evitar.trim() ? 1 : 0);
  return (
    <details className="rounded-xl border border-white/10 bg-ink-950/40 [&_summary::-webkit-details-marker]:hidden">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 px-3 text-sm font-semibold">
        <span>Preferências {marcadas > 0 && <span className="ml-1 rounded-full bg-brand-500/15 px-2 py-0.5 text-xs text-brand-400">{marcadas}</span>}</span>
        <ChevronDown className="size-4 text-zinc-400" />
      </summary>
      <div className="space-y-3 border-t border-white/5 p-3">
        <div className="flex flex-wrap gap-2">
          {PREFERENCIAS.map((p) => (
            <button key={p.id} type="button" onClick={() => alternar(p.id)} aria-pressed={prefs.lista.includes(p.id)}
              className={`min-h-9 rounded-full border px-3 text-xs font-semibold ${prefs.lista.includes(p.id) ? "border-brand-500 bg-brand-500/15 text-brand-400" : "border-white/10 text-zinc-300"}`}>
              {p.nome}
            </button>
          ))}
        </div>
        <label className="block text-xs font-medium text-zinc-400">
          Não como ou não gosto de
          <input value={prefs.evitar} onChange={(e) => onMudar({ ...prefs, evitar: e.target.value.slice(0, 120) })} placeholder="Ex.: peixe, brócolis, leite"
            className="mt-1 min-h-11 w-full rounded-xl border border-white/10 bg-ink-900 px-3 text-base text-white outline-none placeholder:text-zinc-600 focus:border-brand-500" />
        </label>
      </div>
    </details>
  );
}

function CartaoRefeicao({ refeicao, meta, salva, ocupado, onTrocar, onComi }) {
  const m = nomeDoMomento(refeicao.momento);
  const t = totalDosItens(refeicao.itens);
  return (
    <li className="rounded-2xl border border-white/10 bg-ink-950/50 p-4">
      <p className="flex items-center justify-between gap-2 text-xs font-semibold uppercase tracking-wide text-zinc-400">
        <span>{m.emoji} {m.nome}</span>
        <span className="normal-case tracking-normal">{meta ? `meta ~${meta.kcal} kcal` : ""}</span>
      </p>
      <h3 className="mt-1 text-lg font-bold leading-tight">{refeicao.titulo}</h3>
      <p className="mt-0.5 text-xs text-zinc-400">
        <strong className="text-white">{Math.round(t.kcal)} kcal</strong> · P {fmt(t.proteina_g)} g · C {fmt(t.carbo_g)} g · G {fmt(t.gordura_g)} g
      </p>
      <ul className="mt-3 space-y-1.5">
        {refeicao.itens.map((i, k) => (
          <li key={k} className="flex items-start justify-between gap-3 text-sm">
            <span className="min-w-0"><span className="font-medium">{i.nome}</span> <span className="text-zinc-400">· {i.porcao}{i.gramas ? ` (${Math.round(i.gramas)} g)` : ""}</span></span>
            <span className="shrink-0 tabular-nums text-zinc-400">{Math.round(i.kcal)}</span>
          </li>
        ))}
      </ul>
      {refeicao.preparo && <p className="mt-3 rounded-lg bg-white/5 px-3 py-2 text-xs leading-relaxed text-zinc-300"><Utensils className="mr-1 inline size-3.5 text-zinc-400" />{refeicao.preparo}</p>}
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button type="button" onClick={onTrocar} disabled={!!ocupado || salva} className="btn-ghost btn-sm disabled:opacity-50">
          {ocupado === `trocar-${refeicao.momento}` ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />} Trocar
        </button>
        <button type="button" onClick={onComi} disabled={!!ocupado || salva}
          className={`btn-sm ${salva ? "btn-ghost border-ok-500/40! text-ok-400!" : "btn-primary"} disabled:opacity-100`}>
          {ocupado === `salvar-${refeicao.momento}` ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />} {salva ? "No diário" : "Comi isso"}
        </button>
      </div>
    </li>
  );
}

// Folha "Sugerir alimentação do dia": metas por refeição (calculadas no app) + pratos montados pela IA
export default function CardapioDoDia({ aberta, onFechar, meta, peso, data, refeicoes, onSalva }) {
  const { user, perfil } = useAuth();
  const [prefs, setPrefs] = useState(lerPreferencias);
  const [cardapio, setCardapio] = useState(() => lerCardapio(user.id, data)); // { refeicoes, metas, dica, salvas: [] }
  const temRegistro = (refeicoes ?? []).length > 0;
  const [considerar, setConsiderar] = useState(true);
  const [ocupado, setOcupado] = useState(null); // "montar" | "trocar-<momento>" | "salvar-<momento>"
  const [erro, setErro] = useState("");
  const [restantes, setRestantes] = useState(null);

  const macros = metaMacros(meta, peso);
  const consumido = somarItens(refeicoes ?? []);
  const feitas = [...new Set((refeicoes ?? []).map((r) => r.momento))];
  const plano = metasDoCardapio({ meta, macros, consumido, feitas, considerar: considerar && temRegistro });
  const condicaoAlimentar = (perfil?.condicoes ?? []).some((c) => CONDICOES_ALIMENTARES.includes(c));

  function atualizar(novo) {
    setCardapio(novo);
    guardarCardapio(user.id, data, novo);
  }
  function mudarPrefs(p) {
    setPrefs(p);
    guardarPreferencias(p);
  }

  async function montar() {
    setErro("");
    setOcupado("montar");
    try {
      const r = await pedirCardapio({ refeicoes: plano.refeicoes, preferencias: prefs.lista, evitar: prefs.evitar, objetivo: perfil?.objetivo,
        trocar: cardapio?.refeicoes?.map((x) => x.titulo) ?? [] });
      setRestantes(r.restantes);
      atualizar({ refeicoes: r.refeicoes, metas: plano.refeicoes, dica: r.dica, salvas: [], avisos: plano.avisos });
    } catch (e) {
      setErro(e.message);
    } finally {
      setOcupado(null);
    }
  }

  async function trocar(refeicao) {
    const alvo = cardapio.metas?.find((x) => x.momento === refeicao.momento);
    if (!alvo) return;
    setErro("");
    setOcupado(`trocar-${refeicao.momento}`);
    try {
      const r = await pedirCardapio({ refeicoes: [alvo], preferencias: prefs.lista, evitar: prefs.evitar, objetivo: perfil?.objetivo,
        trocar: [refeicao.titulo, ...cardapio.refeicoes.filter((x) => x.momento !== refeicao.momento).map((x) => x.titulo)] });
      setRestantes(r.restantes);
      const nova = r.refeicoes[0];
      if (nova) atualizar({ ...cardapio, refeicoes: cardapio.refeicoes.map((x) => (x.momento === refeicao.momento ? nova : x)) });
    } catch (e) {
      setErro(e.message);
    } finally {
      setOcupado(null);
    }
  }

  async function comi(refeicao) {
    setErro("");
    const { linha, erro: e } = linhaDaRefeicao({ userId: user.id, data, momento: refeicao.momento, descricao: refeicao.titulo, itens: refeicao.itens, origem: "ia" });
    if (e) return setErro(e);
    setOcupado(`salvar-${refeicao.momento}`);
    const { data: salva, error } = await supabase.from("refeicoes").insert(linha).select().single();
    setOcupado(null);
    if (error) return setErro("Não foi possível salvar no diário. Verifique sua conexão.");
    atualizar({ ...cardapio, salvas: [...(cardapio.salvas ?? []), refeicao.momento] });
    onSalva(salva);
  }

  const semMeta = plano.avisos.includes("sem-meta");
  const pronto = plano.refeicoes.length > 0;

  return (
    <Folha aberta={aberta} onFechar={onFechar} titulo="Cardápio do dia" largura="max-w-lg">
      {semMeta ? (
        <p className="text-sm text-zinc-300">Preencha sexo, nascimento, peso e altura em Meus dados para o app calcular sua meta de calorias e montar o cardápio.</p>
      ) : (
        <div className="space-y-4">
          {/* Quanto falta */}
          <div className="rounded-2xl bg-white/5 p-4">
            <p className="text-xs text-zinc-400">{considerar && temRegistro ? "Falta para hoje" : "Meta do dia"}</p>
            <p className="font-display text-3xl font-extrabold text-white">
              {Math.max(0, Math.round(plano.restante?.kcal ?? meta))} <span className="text-base font-semibold text-zinc-400">kcal</span>
            </p>
            {plano.restante && (
              <p className="mt-0.5 text-xs text-zinc-400">
                Proteína {Math.max(0, Math.round(plano.restante.proteina_g))} g · Carbo {Math.max(0, Math.round(plano.restante.carbo_g))} g · Gordura {Math.max(0, Math.round(plano.restante.gordura_g))} g
              </p>
            )}
            {temRegistro && (
              <label className="mt-3 flex cursor-pointer items-center gap-2 text-sm text-zinc-300">
                <input type="checkbox" checked={considerar} onChange={(e) => setConsiderar(e.target.checked)} className="size-4 accent-brand-500" />
                Considerar o que já comi ({Math.round(consumido.kcal)} kcal)
              </label>
            )}
          </div>

          {plano.avisos.includes("meta-batida") && (
            <p className="flex gap-2 rounded-xl border border-ok-500/30 bg-ok-500/10 p-3 text-sm text-ok-400">
              <Check className="mt-0.5 size-4 shrink-0" /> Você já está na meta de hoje. Se bater fome, prefira frutas, salada ou um iogurte natural.
            </p>
          )}
          {plano.avisos.includes("todas-feitas") && (
            <p className="flex gap-2 rounded-xl bg-white/5 p-3 text-sm text-zinc-300">
              <Info className="mt-0.5 size-4 shrink-0" /> Café, almoço, lanche e jantar já estão no diário. Desmarque "considerar o que já comi" para ver um cardápio completo.
            </p>
          )}
          {pronto && plano.avisos.filter((a) => AVISOS[a]).map((a) => (
            <p key={a} className="flex gap-2 rounded-xl bg-brand-500/10 p-3 text-xs text-zinc-300"><Info className="mt-0.5 size-4 shrink-0 text-brand-400" />{AVISOS[a]}</p>
          ))}
          {condicaoAlimentar && (
            <p className="flex gap-2 rounded-xl border border-yellow-400/30 bg-yellow-400/10 p-3 text-xs text-zinc-200">
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-yellow-400" />
              Você informou uma condição de saúde. Use o cardápio só como ideia e confirme com seu médico ou nutricionista.
            </p>
          )}

          <Preferencias prefs={prefs} onMudar={mudarPrefs} />

          {pronto && (
            <button type="button" onClick={montar} disabled={!!ocupado} className="btn-primary w-full">
              {ocupado === "montar" ? <Loader2 className="size-5 animate-spin" /> : cardapio ? <RefreshCw className="size-5" /> : <Sparkles className="size-5" />}
              {ocupado === "montar" ? "Montando seu cardápio…" : cardapio ? "Montar outro cardápio" : `Montar ${plano.refeicoes.length === 4 ? "o cardápio do dia" : plano.refeicoes.length === 1 ? "a próxima refeição" : `as próximas ${plano.refeicoes.length} refeições`}`}
            </button>
          )}
          {erro && <p role="alert" className="text-sm text-red-300">{erro}</p>}

          {cardapio?.refeicoes?.length > 0 && (
            <>
              <ul className="space-y-3">
                {cardapio.refeicoes.map((r) => (
                  <CartaoRefeicao key={r.momento} refeicao={r} meta={cardapio.metas?.find((x) => x.momento === r.momento)}
                    salva={(cardapio.salvas ?? []).includes(r.momento)} ocupado={ocupado}
                    onTrocar={() => trocar(r)} onComi={() => comi(r)} />
                ))}
              </ul>
              {(() => {
                const t = totalDosItens(cardapio.refeicoes.flatMap((r) => r.itens));
                return (
                  <p className="rounded-xl bg-white/5 px-3 py-2 text-xs text-zinc-300">
                    Total do cardápio: <strong className="text-white">{Math.round(t.kcal)} kcal</strong> · P {Math.round(t.proteina_g)} g · C {Math.round(t.carbo_g)} g · G {Math.round(t.gordura_g)} g
                  </p>
                );
              })()}
              {cardapio.dica && <p className="flex gap-2 text-sm text-zinc-300"><ChefHat className="mt-0.5 size-4 shrink-0 text-brand-400" />{cardapio.dica}</p>}
            </>
          )}

          <p className="text-xs text-zinc-500">
            Sugestão automática feita por IA, com valores aproximados. Não substitui a orientação de um nutricionista.
            {restantes != null && ` Sugestões restantes hoje: ${restantes}.`}
          </p>
        </div>
      )}
    </Folha>
  );
}
