import { Link, NavLink } from "react-router-dom";
import { m as motion } from "framer-motion";
import { LogOut } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import icone from "../assets/gymrank-icone.webp";
import { NOME_APP } from "../lib/marca";
import MenuConta from "./MenuConta";
import { LINKS_TOPO } from "../lib/navegacao";

export default function Navbar() {
  const { user, sair } = useAuth();
  const inicio = NOME_APP.slice(0, 3);
  const fim = NOME_APP.slice(3);
  const inicial = (user?.user_metadata?.nome ?? user?.email ?? "A").charAt(0).toUpperCase();

  return (
    <header className="sticky top-0 z-50 border-b border-white/10 bg-ink-950/80 pt-[env(safe-area-inset-top)] backdrop-blur-xl">
      <nav aria-label="Principal" className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-4 sm:gap-4">
        <Link to="/" className="flex min-w-0 shrink-0 items-center gap-2 sm:gap-2.5" aria-label={`${NOME_APP}: página inicial`}>
          <img src={icone} alt="" width={192} height={192} decoding="async" className="size-8 object-contain sm:size-10" />
          <span className="font-display text-xl font-extrabold uppercase tracking-wide sm:text-2xl">
            {inicio}
            <span className="text-brand-500">{fim}</span>
          </span>
        </Link>

        <div className="hidden items-center gap-8 md:flex">
          {LINKS_TOPO.map(({ to, nome }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `relative py-2 text-sm font-semibold transition ${
                  isActive ? "text-white" : "text-zinc-400 hover:text-white"
                }`
              }
            >
              {({ isActive }) => (
                <>
                  {nome}
                  {isActive && (
                    <motion.span
                      layoutId="nav-ativo"
                      className="absolute inset-x-0 -bottom-0.5 h-0.5 rounded-full bg-brand-500"
                    />
                  )}
                </>
              )}
            </NavLink>
          ))}
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {user ? (
            <>
              <Link to="/ficha" className="btn-ghost btn-sm hidden md:inline-flex">
                Minha ficha
              </Link>
              <Link
                to="/painel"
                aria-label="Meu painel"
                className="grid size-10 place-items-center rounded-full bg-azul-500/20 text-sm font-bold text-azul-300 ring-1 ring-azul-400/40 transition hover:bg-azul-500/30"
              >
                {inicial}
              </Link>
              <button onClick={sair} aria-label="Sair" className="btn-ghost btn-sm px-3!">
                <LogOut className="size-5" />
                <span className="hidden sm:inline">Sair</span>
              </button>
              <MenuConta />
            </>
          ) : (
            <>
              <Link to="/login" className="whitespace-nowrap px-2 text-sm font-semibold text-zinc-300 transition hover:text-white">
                Entrar
              </Link>
              <Link to="/cadastro" className="btn-primary btn-sm whitespace-nowrap px-3! sm:px-4!">
                Criar conta
              </Link>
            </>
          )}
        </div>
      </nav>
    </header>
  );
}