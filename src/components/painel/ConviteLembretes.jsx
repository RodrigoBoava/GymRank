import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { BellRing, X } from "lucide-react";
import { aparelhoInscrito, situacaoDoAparelho } from "../../lib/notificacoes";

const CHAVE = "gr_convite_lembretes_fechado";
const lerFechado = () => { try { return localStorage.getItem(CHAVE) === "1"; } catch { return false; } };

// Convite para ativar os lembretes. Se já estiverem ativos, só mantém a inscrição do aparelho em dia.
export default function ConviteLembretes() {
  const [fechado, setFechado] = useState(lerFechado);
  const s = situacaoDoAparelho();
  const relevante = s.suporta || s.motivo === "ios-instalar";
  // Sem permissão concedida, já se sabe na hora que não está inscrito: o convite aparece
  // no primeiro quadro, sem empurrar o resto da página. Só com permissão é preciso checar.
  const [inscrito, setInscrito] = useState(() => (s.permissao === "granted" ? null : false));

  useEffect(() => {
    if (situacaoDoAparelho().permissao !== "granted") return;
    let vivo = true;
    aparelhoInscrito().then((v) => { if (vivo) setInscrito(v); }).catch(() => { if (vivo) setInscrito(false); });
    return () => { vivo = false; };
  }, []);

  if (fechado || !relevante || inscrito !== false || s.permissao === "denied") return null;
  const fechar = () => { try { localStorage.setItem(CHAVE, "1"); } catch { /* sem armazenamento */ } setFechado(true); };

  return (
    <div className="relative mt-4 flex items-center gap-3 rounded-2xl border border-brand-500/30 bg-brand-500/10 p-4 pr-12">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-500/20 text-brand-400"><BellRing className="size-5" aria-hidden="true" /></span>
      <div className="min-w-0 text-sm">
        <p className="font-semibold text-white">Receba lembretes no celular</p>
        <p className="text-zinc-300">Água, treino do dia e aviso antes de perder a sequência.{" "}
          <Link to="/perfil#lembretes" className="inline-flex min-h-8 items-center font-semibold text-brand-400 hover:underline">Ativar</Link>
        </p>
      </div>
      <button type="button" onClick={fechar} aria-label="Fechar convite de lembretes"
        className="absolute right-2 top-2 grid size-9 place-items-center rounded-lg text-zinc-400 hover:bg-white/5 hover:text-white">
        <X className="size-4" aria-hidden="true" />
      </button>
    </div>
  );
}
