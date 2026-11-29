import { Component } from "react";
import { RefreshCw, Home } from "lucide-react";
import { ehErroDeCarregamento, recarregarUmaVez } from "../lib/recarregar.js";

/**
 * Captura erros de qualquer tela e mostra uma mensagem com "Recarregar", em vez de tela branca.
 * Se o erro for um pedaço do site que não carregou (versão antiga depois de um deploy, ou internet
 * instável), recarrega sozinho uma vez para buscar a versão nova.
 */
export default class LimiteDeErro extends Component {
  state = { erro: null };

  static getDerivedStateFromError(erro) {
    return { erro };
  }

  componentDidCatch(erro, info) {
    if (ehErroDeCarregamento(erro) && recarregarUmaVez()) return;
    console.error("Erro na tela:", erro, info?.componentStack);
  }

  render() {
    if (!this.state.erro) return this.props.children;
    const carregamento = ehErroDeCarregamento(this.state.erro);
    return (
      <main className="mx-auto grid min-h-[60vh] max-w-md place-items-center px-4 py-16 text-center" role="alert">
        <div>
          <p className="text-5xl" aria-hidden="true">{carregamento ? "📶" : "⚠️"}</p>
          <h1 className="mt-4 font-display text-4xl font-extrabold uppercase tracking-wide">
            {carregamento ? "Não foi possível carregar" : "Algo deu errado"}
          </h1>
          <p className="mt-2 text-zinc-400">
            {carregamento
              ? "Pode ser a internet instável ou uma versão nova do GymRank. Recarregue para continuar."
              : "Esta tela teve um problema. Seus dados estão salvos. Recarregue para tentar de novo."}
          </p>
          <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row">
            <button onClick={() => window.location.reload()} className="btn-primary">
              <RefreshCw className="size-5" /> Recarregar
            </button>
            <a href="/" className="btn-ghost"><Home className="size-5" /> Ir para o início</a>
          </div>
        </div>
      </main>
    );
  }
}