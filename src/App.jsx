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
const Ranking = lazy(() => import("./pages/Ranking"));
const Calorias = lazy(() => import("./pages/Calorias"));
const Login = lazy(() => import("./pages/Login"));
const Cadastro = lazy(() => import("./pages/Cadastro"));
const EsqueciSenha = lazy(() => import("./pages/EsqueciSenha"));
const NovaSenha = lazy(() => import("./pages/NovaSenha"));
const Privacidade = lazy(() => import("./pages/Privacidade"));
const SugestaoTreino = lazy(() => import("./pages/SugestaoTreino"));
const Painel = lazy(() => import("./pages/Painel"));
const Exercicios = lazy(() => import("./pages/Exercicios"));
const Treino = lazy(() => import("./pages/Treino"));
const Ficha = lazy(() => import("./pages/Ficha"));
const Perfil = lazy(() => import("./pages/Perfil"));
const Onboarding = lazy(() => import("./pages/Onboarding"));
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
  }, [location.pathname]);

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