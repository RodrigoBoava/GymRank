import { useState } from "react";
import { Link } from "react-router-dom";
import { Eye, EyeOff, KeyRound, Loader2, Lock, Mail, ShieldCheck } from "lucide-react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../context/AuthContext";

const EMAIL_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function Aviso({ tipo, texto }) {
  if (!texto) return null;
  return (
    <p role="status" className={`rounded-lg border px-3 py-2 text-sm ${tipo === "erro" ? "border-red-400/30 bg-red-400/10 text-red-200" : "border-ok-500/30 bg-ok-500/10 text-ok-400"}`}>
      {texto}
    </p>
  );
}

const classeCampo = "min-h-12 w-full rounded-xl border border-white/10 bg-ink-900 px-4 text-base text-white outline-none placeholder:text-zinc-500 focus:border-brand-500";

function TrocarEmail({ emailAtual }) {
  const [email, setEmail] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState({ tipo: "", texto: "" });

  async function enviar(e) {
    e.preventDefault();
    const novo = email.trim().toLowerCase();
    if (!EMAIL_VALIDO.test(novo)) return setAviso({ tipo: "erro", texto: "Digite um e-mail válido." });
    if (novo === emailAtual?.toLowerCase()) return setAviso({ tipo: "erro", texto: "Esse já é o seu e-mail atual." });
    setEnviando(true);
    const { error } = await supabase.auth.updateUser({ email: novo }, { emailRedirectTo: `${window.location.origin}/perfil` });
    setEnviando(false);
    if (error) {
      const msg = /already|registered|exists/i.test(error.message) ? "Esse e-mail já está em uso por outra conta."
        : /rate|seconds|limit/i.test(error.message) ? "Muitas tentativas. Espere alguns minutos e tente de novo."
        : "Não foi possível mudar o e-mail. Tente de novo.";
      return setAviso({ tipo: "erro", texto: msg });
    }
    setEmail("");
    setAviso({ tipo: "ok", texto: `Enviamos um link de confirmação para ${novo}. A troca só vale depois que você clicar nele (confira também o e-mail atual, que pode receber um aviso).` });
  }

  return (
    <form onSubmit={enviar} className="space-y-3" aria-labelledby="titulo-trocar-email">
      <h3 id="titulo-trocar-email" className="flex items-center gap-2 font-semibold"><Mail className="size-4 text-brand-400" aria-hidden="true" /> Mudar e-mail</h3>
      <p className="text-sm text-zinc-400">E-mail atual: <span className="text-zinc-200">{emailAtual}</span></p>
      <label htmlFor="novo-email" className="sr-only">Novo e-mail</label>
      <input id="novo-email" type="email" autoComplete="email" inputMode="email" placeholder="Novo e-mail" value={email}
        onChange={(e) => { setEmail(e.target.value); setAviso({ tipo: "", texto: "" }); }} className={classeCampo} />
      <button type="submit" disabled={enviando || !email.trim()} className="btn-primary w-full disabled:opacity-50">
        {enviando && <Loader2 className="size-5 animate-spin" aria-hidden="true" />} Enviar link de confirmação
      </button>
      <Aviso {...aviso} />
    </form>
  );
}

function TrocarSenha({ email }) {
  const [atual, setAtual] = useState("");
  const [nova, setNova] = useState("");
  const [confirmar, setConfirmar] = useState("");
  const [mostrar, setMostrar] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [aviso, setAviso] = useState({ tipo: "", texto: "" });
  const limpar = (fn) => (e) => { fn(e.target.value); setAviso({ tipo: "", texto: "" }); };

  async function salvar(e) {
    e.preventDefault();
    if (nova.length < 8) return setAviso({ tipo: "erro", texto: "A nova senha precisa ter pelo menos 8 caracteres." });
    if (nova !== confirmar) return setAviso({ tipo: "erro", texto: "As duas senhas novas não são iguais." });
    if (nova === atual) return setAviso({ tipo: "erro", texto: "A nova senha precisa ser diferente da atual." });
    setSalvando(true);
    // Confere a senha atual antes de trocar (protege quem deixou o celular desbloqueado)
    const { error: erroAtual } = await supabase.auth.signInWithPassword({ email, password: atual });
    if (erroAtual) { setSalvando(false); return setAviso({ tipo: "erro", texto: "A senha atual está incorreta." }); }
    const { error } = await supabase.auth.updateUser({ password: nova });
    setSalvando(false);
    if (error) {
      const msg = /weak|short|least/i.test(error.message) ? "Senha fraca. Use pelo menos 8 caracteres, misturando letras e números."
        : /same|different/i.test(error.message) ? "A nova senha precisa ser diferente da atual."
        : "Não foi possível trocar a senha. Tente de novo.";
      return setAviso({ tipo: "erro", texto: msg });
    }
    setAtual(""); setNova(""); setConfirmar("");
    setAviso({ tipo: "ok", texto: "Senha alterada! Use a nova senha no próximo login." });
  }

  const Olho = mostrar ? EyeOff : Eye;
  return (
    <form onSubmit={salvar} className="space-y-3" aria-labelledby="titulo-trocar-senha">
      <div className="flex items-center justify-between gap-2">
        <h3 id="titulo-trocar-senha" className="flex items-center gap-2 font-semibold"><KeyRound className="size-4 text-brand-400" aria-hidden="true" /> Mudar senha</h3>
        <button type="button" onClick={() => setMostrar(!mostrar)} aria-label={mostrar ? "Ocultar senhas" : "Mostrar senhas"}
          className="grid size-10 place-items-center rounded-lg text-zinc-400 hover:bg-white/5 hover:text-white">
          <Olho className="size-5" aria-hidden="true" />
        </button>
      </div>
      {/* Campo de usuário oculto: ajuda o gerenciador de senhas do celular a salvar a senha certa */}
      <input type="email" autoComplete="username" value={email ?? ""} readOnly hidden />
      <label htmlFor="senha-atual" className="sr-only">Senha atual</label>
      <input id="senha-atual" type={mostrar ? "text" : "password"} autoComplete="current-password" placeholder="Senha atual" value={atual} onChange={limpar(setAtual)} className={classeCampo} />
      <label htmlFor="senha-nova" className="sr-only">Nova senha</label>
      <input id="senha-nova" type={mostrar ? "text" : "password"} autoComplete="new-password" placeholder="Nova senha (mínimo 8 caracteres)" value={nova} onChange={limpar(setNova)} className={classeCampo} />
      <label htmlFor="senha-confirmar" className="sr-only">Repita a nova senha</label>
      <input id="senha-confirmar" type={mostrar ? "text" : "password"} autoComplete="new-password" placeholder="Repita a nova senha" value={confirmar} onChange={limpar(setConfirmar)} className={classeCampo} />
      <button type="submit" disabled={salvando || !atual || !nova || !confirmar} className="btn-primary w-full disabled:opacity-50">
        {salvando ? <Loader2 className="size-5 animate-spin" aria-hidden="true" /> : <Lock className="size-5" aria-hidden="true" />} Salvar nova senha
      </button>
      <p className="text-xs text-zinc-500">
        Esqueceu a senha atual? <Link to="/esqueci-senha" className="inline-flex min-h-8 items-center font-semibold text-brand-400 hover:underline">Receber link por e-mail</Link>
      </p>
      <Aviso {...aviso} />
    </form>
  );
}

export default function SegurancaConta() {
  const { user } = useAuth();
  if (!user) return null;
  return (
    <section id="seguranca" aria-labelledby="titulo-seguranca" className="scroll-mt-24 space-y-6 rounded-2xl border border-white/10 bg-ink-900/60 p-6">
      <div>
        <h2 id="titulo-seguranca" className="flex items-center gap-2 font-display text-2xl font-extrabold uppercase tracking-wide">
          <ShieldCheck className="size-5 text-brand-400" aria-hidden="true" /> Conta e segurança
        </h2>
        <p className="mt-1 text-sm text-zinc-400">Troque o e-mail de acesso ou a sua senha.</p>
      </div>
      <TrocarEmail emailAtual={user.email} />
      <div className="border-t border-white/10" />
      <TrocarSenha email={user.email} />
    </section>
  );
}
