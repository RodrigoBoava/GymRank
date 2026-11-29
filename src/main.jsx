import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import "./index.css";
import App from "./App.jsx";
import { AuthProvider } from "./context/AuthContext";
import LimiteDeErro from "./components/LimiteDeErro";
import { recarregarUmaVez } from "./lib/recarregar.js";

// Depois de um deploy novo, quem estava com a versão antiga aberta pede arquivos que não existem mais:
// o Vite avisa com este evento e a página recarrega sozinha (uma vez) para buscar a versão nova.
window.addEventListener("vite:preloadError", (evento) => {
  if (recarregarUmaVez()) evento.preventDefault();
});

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <BrowserRouter>
      <LimiteDeErro>
        <AuthProvider>
          <App />
        </AuthProvider>
      </LimiteDeErro>
    </BrowserRouter>
  </StrictMode>
);