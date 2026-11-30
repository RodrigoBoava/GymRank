import { Suspense, lazy, useCallback, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { Menu } from "lucide-react";
import { useAuth } from "../context/AuthContext";

// Menu de três linhas: atalho para tudo da conta, sem mudar o resto da navegação.
// A gaveta só é baixada quando a pessoa encosta no botão ou abre o menu (deixa o site mais leve ao abrir).
const carregarPainel = () => import("./PainelMenuConta");
const PainelMenuConta = lazy(carregarPainel);

export default function MenuConta() {
  const { user } = useAuth();
  const [aberto, setAberto] = useState(false);
  const [usado, setUsado] = useState(false);
  const { pathname, hash } = useLocation();
  const botao = useRef(null);
  const fechar = useCallback(() => setAberto(false), []);

  // Fecha ao trocar de página
  const [rota, setRota] = useState(pathname + hash);
  if (rota !== pathname + hash) { setRota(pathname + hash); if (aberto) setAberto(false); }

  if (!user) return null;

  return (
    <>
      <button
        ref={botao} type="button" onClick={() => { setUsado(true); setAberto(true); }}
        onPointerEnter={carregarPainel} onFocus={carregarPainel}
        aria-label="Abrir menu" aria-expanded={aberto} aria-haspopup="dialog"
        className="btn-ghost btn-sm px-3!"
      >
        <Menu className="size-5" aria-hidden="true" />
      </button>
      {usado && (
        <Suspense fallback={null}>
          <PainelMenuConta aberto={aberto} onFechar={fechar} botao={botao} />
        </Suspense>
      )}
    </>
  );
}
