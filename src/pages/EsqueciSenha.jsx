import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Mail, Loader2, MailCheck } from "lucide-react";
import { supabase } from "../lib/supabase";
import { traduzirErro } from "../lib/erros";
import AuthLayout from "../components/AuthLayout";
import Campo from "../components/Campo";

// Passo 1: a pessoa informa o e-mail e recebe um link para criar uma nova senha
export default function EsqueciSenha() {
  const { state } = useLocation();
  const [email, setEmail] = useState(state?.email ?? "");
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [enviado, setEnviado] = useState(false);

  async function enviar(e) {
    e.preventDefault();
    setErro("");
    setEnviando(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/nova-senha`,
    });
    setEnviando(false);

    // Por segurança, a tela de sucesso é a mesma exista ou não uma conta com esse e-mail.
    // Só mostramos erro quando é algo que a pessoa pode resolver (limite de envios, e-mail inválido, conexão).
    if (error) return setErro(traduzirErro(error.message));
    setEnviado(true);
  }

  if (enviado) {
    return (
      <AuthLayout
        titulo="Verifique seu e-mail"
        subtitulo="O link está a caminho."
        rodape={<Link to="/login" className="font-semibold text-brand-400 hover:underline">Voltar para o login</Link>}
      >
        <div className="flex flex-col items-center gap-4 text-center">
          <MailCheck className="size-14 text-brand-400" />
          <p className="text-zinc-300">
            Se existir uma conta com <strong>{email.trim()}</strong>, você vai receber um link para criar uma nova senha.
          </p>
          <p className="text-sm text-zinc-500">
            Não chegou em alguns minutos? Confira a caixa de spam ou{" "}
            <button onClick={() => setEnviado(false)} className="font-semibold text-brand-400 hover:underline">
              tente de novo
            </button>
            .
          </p>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      titulo="Esqueceu a senha?"
      subtitulo="Informe seu e-mail e enviaremos um link para criar uma nova."
      rodape={
        <>
          Lembrou?{" "}
          <Link to="/login" className="font-semibold text-brand-400 hover:underline">Entrar</Link>
        </>
      }
    >
      <form onSubmit={enviar} className="space-y-4">
        <Campo
          id="email" label="E-mail" icone={Mail} type="email" autoComplete="email" autoFocus
          placeholder="voce@email.com" value={email} onChange={(e) => setEmail(e.target.value)} required
        />

        {erro && (
          <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">
            {erro}
          </p>
        )}

        <button type="submit" disabled={enviando} className="btn-primary w-full disabled:opacity-60">
          {enviando && <Loader2 className="size-5 animate-spin" />}
          {enviando ? "Enviando..." : "Enviar link"}
        </button>
      </form>
    </AuthLayout>
  );
}