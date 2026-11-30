import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, m as motion } from "framer-motion";
import { BellRing, Minus, Plus, Timer, X } from "lucide-react";
import { DescansoContext, formatarTempo } from "../../lib/descanso.js";
import { agendarAvisoDescanso, cancelarAvisoDescanso, prepararAvisoDescanso } from "../../lib/notificacoes.js";

// =====================================================================
// Cronômetro de descanso entre séries.
// Fica fora da folha de registro (continua contando se ela for fechada)
// e usa o horário de término, não um contador: funciona mesmo se o
// celular bloquear a tela ou o navegador pausar a aba.
// Com as notificações ativas, se o app sair da tela durante o descanso,
// o servidor manda um aviso no fim (chega com a tela bloqueada).
// =====================================================================


// Som curto gerado pelo navegador (sem arquivo). No iPhone, o áudio só toca se for
// "liberado" num toque do usuário, por isso preparar() é chamado ao iniciar o descanso.
function useBip() {
  const ctx = useRef(null);
  const preparar = useCallback(() => {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx.current ??= new AC();
      if (ctx.current.state === "suspended") ctx.current.resume();
    } catch {
      /* sem áudio: segue só com o aviso visual */
    }
  }, []);
  const tocar = useCallback(() => {
    const c = ctx.current;
    if (!c) return;
    try {
      [0, 0.25, 0.5].forEach((t, i) => {
        const o = c.createOscillator();
        const g = c.createGain();
        o.frequency.value = i === 2 ? 1175 : 880;
        g.gain.setValueAtTime(0.0001, c.currentTime + t);
        g.gain.exponentialRampToValueAtTime(0.35, c.currentTime + t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + t + 0.18);
        o.connect(g).connect(c.destination);
        o.start(c.currentTime + t);
        o.stop(c.currentTime + t + 0.2);
      });
    } catch {
      /* ignore */
    }
  }, []);
  return { preparar, tocar };
}

const vibrar = () => {
  try {
    navigator.vibrate?.([300, 120, 300, 120, 500]);
  } catch {
    /* ignore */
  }
};

export function DescansoProvider({ children }) {
  const [timer, setTimer] = useState(null); // { fim, total, rotulo } | null
  const [terminou, setTerminou] = useState(null); // rótulo da série seguinte
  const [agora, setAgora] = useState(() => Date.now());
  const { preparar, tocar } = useBip();
  const avisado = useRef(false);
  const preparo = useRef(null); // token e inscrição para agendar o aviso no servidor
  const agendado = useRef(false);
  const timerAtual = useRef(null);
  useEffect(() => { timerAtual.current = timer; }, [timer]);

  const cancelarAgendamento = useCallback(() => {
    if (agendado.current && preparo.current) cancelarAvisoDescanso(preparo.current);
    agendado.current = false;
  }, []);

  const iniciar = useCallback((segundos, rotulo = "") => {
    preparar();
    avisado.current = false;
    if (!preparo.current) prepararAvisoDescanso().then((p) => { preparo.current = p; });
    setTerminou(null);
    setTimer({ fim: Date.now() + segundos * 1000, total: segundos, rotulo });
    setAgora(Date.now());
  }, [preparar]);

  const ajustar = useCallback((delta) => {
    setTimer((t) => (t ? { ...t, fim: Math.max(Date.now() + 5000, t.fim + delta * 1000), total: Math.max(5, t.total + delta) } : t));
  }, []);

  const parar = useCallback(() => {
    cancelarAgendamento();
    setTimer(null);
    setTerminou(null);
  }, [cancelarAgendamento]);

  // App saiu da tela (bloqueou o celular, trocou de app): agenda o aviso no servidor.
  // Voltou: cancela, porque o próprio app avisa com som e vibração.
  useEffect(() => {
    if (!timer) return;
    const aoMudar = () => {
      const t = timerAtual.current;
      if (document.visibilityState === "hidden") {
        if (t && preparo.current && t.fim - Date.now() > 3000) {
          agendarAvisoDescanso(preparo.current, t.fim, t.rotulo);
          agendado.current = true;
        }
      } else cancelarAgendamento();
    };
    document.addEventListener("visibilitychange", aoMudar);
    window.addEventListener("pagehide", aoMudar);
    return () => {
      document.removeEventListener("visibilitychange", aoMudar);
      window.removeEventListener("pagehide", aoMudar);
    };
  }, [timer, cancelarAgendamento]);

  // Relógio: atualiza 4x por segundo enquanto há descanso
  useEffect(() => {
    if (!timer) return;
    const tick = () => setAgora(Date.now());
    const id = setInterval(tick, 250);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [timer]);

  // Fim do descanso: vibra (Android), toca o som e mostra o aviso
  useEffect(() => {
    if (!timer || agora < timer.fim || avisado.current) return;
    avisado.current = true;
    vibrar();
    tocar();
    setTerminou(timer.rotulo || "Próxima série");
    setTimer(null);
  }, [agora, timer, tocar]);

  // O aviso de fim some sozinho
  useEffect(() => {
    if (!terminou) return;
    const t = setTimeout(() => setTerminou(null), 6000);
    return () => clearTimeout(t);
  }, [terminou]);

  const restante = timer ? Math.max(0, (timer.fim - agora) / 1000) : 0;

  return (
    <DescansoContext.Provider value={{ iniciar, parar, ativo: Boolean(timer), restante }}>
      {children}
      <BarraDescanso timer={timer} restante={restante} terminou={terminou} onAjustar={ajustar} onParar={parar} />
    </DescansoContext.Provider>
  );
}

function BarraDescanso({ timer, restante, terminou, onAjustar, onParar }) {
  const progresso = timer ? 1 - restante / timer.total : 0;
  const final = timer && restante <= 5;

  return createPortal(
    <div className="pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top)+0.75rem)] z-85 flex justify-center px-4">
      <AnimatePresence>
        {timer && (
          <motion.div
            key="timer" role="timer" aria-live="off" aria-label={`Descanso: ${formatarTempo(restante)} restantes`}
            initial={{ y: -40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -40, opacity: 0 }}
            className="pointer-events-auto relative w-full max-w-md overflow-hidden rounded-2xl border border-white/10 bg-ink-850/95 shadow-2xl backdrop-blur-xl"
          >
            <motion.div
              aria-hidden="true" className={`absolute inset-y-0 left-0 ${final ? "bg-ok-500/25" : "bg-azul-500/20"}`}
              animate={{ width: `${progresso * 100}%` }} transition={{ ease: "linear", duration: 0.25 }}
            />
            <div className="relative flex items-center gap-2 p-2.5">
              <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${final ? "bg-ok-500/20 text-ok-400" : "bg-azul-500/15 text-azul-300"}`}>
                <Timer className="size-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[11px] font-semibold uppercase tracking-wide text-zinc-400">{timer.rotulo ? `Próxima: ${timer.rotulo}` : "Descanso"}</p>
                <p className={`font-display text-3xl font-extrabold leading-none tabular-nums ${final ? "text-ok-400" : "text-white"}`}>{formatarTempo(restante)}</p>
              </div>
              <button onClick={() => onAjustar(-15)} aria-label="Menos 15 segundos" className="grid size-11 place-items-center rounded-xl bg-white/5 text-sm font-bold text-zinc-200 active:scale-95">
                <Minus className="size-4" /><span className="sr-only">15s</span>
              </button>
              <button onClick={() => onAjustar(15)} aria-label="Mais 15 segundos" className="flex h-11 items-center gap-0.5 rounded-xl bg-white/5 px-2.5 text-sm font-bold text-zinc-200 active:scale-95">
                <Plus className="size-4" />15
              </button>
              <button onClick={onParar} aria-label="Pular descanso" className="grid size-11 place-items-center rounded-xl text-zinc-400 hover:bg-white/10 active:scale-95">
                <X className="size-5" />
              </button>
            </div>
          </motion.div>
        )}
        {!timer && terminou && (
          <motion.div
            key="fim" role="alert"
            initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: [1, 1.04, 1], opacity: 1 }} exit={{ opacity: 0 }}
            transition={{ scale: { repeat: 2, duration: 0.5 } }}
            onClick={onParar}
            className="pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-2xl border border-ok-500/40 bg-ok-500/15 p-3 shadow-2xl backdrop-blur-xl"
          >
            <BellRing className="size-6 shrink-0 text-ok-400" />
            <p className="flex-1 font-bold text-white">Descanso concluído! Bora para: {terminou}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>,
    document.body
  );
}