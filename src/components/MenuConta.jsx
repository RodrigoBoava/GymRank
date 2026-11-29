import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useLocation } from "react-router-dom";
import { AnimatePresence, m as motion } from "framer-motion";
import {
  BellRing, ChevronRight, ClipboardList, Download, Dumbbell, FileText, KeyRound, LayoutDashboard, LogOut, Mail, Menu,
  ShieldCheck, Trash2, UserRound, X,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";

// Menu de três linhas: atalho para tudo da conta, sem mudar o resto da navegação
const SECOES = [
  {
    titulo: "Minha conta",
    itens: [
      { to: "/painel", nome: "Meu painel", icone: LayoutDashboard },
      { to: "/perfil", nome: "Meus dados", descricao: "Peso, altura, objetivo e metas", icone: UserRound },
      { to: "/ficha", nome: "Minha ficha", icone: ClipboardList },
      { to: "/perfil#preferencias", nome: "Preferências de treino", descricao: "Objetivo, dias por semana, lesões", icone: Dumbbell },
    ],
  },
  {
    titulo: "Configurações",
    itens: [
      { to: "/perfil#lembretes", nome: "Notificações e lembretes", descricao: "Água, treino do dia e sequência", icone: BellRing },
      { to: "/perfil#seguranca", nome: "Mudar e-mail", icone: Mail },
      { to: "/perfil#seguranca", nome: "Mudar senha", icone: KeyRound },
    ],
  },
  {
    titulo: "Privacidade",
    itens: [
      { to: "/perfil#privacidade", nome: "Baixar meus dados", icone: Download },
      { to: "/privacidade", nome: "Política de privacidade", icone: FileText },
    ],
  },
];

function Item({ to, nome, descricao, icone: Icone, onClick, perigo = false }) {
  return (
    <Link
      to={to} onClick={onClick}
      className={`flex min-h-12 items-center gap-3 rounded-xl px-3 py-2.5 transition ${perigo ? "text-red-300 hover:bg-red-500/10" : "text-zinc-200 hover:bg-white/5"}`}
    >
      <Icone className={`size-5 shrink-0 ${perigo ? "text-red-400" : "text-zinc-400"}`} aria-hidden="true" />
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold">{nome}</span>
        {descricao && <span className="block truncate text-xs text-zinc-500">{descricao}</span>}
      </span>
      <ChevronRight className="size-4 shrink-0 text-zinc-600" aria-hidden="true" />
    </Link>
  );
}

export default function MenuConta() {
  const { user, perfil, sair } = useAuth();
  const [aberto, setAberto] = useState(false);
  const { pathname, hash } = useLocation();
  const botao = useRef(null);
  const painel = useRef(null);

  // Fecha ao trocar de página
  const [rota, setRota] = useState(pathname + hash);
  if (rota !== pathname + hash) { setRota(pathname + hash); if (aberto) setAberto(false); }

  useEffect(() => {
    if (!aberto) return;
    const anterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    painel.current?.focus();
    const aoTecla = (e) => e.key === "Escape" && setAberto(false);
    window.addEventListener("keydown", aoTecla);
    const botaoAtual = botao.current;
    return () => {
      document.body.style.overflow = anterior;
      window.removeEventListener("keydown", aoTecla);
      botaoAtual?.focus();
    };
  }, [aberto]);

  if (!user) return null;
  const nome = perfil?.nome || user.user_metadata?.nome || "Minha conta";
  const fechar = () => setAberto(false);

  return (
    <>
      <button
        ref={botao} type="button" onClick={() => setAberto(true)} aria-label="Abrir menu" aria-expanded={aberto} aria-haspopup="dialog"
        className="btn-ghost btn-sm px-3!"
      >
        <Menu className="size-5" aria-hidden="true" />
      </button>

      {createPortal(
        <AnimatePresence>
          {aberto && (
            <motion.div
              className="fixed inset-0 z-70 bg-black/60 backdrop-blur-sm"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              onClick={fechar}
            >
              <motion.nav
                ref={painel} tabIndex={-1} role="dialog" aria-modal="true" aria-label="Menu da conta"
                onClick={(e) => e.stopPropagation()}
                className="absolute inset-y-0 right-0 flex w-[min(22rem,88vw)] flex-col border-l border-white/10 bg-ink-900 pt-[env(safe-area-inset-top)] shadow-2xl outline-none"
                initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }}
                transition={{ type: "spring", damping: 30, stiffness: 320 }}
              >
                <header className="flex items-center gap-3 border-b border-white/10 px-4 py-4">
                  <span className="grid size-11 shrink-0 place-items-center rounded-full bg-azul-500/20 font-bold text-azul-300 ring-1 ring-azul-400/40">
                    {nome.charAt(0).toUpperCase()}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{nome}</span>
                    <span className="block truncate text-xs text-zinc-400">{user.email}</span>
                  </span>
                  <button type="button" onClick={fechar} aria-label="Fechar menu" className="grid size-10 shrink-0 place-items-center rounded-full bg-white/5 transition hover:bg-white/10">
                    <X className="size-5" aria-hidden="true" />
                  </button>
                </header>

                <div className="flex-1 space-y-5 overflow-y-auto px-2 py-4">
                  {SECOES.map((s) => (
                    <section key={s.titulo} aria-label={s.titulo}>
                      <p className="mb-1 px-3 text-xs font-semibold uppercase tracking-wider text-zinc-500">{s.titulo}</p>
                      {s.itens.map((i) => <Item key={i.nome} {...i} onClick={fechar} />)}
                    </section>
                  ))}
                  <section aria-label="Sair ou excluir" className="space-y-1 border-t border-white/10 pt-4">
                    <button
                      type="button" onClick={() => { fechar(); sair(); }}
                      className="flex min-h-12 w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-zinc-200 transition hover:bg-white/5"
                    >
                      <LogOut className="size-5 text-zinc-400" aria-hidden="true" />
                      <span className="text-sm font-semibold">Sair da conta</span>
                    </button>
                    <Item to="/perfil#excluir" nome="Excluir conta" icone={Trash2} onClick={fechar} perigo />
                  </section>
                </div>

                <p className="flex items-center gap-1.5 border-t border-white/10 px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] text-xs text-zinc-500">
                  <ShieldCheck className="size-3.5 text-ok-400" aria-hidden="true" /> Seus dados ficam protegidos e só você vê.
                </p>
              </motion.nav>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body
      )}
    </>
  );
}
