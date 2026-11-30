import { Suspense, lazy, useEffect } from "react";
import { Routes, Route, useLocation, useNavigate } from "react-router-dom";
import { AnimatePresence, MotionConfig, m as motion } from "framer-motion";
import Navbar from "./components/Navbar";
import BottomNav from "./components/BottomNav";
import Rodape from "./components/Rodape";
import RotaPrivada from "./components/RotaPrivada";
import Home from "./pages/Home";
import { Loader2 } from "lucide-react";
// Cada página é baixada só quando for aberta (a Home vem junto, por ser a porta de entrada)
// Carregadores das páginas (usados pelo lazy e para baixar as mais usadas em segundo plano)
const TELAS = {
  Ranking: () => import("./pages/Ranking"),
  Calorias: () => import("./pages/Calorias"),
  Login: () => import("./pages/Login"),
  Cadastro: () => import("./pages/Cadastro"),
  EsqueciSenha: () => import("./pages/EsqueciSenha"),
  NovaSenha: () => import("./pages/NovaSenha"),
  Privacidade: () => import("./pages/Privacidade"),
  SugestaoTreino: () => import("./pages/SugestaoTreino"),
  Painel: () => import("./pages/Painel"),
  Exercicios: () => import("./pages/Exercicios"),
  Treino: () => import("./pages/Treino"),
  Ficha: () => import("./pages/Ficha"),
  Perfil: () => import("./pages/Perfil"),
  Onboarding: () => import("./pages/Onboarding"),
};
const Ranking = lazy(TELAS.Ranking);
const Calorias = lazy(TELAS.Calorias);
const Login = lazy(TELAS.Login);
const Cadastro = lazy(TELAS.Cadastro);
const EsqueciSenha = lazy(TELAS.EsqueciSenha);
const NovaSenha = lazy(TELAS.NovaSenha);
const Privacidade = lazy(TELAS.Privacidade);
const SugestaoTreino = lazy(TELAS.SugestaoTreino);
const Painel = lazy(TELAS.Painel);
const Exercicios = lazy(TELAS.Exercicios);
const Treino = lazy(TELAS.Treino);
const Ficha = lazy(TELAS.Ficha);
const Perfil = lazy(TELAS.Perfil);
const Onboarding = lazy(TELAS.Onboarding);
const NaoEncontrada = lazy(() => import("./pages/NaoEncontrada"));

function CarregandoPagina() {
  return (
    // Ocupa a altura da tela: o rodapé não aparece no meio e depois "pula" para baixo
    <div className="grid min-h-svh place-items-center" role="status">
      <Loader2 className="size-8 animate-spin text-brand-500" />
      <span className="sr-only">Carregando</span>
    </div>
  );
}
import { useAuth } from "./context/AuthContext";
import { supabase } from "./lib/supabase";
import { jaPulou, onboardingCompleto } from "./lib/onboarding";
import LimiteDeErro from "./components/LimiteDeErro";
import { tituloDaPagina } from "./lib/titulos";

// Telas mais usadas, baixadas em segundo plano depois que o site abre: trocar de aba fica instantâneo
const MAIS_USADAS = ["Painel", "Treino", "Calorias", "Ranking", "Ficha", "Perfil"];

const ENTRADAS = ["/", "/painel", "/login", "/cadastro"];

// Quem ainda não respondeu o questionário é levado até ele UMA vez, ao entrar no site.
// A decisão vem do banco (e não só do estado em memória), então não se repete a cada login.
function GuardaOnboarding() {
  const { user, perfil } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    if (!user || !ENTRADAS.includes(pathname)) return;
    if (jaPulou(user.id) || onboardingCompleto(perfil)) return;

    let cancelado = false;
    supabase
      .from("perfis")
      .select("onboarding_concluido,sexo,data_nascimento,peso_kg,altura_cm")
      .eq("user_id", user.id)
      .maybeSingle()
      .then(({ data, error }) => {
        if (cancelado || error) return; // em caso de erro, não incomoda o usuário
        if (!onboardingCompleto(data)) navigate("/boas-vindas", { replace: true });
      });
    return () => {
      cancelado = true;
    };
  }, [user, perfil, pathname, navigate]);

  return null;
}

const privada = (elemento) => <RotaPrivada>{elemento}</RotaPrivada>;

export default function App() {
  const location = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
    document.title = tituloDaPagina(location.pathname);
  }, [location.pathname]);

  useEffect(() => {
    if (navigator.connection?.saveData) return; // economia de dados ligada: baixa só o que abrir
    const ocioso = (f) => (window.requestIdleCallback ? window.requestIdleCallback(f, { timeout: 4000 }) : setTimeout(f, 1));
    const t = setTimeout(() => ocioso(() => MAIS_USADAS.forEach((n) => TELAS[n]().catch(() => {}))), 3500);
    return () => clearTimeout(t);
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex min-h-dvh flex-col bg-ink-950 pb-20 text-white md:pb-0">
        <GuardaOnboarding />
        <Navbar />

        {/* min-h-svh: o conteúdo ocupa ao menos uma tela, então o rodapé nunca aparece no meio
            enquanto os dados carregam (e não "pula" para baixo depois) */}
        <div className="min-h-svh flex-1">
          {/* initial={false}: a primeira página aparece direto, sem esperar animação (carrega mais rápido) */}
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
            >
              {/* key: ao mudar de página, a proteção recomeça e a nova página abre normalmente */}
              <LimiteDeErro key={location.pathname}>
              <Suspense fallback={<CarregandoPagina />}>
              <Routes location={location}>
                <Route path="/" element={<Home />} />
                <Route path="/exercicios" element={<Exercicios />} />
                <Route path="/ranking" element={<Ranking />} />
                <Route path="/calorias" element={<Calorias />} />
                <Route path="/login" element={<Login />} />
                <Route path="/cadastro" element={<Cadastro />} />
                <Route path="/esqueci-senha" element={<EsqueciSenha />} />
                <Route path="/nova-senha" element={<NovaSenha />} />
                <Route path="/privacidade" element={<Privacidade />} />

                <Route path="/painel" element={privada(<Painel />)} />
                <Route path="/treino" element={privada(<Treino />)} />
                <Route path="/ficha" element={privada(<Ficha />)} />
                <Route path="/sugestao-treino" element={privada(<SugestaoTreino />)} />
                <Route path="/perfil" element={privada(<Perfil />)} />
                <Route path="/boas-vindas" element={<Onboarding />} />

                <Route path="*" element={<NaoEncontrada />} />
              </Routes>
              </Suspense>
              </LimiteDeErro>
            </motion.div>
          </AnimatePresence>
        </div>

        <Rodape />
        <BottomNav />
      </div>
    </MotionConfig>
  );
}