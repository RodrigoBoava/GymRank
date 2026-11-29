import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { LazyMotion } from "framer-motion";
import "./index.css";
import App from "./App.jsx";
import { AuthProvider } from "./context/AuthContext";
import LimiteDeErro from "./components/LimiteDeErro";
import { recarregarUmaVez } from "./lib/recarregar.js";

// Depois de um deploy novo, quem estava com a versão antiga aberta pede arquivos que não existem mais:
// o Vite avisa com este evento e a página recarrega sozinha (uma vez) para buscar a versão nova.
// As animações começam com o mínimo e o restante do framer-motion chega logo depois
const carregarAnimacoes = () => import("./lib/recursosAnimacao.js").then((r) => r.default);

window.addEventListener("vite:preloadError", (evento) => {
  if (recarregarUmaVez()) evento.preventDefault();
});

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <BrowserRouter>
      <LimiteDeErro>
        <LazyMotion features={carregarAnimacoes} strict>
          <AuthProvider>
            <App />
          </AuthProvider>
        </LazyMotion>
      </LimiteDeErro>
    </BrowserRouter>
  </StrictMode>
);