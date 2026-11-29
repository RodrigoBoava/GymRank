import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Lock, Eye, EyeOff, Loader2, LinkIcon } from "lucide-react";
import { supabase } from "../lib/supabase";
import { traduzirErro } from "../lib/erros";
import { useAuth } from "../context/AuthContext";
import AuthLayout from "../components/AuthLayout";
import Campo from "../components/Campo";

// Se o link expirou ou já foi usado, o Supabase devolve o erro no endereço (#error=...)
function erroDoLink() {
  const params = new URLSearchParams(window.location.hash.slice(1) || window.location.search.slice(1));
  return params.get("error_code") || params.get("error");
}

// Passo 2: aberta pelo link do e-mail. O Supabase já faz o login temporário a partir do link,
// então aqui só falta escolher a nova senha.
export default function NovaSenha() {
  const navigate = useNavigate();
  const { user, carregando } = useAuth();
  const [linkComErro] = useState(erroDoLink);
  const [senha, setSenha] = useState("");
  const [confirmar, setConfirmar] = useState("");
  const [mostrar, setMostrar] = useState(false);
  const [erro, setErro] = useState("");
  const [salvando, setSalvando] = useState(false);

  async function salvar(e) {
    e.preventDefault();
    setErro("");
    if (senha.length < 8) return setErro("A senha precisa ter pelo menos 8 caracteres.");
    if (senha !== confirmar) return setErro("As senhas não são iguais.");

    setSalvando(true);
    const { error } = await supabase.auth.updateUser({ password: senha });
    setSalvando(false);

    if (error) return setErro(traduzirErro(error.message));
    navigate("/painel", { replace: true });
  }

  if (carregando) {
    return (
      <div className="grid min-h-svh place-items-center text-zinc-400" role="status">
        <Loader2 className="size-8 animate-spin text-brand-500" />
        <span className="sr-only">Verificando o link</span>
      </div>
    );
  }

  if (linkComErro || !user) {
    return (
      <AuthLayout
        titulo="Link inválido"
        subtitulo="Este link expirou ou já foi usado."
        rodape={<Link to="/login" className="font-semibold text-brand-400 hover:underline">Voltar para o login</Link>}
      >
        <div className="flex flex-col items-center gap-4 text-center">
          <LinkIcon className="size-12 text-zinc-500" />
          <p className="text-zinc-300">Por segurança, cada link funciona uma vez só e por tempo limitado. Peça um novo.</p>
          <Link to="/esqueci-senha" className="btn-primary w-full">Pedir novo link</Link>
        </div>
      </AuthLayout>
    );
  }

  const botaoMostrar = (
    <button
      type="button" onClick={() => setMostrar(!mostrar)}
      aria-label={mostrar ? "Ocultar senha" : "Mostrar senha"}
      className="-mr-2.5 grid size-10 place-items-center rounded-lg text-zinc-500 hover:bg-white/5 hover:text-white"
    >
      {mostrar ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
    </button>
  );

  return (
    <AuthLayout titulo="Crie uma nova senha" subtitulo={`Para a conta ${user.email}`}>
      <form onSubmit={salvar} className="space-y-4">
        <Campo
          id="nova-senha" label="Nova senha" icone={Lock} type={mostrar ? "text" : "password"}
          autoComplete="new-password" placeholder="Mínimo de 8 caracteres" autoFocus
          value={senha} onChange={(e) => setSenha(e.target.value)} required direita={botaoMostrar}
        />
        <Campo
          id="confirmar-senha" label="Confirmar nova senha" icone={Lock} type={mostrar ? "text" : "password"}
          autoComplete="new-password" placeholder="Repita a senha"
          value={confirmar} onChange={(e) => setConfirmar(e.target.value)} required
        />

        {erro && (
          <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">
            {erro}
          </p>
        )}

        <button type="submit" disabled={salvando} className="btn-primary w-full disabled:opacity-60">
          {salvando && <Loader2 className="size-5 animate-spin" />}
          {salvando ? "Salvando..." : "Salvar nova senha"}
        </button>
      </form>
    </AuthLayout>
  );
}