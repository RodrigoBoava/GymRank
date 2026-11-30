import { useEffect, useState } from "react";
import { BellOff, BellRing, Check, Droplets, Dumbbell, Flame, Loader2, Send, Share, SquarePlus, Timer } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import {
  PADRAO_LEMBRETES, aparelhoInscrito, ativarNotificacoes, carregarPreferencias, desativarNotificacoes, enviarTeste, horariosAgua,
  salvarPreferencias, situacaoDoAparelho,
} from "../lib/notificacoes";

const HORAS = Array.from({ length: 24 }, (_, h) => h);
const fmtHora = (h) => `${String(h).padStart(2, "0")}:00`;

function Interruptor({ ligado, onChange, rotulo }) {
  return (
    <button
      type="button" role="switch" aria-checked={ligado} aria-label={rotulo} onClick={() => onChange(!ligado)}
      className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition ${ligado ? "bg-brand-500" : "bg-white/15"}`}
    >
      <span className={`inline-block size-5 rounded-full bg-white shadow transition ${ligado ? "translate-x-6" : "translate-x-1"}`} />
    </button>
  );
}

function Hora({ id, rotulo, valor, onChange, opcoes = HORAS, formato = fmtHora }) {
  return (
    <label htmlFor={id} className="flex items-center justify-between gap-3 text-sm text-zinc-300">
      {rotulo}
      <select
        id={id} value={valor} onChange={(e) => onChange(Number(e.target.value))}
        className="min-h-10 rounded-lg border border-white/10 bg-ink-900 px-3 font-mono text-white focus:border-brand-500 focus:outline-none"
      >
        {opcoes.map((h) => <option key={h} value={h}>{formato(h)}</option>)}
      </select>
    </label>
  );
}

function Tipo({ icone: Icone, cor, titulo, exemplo, ligado, onLigar, children }) {
  return (
    <div className="rounded-xl border border-white/10 bg-ink-900 p-4">
      <div className="flex items-start gap-3">
        <span className={`grid size-9 shrink-0 place-items-center rounded-lg ${cor}`}><Icone className="size-5" aria-hidden="true" /></span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{titulo}</p>
          <p className="mt-0.5 text-xs text-zinc-400">{exemplo}</p>
        </div>
        <Interruptor ligado={ligado} onChange={onLigar} rotulo={titulo} />
      </div>
      {ligado && <div className="mt-3 space-y-2 border-t border-white/5 pt-3">{children}</div>}
    </div>
  );
}

export default function LembretesCelular() {
  const { user } = useAuth();
  const situacao = situacaoDoAparelho();
  // Estado carregado do aparelho e do banco, guardado junto com o usuário a que pertence
  const [estado, setEstado] = useState({ uid: null, inscrito: false, prefs: null });
  const [editado, setEditado] = useState(null);
  const [ocupado, setOcupado] = useState("");
  const [aviso, setAviso] = useState({ tipo: "", texto: "" });

  useEffect(() => {
    if (!user) return;
    let vivo = true;
    Promise.all([aparelhoInscrito().catch(() => false), carregarPreferencias(user.id).catch(() => null)])
      .then(([inscrito, prefs]) => {
        if (!vivo) return;
        setEstado({ uid: user.id, inscrito, prefs });
        // Veio de um link "Ativar" (/perfil#lembretes): rola até aqui
        if (window.location.hash === "#lembretes") requestAnimationFrame(() => document.getElementById("lembretes")?.scrollIntoView({ behavior: "smooth" }));
      });
    return () => { vivo = false; };
  }, [user]);

  if (!user) return null;
  const carregando = estado.uid !== user.id;
  const prefs = editado ?? estado.prefs ?? PADRAO_LEMBRETES;
  const mudar = (campo) => (v) => { setEditado({ ...prefs, [campo]: v }); setAviso({ tipo: "", texto: "" }); };

  async function executar(nome, fn) {
    setOcupado(nome); setAviso({ tipo: "", texto: "" });
    try { await fn(); } catch (e) { setAviso({ tipo: "erro", texto: e.message }); }
    setOcupado("");
  }

  const ativar = () => executar("ativar", async () => {
    await ativarNotificacoes();
    if (!estado.prefs) await salvarPreferencias(user.id, PADRAO_LEMBRETES);
    setEstado((s) => ({ ...s, inscrito: true, prefs: s.prefs ?? PADRAO_LEMBRETES }));
    await enviarTeste().catch(() => {});
    setAviso({ tipo: "ok", texto: "Lembretes ativados! Mandamos uma notificação de teste para este aparelho." });
  });
  const salvar = () => executar("salvar", async () => {
    if (prefs.agua && prefs.agua_fim <= prefs.agua_inicio) throw new Error("O horário final da água precisa ser depois do inicial.");
    await salvarPreferencias(user.id, prefs);
    setEstado((s) => ({ ...s, prefs })); setEditado(null);
    setAviso({ tipo: "ok", texto: "Horários salvos." });
  });
  const testar = () => executar("testar", async () => {
    const r = await enviarTeste();
    setAviso({ tipo: "ok", texto: r?.enviados ? "Teste enviado. Deve chegar em alguns segundos." : "Nenhum aparelho recebeu. Desative e ative de novo." });
  });
  const desativar = () => executar("desativar", async () => {
    await desativarNotificacoes();
    setEstado((s) => ({ ...s, inscrito: false }));
    setAviso({ tipo: "ok", texto: "Este aparelho não vai mais receber lembretes." });
  });

  const aguaHorarios = horariosAgua(prefs);
  const alterado = editado && JSON.stringify(editado) !== JSON.stringify(estado.prefs ?? PADRAO_LEMBRETES);

  return (
    <section id="lembretes" aria-labelledby="titulo-lembretes" className="scroll-mt-24 space-y-5 rounded-2xl border border-white/10 bg-ink-900/60 p-6">
      <div>
        <h2 id="titulo-lembretes" className="flex items-center gap-2 font-display text-2xl font-extrabold uppercase tracking-wide">
          <BellRing className="size-5 text-brand-400" aria-hidden="true" /> Lembretes no celular
        </h2>
        <p className="mt-1 text-sm text-zinc-400">
          Avisos na hora certa para beber água, lembrar o treino do dia, não perder sua sequência de semanas e saber quando o descanso acabou.
        </p>
      </div>

      {carregando ? (
        <div className="grid place-items-center py-6" role="status"><Loader2 className="size-6 animate-spin text-brand-500" aria-hidden="true" /><span className="sr-only">Carregando</span></div>
      ) : situacao.motivo === "ios-instalar" ? (
        <div className="rounded-xl border border-sky-400/30 bg-sky-400/10 p-4 text-sm text-sky-100">
          <p className="font-semibold">No iPhone, instale o GymRank primeiro</p>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-sky-100/90">
            <li>No Safari, toque em <Share className="inline size-4 align-text-bottom" aria-label="Compartilhar" /> Compartilhar.</li>
            <li>Escolha <SquarePlus className="inline size-4 align-text-bottom" aria-hidden="true" /> <strong>Adicionar à Tela de Início</strong>.</li>
            <li>Abra o GymRank pelo ícone novo e volte aqui para ativar.</li>
          </ol>
          <p className="mt-2 text-xs text-sky-100/70">A Apple só libera notificações de sites instalados (iOS 16.4 ou mais novo).</p>
        </div>
      ) : !situacao.suporta ? (
        <p className="rounded-xl border border-white/10 bg-ink-900 p-4 text-sm text-zinc-300">
          Este navegador não recebe notificações. No Android, use o Chrome; no computador, Chrome, Edge ou Firefox.
        </p>
      ) : situacao.permissao === "denied" && !estado.inscrito ? (
        <p className="rounded-xl border border-amber-400/30 bg-amber-400/10 p-4 text-sm text-amber-100">
          As notificações do GymRank estão bloqueadas neste navegador. Toque no cadeado ao lado do endereço do site,
          permita as notificações e recarregue a página.
        </p>
      ) : !estado.inscrito ? (
        <div className="space-y-3">
          <ul className="space-y-2 text-sm text-zinc-300">
            <li className="flex gap-2"><Droplets className="mt-0.5 size-4 shrink-0 text-sky-400" aria-hidden="true" /> “Hora de beber água 💧 Você está em 1,2 L de 3,2 L hoje.”</li>
            <li className="flex gap-2"><Dumbbell className="mt-0.5 size-4 shrink-0 text-brand-400" aria-hidden="true" /> “Seu treino de hoje é o B 💪”</li>
            <li className="flex gap-2"><Flame className="mt-0.5 size-4 shrink-0 text-amber-400" aria-hidden="true" /> “Sua sequência termina hoje! 🔥”</li>
            <li className="flex gap-2"><Timer className="mt-0.5 size-4 shrink-0 text-ok-400" aria-hidden="true" /> “Descanso concluído ⏱️”, mesmo com a tela bloqueada</li>
          </ul>
          <button type="button" onClick={ativar} disabled={!!ocupado} className="btn-primary w-full disabled:opacity-60">
            {ocupado === "ativar" ? <Loader2 className="size-5 animate-spin" aria-hidden="true" /> : <BellRing className="size-5" aria-hidden="true" />}
            Ativar lembretes neste aparelho
          </button>
          <p className="text-xs text-zinc-500">Você escolhe os horários depois e pode desligar quando quiser.</p>
        </div>
      ) : (
        <div className="space-y-3">
          <Tipo
            icone={Droplets} cor="bg-sky-400/15 text-sky-300" titulo="Hora de beber água" ligado={prefs.agua} onLigar={mudar("agua")}
            exemplo="Só chega se você estiver abaixo do ritmo para bater a meta do dia."
          >
            <Hora id="agua-inicio" rotulo="A partir das" valor={prefs.agua_inicio} onChange={mudar("agua_inicio")} opcoes={HORAS.slice(5, 22)} />
            <Hora id="agua-fim" rotulo="Até as" valor={prefs.agua_fim} onChange={mudar("agua_fim")} opcoes={HORAS.slice(8, 24)} />
            <Hora id="agua-intervalo" rotulo="A cada" valor={prefs.agua_intervalo} onChange={mudar("agua_intervalo")} opcoes={[1, 2, 3, 4]} formato={(h) => `${h} h`} />
            <p className="text-xs text-zinc-500">
              {aguaHorarios.length ? `Horários: ${aguaHorarios.map((h) => `${h}h`).join(", ")}.` : "Ajuste os horários."}
            </p>
          </Tipo>
          <Tipo
            icone={Dumbbell} cor="bg-brand-500/15 text-brand-400" titulo="Treino do dia" ligado={prefs.treino} onLigar={mudar("treino")}
            exemplo="“Seu treino de hoje é o B”, nos dias que têm ficha e só se você ainda não treinou."
          >
            <Hora id="treino-hora" rotulo="Avisar às" valor={prefs.treino_hora} onChange={mudar("treino_hora")} />
          </Tipo>
          <Tipo
            icone={Flame} cor="bg-amber-400/15 text-amber-300" titulo="Sequência em risco" ligado={prefs.sequencia} onLigar={mudar("sequencia")}
            exemplo="Avisa quando você precisa treinar hoje para não perder suas semanas seguidas do ranking."
          >
            <Hora id="sequencia-hora" rotulo="Avisar às" valor={prefs.sequencia_hora} onChange={mudar("sequencia_hora")} />
          </Tipo>
          <Tipo
            icone={Timer} cor="bg-ok-500/15 text-ok-400" titulo="Fim do descanso" ligado={prefs.descanso} onLigar={mudar("descanso")}
            exemplo="“Descanso concluído”, mesmo com a tela bloqueada ou em outro app."
          >
            <p className="text-xs text-zinc-500">Chega quando o cronômetro de descanso termina com o GymRank fora da tela. Com o app aberto, o aviso é o som e a vibração de sempre.</p>
          </Tipo>

          <button type="button" onClick={salvar} disabled={!!ocupado || !alterado} className="btn-primary w-full disabled:opacity-50">
            {ocupado === "salvar" ? <Loader2 className="size-5 animate-spin" aria-hidden="true" /> : <Check className="size-5" aria-hidden="true" />}
            Salvar lembretes
          </button>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={testar} disabled={!!ocupado} className="btn-ghost inline-flex min-h-11 items-center justify-center gap-2 disabled:opacity-60">
              {ocupado === "testar" ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Send className="size-4" aria-hidden="true" />} Enviar teste
            </button>
            <button type="button" onClick={desativar} disabled={!!ocupado} className="btn-ghost inline-flex min-h-11 items-center justify-center gap-2 text-zinc-300 disabled:opacity-60">
              {ocupado === "desativar" ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <BellOff className="size-4" aria-hidden="true" />} Desativar aqui
            </button>
          </div>
          <p className="text-xs text-zinc-500">
            Os lembretes valem para todos os aparelhos em que você ativou. Horários no fuso deste aparelho
            ({Intl.DateTimeFormat().resolvedOptions().timeZone}).
          </p>
        </div>
      )}

      {aviso.texto && (
        <p role="status" className={`rounded-lg border px-3 py-2 text-sm ${aviso.tipo === "erro" ? "border-red-400/30 bg-red-400/10 text-red-200" : "border-ok-500/30 bg-ok-500/10 text-ok-400"}`}>
          {aviso.texto}
        </p>
      )}
    </section>
  );
}
