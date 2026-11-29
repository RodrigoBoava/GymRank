import { useState } from "react";
import { Link } from "react-router-dom";
import { Check, Dumbbell, HeartPulse, Loader2, Sparkles } from "lucide-react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../context/AuthContext";
import { CONDICOES, PASSOS } from "../data/questionario";

// Respostas do questionário que a pessoa pode mudar a qualquer momento.
// Mudar aqui NÃO altera as fichas já criadas: só a próxima sugestão de treino.
const opcoesDe = (id) => PASSOS.find((p) => p.id === id)?.opcoes ?? [];
const DIAS = [1, 2, 3, 4, 5, 6, 7];

function Grupo({ titulo, opcoes, valor, onChange, colunas = "grid-cols-2" }) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-medium text-zinc-300">{titulo}</legend>
      <div className={`grid gap-2 ${colunas}`}>
        {opcoes.map((o) => (
          <button
            key={String(o.valor)} type="button" aria-pressed={valor === o.valor} onClick={() => onChange(o.valor)}
            className={`min-h-11 rounded-xl border px-3 py-2 text-left text-sm font-semibold leading-tight transition ${
              valor === o.valor ? "border-brand-500 bg-brand-500 text-ink-950" : "border-white/10 bg-ink-900 text-zinc-300 hover:border-zinc-600"
            }`}
          >
            {o.titulo}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

const doPerfil = (perfil) => ({
  meta_principal: perfil.meta_principal ?? null,
  experiencia: perfil.experiencia ?? null,
  tipo_academia: perfil.tipo_academia ?? null,
  dias_treino_semana: perfil.dias_treino_semana ?? null,
  musculo_prioritario: perfil.musculo_prioritario ?? "equilibrado",
  cardio: perfil.cardio ?? null,
  condicoes: perfil.condicoes ?? [],
  condicoes_obs: perfil.condicoes_obs ?? "",
  consentimento: Boolean(perfil.consentimento_saude_em),
});

export default function PreferenciasTreino() {
  const { user, perfil, recarregarPerfil } = useAuth();
  // Edições do usuário; enquanto não edita, o formulário mostra o que está no perfil
  const [editado, setEditado] = useState(null);
  const [salvando, setSalvando] = useState(false);
  const [salvo, setSalvo] = useState(false);
  const [erro, setErro] = useState("");
  const form = editado ?? (perfil ? doPerfil(perfil) : null);

  if (!form) return null;

  const alterar = (campo) => (valor) => {
    setEditado((f) => ({ ...(f ?? form), [campo]: valor }));
    setSalvo(false);
  };
  const alternarCondicao = (id) =>
    alterar("condicoes")(form.condicoes.includes(id) ? form.condicoes.filter((c) => c !== id) : [...form.condicoes, id]);

  const temCondicao = form.condicoes.length > 0 || form.condicoes_obs.trim().length > 0;

  async function salvar(e) {
    e.preventDefault();
    setErro("");
    if (temCondicao && !form.consentimento) {
      return setErro("Para guardar informações de saúde, marque a autorização abaixo.");
    }
    setSalvando(true);
    const { error } = await supabase
      .from("perfis")
      .update({
        meta_principal: form.meta_principal,
        experiencia: form.experiencia,
        tipo_academia: form.tipo_academia,
        dias_treino_semana: form.dias_treino_semana,
        musculo_prioritario: form.musculo_prioritario,
        cardio: form.cardio,
        condicoes: temCondicao ? form.condicoes : [],
        condicoes_obs: temCondicao && form.condicoes_obs.trim() ? form.condicoes_obs.trim().slice(0, 300) : null,
        // Mantém a data da autorização original; registra agora se é a primeira vez
        consentimento_saude_em: temCondicao ? perfil.consentimento_saude_em ?? new Date().toISOString() : null,
        atualizado_em: new Date().toISOString(),
      })
      .eq("user_id", user.id);
    setSalvando(false);
    if (error) return setErro("Não foi possível salvar. Tente novamente.");
    await recarregarPerfil?.();
    setSalvo(true);
  }

  return (
    <form id="preferencias" onSubmit={salvar} className="scroll-mt-24 space-y-5 rounded-2xl border border-white/10 bg-ink-900/60 p-6" aria-labelledby="titulo-preferencias">
      <div>
        <h2 id="titulo-preferencias" className="flex items-center gap-2 font-display text-2xl font-extrabold uppercase tracking-wide">
          <Dumbbell className="size-5 text-brand-400" /> Meu treino
        </h2>
        <p className="mt-1 text-sm text-zinc-400">
          Evoluiu de nível, mudou de academia ou teve uma lesão? Atualize aqui. Essas respostas são usadas na sugestão de treino.
        </p>
      </div>

      <Grupo titulo="Objetivo do treino" valor={form.meta_principal} onChange={alterar("meta_principal")} opcoes={opcoesDe("meta")} />
      <Grupo titulo="Experiência com treino" valor={form.experiencia} onChange={alterar("experiencia")} opcoes={opcoesDe("experiencia")} />
      <Grupo
        titulo="Dias de treino por semana" valor={form.dias_treino_semana} onChange={alterar("dias_treino_semana")} colunas="grid-cols-7"
        opcoes={DIAS.map((n) => ({ valor: n, titulo: String(n) }))}
      />
      <Grupo titulo="Academia" valor={form.tipo_academia} onChange={alterar("tipo_academia")} opcoes={opcoesDe("academia")} />
      <Grupo titulo="Músculo prioritário" valor={form.musculo_prioritario} onChange={alterar("musculo_prioritario")} opcoes={opcoesDe("musculo")} colunas="grid-cols-2 sm:grid-cols-4" />
      <Grupo titulo="Cardio" valor={form.cardio} onChange={alterar("cardio")} opcoes={opcoesDe("cardio")} />

      <fieldset>
        <legend className="mb-1.5 flex items-center gap-2 text-sm font-medium text-zinc-300">
          <HeartPulse className="size-4 text-brand-400" /> Lesões, dores ou condições de saúde
        </legend>
        <div className="flex flex-wrap gap-2">
          {CONDICOES.map((c) => (
            <button
              key={c.id} type="button" aria-pressed={form.condicoes.includes(c.id)} onClick={() => alternarCondicao(c.id)}
              className={`min-h-10 rounded-full border px-3.5 text-sm font-semibold transition ${
                form.condicoes.includes(c.id) ? "border-brand-500 bg-brand-500/15 text-brand-400" : "border-white/10 text-zinc-300 hover:border-zinc-600"
              }`}
            >
              {form.condicoes.includes(c.id) && <Check className="mr-1 inline size-4" />}{c.nome}
            </button>
          ))}
        </div>
        <label htmlFor="condicoes-obs" className="sr-only">Detalhes da condição</label>
        <textarea
          id="condicoes-obs" rows={2} maxLength={300} value={form.condicoes_obs} onChange={(e) => alterar("condicoes_obs")(e.target.value)}
          placeholder="Detalhes (opcional): ex. cirurgia no joelho direito em 2024"
          className="mt-2 w-full rounded-xl border border-white/10 bg-ink-900 px-3 py-2.5 text-sm text-white outline-none placeholder:text-zinc-600 focus:border-brand-500"
        />
        {temCondicao && (
          <label className="mt-2 flex items-start gap-2 text-xs text-zinc-400">
            <input type="checkbox" checked={form.consentimento} onChange={(e) => alterar("consentimento")(e.target.checked)} className="mt-0.5 size-4 accent-orange-500" />
            Autorizo o GymRank a guardar essas informações de saúde para adaptar minhas sugestões de treino. Posso apagá-las quando quiser.
          </label>
        )}
        <p className="mt-2 text-xs text-zinc-500">Nenhuma condição marcada? Desmarque tudo e salve para apagar os dados de saúde.</p>
      </fieldset>

      {erro && <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">{erro}</p>}
      {salvo && (
        <div role="status" className="rounded-xl border border-ok-500/30 bg-ok-500/10 p-3 text-sm text-zinc-200">
          <p className="font-semibold text-ok-400">Preferências salvas!</p>
          <p className="mt-0.5">Suas fichas atuais continuam iguais. Quer uma ficha nova com esses dados?</p>
          <Link to="/sugestao-treino" className="btn-ghost btn-sm mt-2"><Sparkles className="size-4 text-ok-400" /> Gerar nova sugestão</Link>
        </div>
      )}

      <button type="submit" disabled={salvando} className="btn-primary w-full disabled:opacity-60">
        {salvando && <Loader2 className="size-5 animate-spin" />}
        {salvando ? "Salvando..." : "Salvar preferências"}
      </button>
    </form>
  );
}