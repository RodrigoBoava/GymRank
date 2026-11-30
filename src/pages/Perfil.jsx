import { useEffect, useMemo, useState } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { User, CalendarDays, Scale, Ruler, Flame, Activity, Target, Loader2 } from "lucide-react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../context/AuthContext";
import Campo from "../components/Campo";
import PrivacidadeDados from "../components/PrivacidadeDados";
import PreferenciasTreino from "../components/PreferenciasTreino";
import { hojeISO } from "../lib/datas";
import { num } from "../lib/cargas.js";
import {
  NIVEIS, OBJETIVOS, MET_FORCA, metDoCardio,
  calcularIdade, calcularTMB, calcularGastoDiario, calcularMeta, kcalAtivas,
} from "../lib/calorias";
import CarregandoTela from "../components/CarregandoTela";
import LembretesCelular from "../components/LembretesCelular";
import SegurancaConta from "../components/SegurancaConta";

const vazio = {
  nome: "", sexo: "", data_nascimento: "", peso_kg: "", altura_cm: "",
  nivel_atividade: "moderado", objetivo: "manter",
};

function Opcoes({ rotulo, valor, onChange, opcoes }) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-medium text-zinc-300">{rotulo}</legend>
      <div className="flex gap-2">
        {opcoes.map((o) => (
          <button
            type="button" key={o.id} onClick={() => onChange(o.id)} aria-pressed={valor === o.id}
            className={`flex-1 rounded-xl border px-3 py-2.5 text-sm font-semibold transition ${
              valor === o.id
                ? "border-brand-500 bg-brand-500 text-ink-950"
                : "border-white/10 bg-ink-900 text-zinc-300 hover:border-zinc-600"
            }`}
          >
            {o.nome}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

function Metrica({ icone: Icone, titulo, valor, texto }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-ink-900 p-5">
      <div className="flex items-center gap-2 text-sm text-zinc-400">
        <Icone className="size-5 text-brand-400" /> {titulo}
      </div>
      <p className="mt-2 text-4xl font-extrabold text-brand-400">
        {valor} <span className="text-base font-medium text-zinc-400">kcal/dia</span>
      </p>
      <p className="mt-2 text-sm text-zinc-500">{texto}</p>
    </div>
  );
}

export default function Perfil() {
  const { user, carregando: autenticando, recarregarPerfil } = useAuth();
  const [form, setForm] = useState(vazio);
  const [carregando, setCarregando] = useState(true);
  const { hash } = useLocation();

  // Atalhos do menu (/perfil#lembretes, #seguranca, #privacidade...): rola até a seção.
  // O quadro seguinte garante que isso aconteça depois do "volta ao topo" da troca de página.
  useEffect(() => {
    if (carregando || !hash) return;
    const id = requestAnimationFrame(() => document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: "smooth", block: "start" }));
    return () => cancelAnimationFrame(id);
  }, [hash, carregando]);
  const [salvando, setSalvando] = useState(false);
  const [salvo, setSalvo] = useState(false);
  const [erro, setErro] = useState("");

  const alterar = (campo) => (valor) => {
    setForm((f) => ({ ...f, [campo]: valor }));
    setSalvo(false);
  };
  const aoDigitar = (campo) => (e) => alterar(campo)(e.target.value);

  useEffect(() => {
    if (!user) return;
    supabase
      .from("perfis")
      .select("*")
      .eq("user_id", user.id)
      .maybeSingle()
      .then(({ data, error }) => {
        if (error) {
          setErro("Não foi possível carregar sua ficha. Confira se a tabela foi criada no Supabase.");
        } else if (data) {
          setForm({
            nome: data.nome ?? "",
            sexo: data.sexo ?? "",
            data_nascimento: data.data_nascimento ?? "",
            peso_kg: data.peso_kg == null ? "" : String(Number(data.peso_kg)).replace(".", ","),
            altura_cm: data.altura_cm == null ? "" : String(Number(data.altura_cm)).replace(".", ","),
            nivel_atividade: data.nivel_atividade ?? "moderado",
            objetivo: data.objetivo ?? "manter",
          });
        } else {
          setForm((f) => ({ ...f, nome: user.user_metadata?.nome ?? "" }));
        }
        setCarregando(false);
      });
  }, [user]);

  const resultado = useMemo(() => {
    const idade = calcularIdade(form.data_nascimento);
    const peso = num(form.peso_kg) ?? NaN;
    const altura = num(form.altura_cm) ?? NaN;
    const valido =
      form.sexo && idade !== null && idade >= 14 && idade <= 100 &&
      peso >= 20 && peso <= 400 && altura >= 80 && altura <= 250;
    if (!valido) return null;

    const tmb = calcularTMB({ sexo: form.sexo, peso, altura, idade });
    const gasto = calcularGastoDiario(tmb, form.nivel_atividade);
    const meta = calcularMeta(gasto, form.objetivo, tmb);
    return { idade, peso, tmb, gasto, meta };
  }, [form]);

  async function salvar(e) {
    e.preventDefault();
    setErro("");
    setSalvo(false);

    if (!resultado) {
      return setErro(
        "Preencha sexo, data de nascimento (entre 14 e 100 anos), peso (20 a 400 kg) e altura (80 a 250 cm)."
      );
    }

    setSalvando(true);
    const { error } = await supabase.from("perfis").upsert({
      user_id: user.id,
      nome: form.nome.trim() || null,
      sexo: form.sexo,
      data_nascimento: form.data_nascimento,
      peso_kg: Math.round(num(form.peso_kg) * 100) / 100,
      altura_cm: Math.round(num(form.altura_cm) * 10) / 10,
      nivel_atividade: form.nivel_atividade,
      objetivo: form.objetivo,
      atualizado_em: new Date().toISOString(),
    });
    if (error) {
      setSalvando(false);
      return setErro("Não foi possível salvar. Tente novamente.");
    }

    // Guarda o peso no histórico de peso corporal (aba Dados da ficha), sem erro fatal se falhar
    await supabase
      .from("peso_corporal")
      .upsert({ user_id: user.id, data: hojeISO(), peso_kg: Math.round(num(form.peso_kg) * 100) / 100 }, { onConflict: "user_id,data" });

    await recarregarPerfil?.();
    setSalvando(false);
    setSalvo(true);
  }

  if (autenticando) return <CarregandoTela />;
  if (!user) return <Navigate to="/login" replace />;

  const hojeIso = hojeISO();

  return (
    <main className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="font-display text-4xl font-extrabold uppercase tracking-wide sm:text-5xl">
        Meus <span className="text-brand-500">dados</span>
      </h1>
      <p className="mb-8 mt-2 text-zinc-400">
        Com esses dados o app calcula sua taxa metabólica e quantas calorias você queima. Seus treinos, cargas e recordes ficam em <Link to="/ficha" className="inline-flex min-h-8 items-center font-semibold text-brand-400 hover:underline">Minha ficha</Link>.
      </p>

      {carregando ? (
        <p className="text-zinc-500">Carregando sua ficha...</p>
      ) : (
        <div className="grid items-start gap-10 lg:grid-cols-2">
          {/* FORMULÁRIO */}
          <form onSubmit={salvar} className="space-y-4 rounded-2xl border border-white/10 bg-ink-900/60 p-6">
            <Campo
              id="nome" label="Nome" icone={User} type="text" autoComplete="name"
              placeholder="Como quer ser chamado" value={form.nome} onChange={aoDigitar("nome")}
            />

            <Opcoes
              rotulo="Sexo biológico (usado na fórmula)" valor={form.sexo} onChange={alterar("sexo")}
              opcoes={[{ id: "masculino", nome: "Masculino" }, { id: "feminino", nome: "Feminino" }]}
            />

            <div>
              <Campo
                id="nascimento" label="Data de nascimento" icone={CalendarDays} type="date"
                max={hojeIso} value={form.data_nascimento} onChange={aoDigitar("data_nascimento")}
              />
              {resultado && <p className="mt-1 text-xs text-zinc-500">Idade: {resultado.idade} anos</p>}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Campo
                id="peso" label="Peso" icone={Scale} type="text" inputMode="decimal" autoComplete="off"
                placeholder="Ex.: 81,25" value={form.peso_kg} onChange={aoDigitar("peso_kg")}
                direita={<span className="text-sm text-zinc-500">kg</span>}
              />
              <Campo
                id="altura" label="Altura" icone={Ruler} type="text" inputMode="decimal" autoComplete="off"
                placeholder="Ex.: 175" value={form.altura_cm} onChange={aoDigitar("altura_cm")}
                direita={<span className="text-sm text-zinc-500">cm</span>}
              />
            </div>

            <div>
              <label htmlFor="nivel" className="mb-1.5 block text-sm font-medium text-zinc-300">
                Nível de atividade
              </label>
              <select
                id="nivel" value={form.nivel_atividade} onChange={aoDigitar("nivel_atividade")}
                className="w-full rounded-xl border border-white/10 bg-ink-900 px-3 py-3 text-white outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30"
              >
                {NIVEIS.map((n) => (
                  <option key={n.id} value={n.id}>{n.nome}: {n.desc}</option>
                ))}
              </select>
            </div>

            <Opcoes
              rotulo="Objetivo" valor={form.objetivo} onChange={alterar("objetivo")} opcoes={OBJETIVOS}
            />

            {erro && (
              <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">
                {erro}
              </p>
            )}
            {salvo && (
              <p role="status" className="rounded-lg border border-brand-500/30 bg-brand-500/10 px-3 py-2 text-sm text-brand-400">
                Ficha salva!
              </p>
            )}

            <button
              type="submit" disabled={salvando}
              className="btn-primary w-full disabled:opacity-60"
            >
              {salvando && <Loader2 className="size-5 animate-spin" />}
              {salvando ? "Salvando..." : "Salvar ficha"}
            </button>
          </form>

          {/* RESULTADOS */}
          <section className="space-y-4 lg:sticky lg:top-24">
            {resultado ? (
              <>
                <Metrica
                  icone={Flame} titulo="Taxa metabólica basal (TMB)" valor={resultado.tmb}
                  texto="Calorias que seu corpo gasta em repouso, só para manter as funções vitais."
                />
                <Metrica
                  icone={Activity} titulo="Gasto diário total" valor={resultado.gasto}
                  texto="Sua TMB ajustada pelo nível de atividade. Já considera seus treinos habituais."
                />
                <Metrica
                  icone={Target} titulo="Meta diária de calorias" valor={resultado.meta}
                  texto="Gasto diário ajustado ao seu objetivo. Nunca fica abaixo da sua TMB."
                />

                <div className="rounded-2xl border border-white/10 bg-ink-900 p-5">
                  <p className="text-sm font-semibold">Quanto você queima em uma sessão (estimativa)</p>
                  <ul className="mt-3 space-y-2 text-sm text-zinc-300">
                    {[
                      ["Caminhada, 30 min", kcalAtivas(metDoCardio("Caminhada"), resultado.peso, 30)],
                      ["Corrida, 30 min", kcalAtivas(metDoCardio("Corrida contínua"), resultado.peso, 30)],
                      ["Musculação, 45 min", kcalAtivas(MET_FORCA, resultado.peso, 45)],
                    ].map(([nome, kcal]) => (
                      <li key={nome} className="flex justify-between">
                        <span>{nome}</span>
                        <span className="font-mono text-brand-400">~{kcal} kcal</span>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-3 text-xs text-zinc-500">Calorias ativas: além do que você gastaria parado. No treino registrado, o app calcula pelas suas cargas e pelo tempo.</p>
                </div>
              </>
            ) : (
              <div className="rounded-2xl border border-dashed border-white/15 p-8 text-center text-zinc-400">
                Preencha sexo, nascimento, peso e altura para ver sua taxa metabólica e sua meta de calorias.
              </div>
            )}

            <p className="text-xs text-zinc-500">
              São estimativas baseadas em fórmulas padrão (Mifflin-St Jeor e tabela MET) e não substituem
              a avaliação de um médico ou nutricionista.
            </p>
          </section>
        </div>
      )}

      {!carregando && (
        <div className="mt-10 max-w-2xl space-y-10">
          <PreferenciasTreino />
          <LembretesCelular />
          <SegurancaConta />
          <PrivacidadeDados />
        </div>
      )}
    </main>
  );
}