import { useCallback, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AlertTriangle, Download, Loader2, ShieldCheck, Trash2 } from "lucide-react";
import Folha from "./Folha";
import { useAuth } from "../context/AuthContext";
import { supabase } from "../lib/supabase.js";
import { hojeISO } from "../lib/datas.js";
import { apagarFotos, baixarJSON, montarExportacao } from "../lib/lgpd.js";
import { limparDadosLocais } from "../lib/dadosLocais.js";

const PALAVRA = "EXCLUIR";

// Direitos do titular (LGPD, art. 18): acesso e portabilidade dos dados, e eliminação da conta
export default function PrivacidadeDados() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [progresso, setProgresso] = useState(null);
  const [erroExport, setErroExport] = useState("");
  const [excluindo, setExcluindo] = useState(false);
  const [senha, setSenha] = useState("");
  const [confirmacao, setConfirmacao] = useState("");
  const [etapa, setEtapa] = useState("");
  const [erro, setErro] = useState("");
  const fechar = useCallback(() => { if (!etapa) setExcluindo(false); }, [etapa]);

  async function exportar() {
    setErroExport("");
    setProgresso(0);
    try {
      const dados = await montarExportacao(supabase, user, { aoAvancar: setProgresso });
      baixarJSON(dados, `gymrank-meus-dados-${hojeISO()}.json`);
    } catch {
      setErroExport("Não foi possível gerar o arquivo. Verifique sua conexão e tente de novo.");
    } finally {
      setProgresso(null);
    }
  }

  async function excluir(e) {
    e.preventDefault();
    setErro("");
    if (confirmacao.trim().toUpperCase() !== PALAVRA) return setErro(`Digite ${PALAVRA} para confirmar.`);
    if (!senha) return setErro("Digite sua senha.");
    try {
      setEtapa("Confirmando sua senha…");
      const { error: eSenha } = await supabase.auth.signInWithPassword({ email: user.email, password: senha });
      if (eSenha) { setEtapa(""); return setErro("Senha incorreta."); }

      setEtapa("Apagando suas fotos…");
      const { data: fotos } = await supabase.from("fotos_progresso").select("caminho");
      await apagarFotos(supabase, user.id, (fotos ?? []).map((f) => f.caminho));

      setEtapa("Apagando sua conta…");
      const { error } = await supabase.rpc("excluir_minha_conta");
      if (error) throw error;

      limparDadosLocais();
      await supabase.auth.signOut({ scope: "local" }).catch(() => {});
      navigate("/", { replace: true, state: { contaExcluida: true } });
    } catch {
      setEtapa("");
      setErro("Não foi possível concluir a exclusão. Nada foi perdido além do que já foi apagado; tente de novo.");
    }
  }

  return (
    <section id="privacidade" className="scroll-mt-24 rounded-2xl border border-white/10 bg-ink-900/60 p-6" aria-label="Privacidade e dados">
      <h2 className="flex items-center gap-2 text-lg font-bold"><ShieldCheck className="size-5 text-ok-400" /> Privacidade e seus dados</h2>
      <p className="mt-1 text-sm text-zinc-400">
        Pela LGPD, você pode baixar tudo o que guardamos sobre você e excluir sua conta quando quiser.{" "}
        <Link to="/privacidade" className="font-semibold text-brand-400 hover:underline">Ler a política de privacidade</Link>.
      </p>

      <div className="mt-5 space-y-3">
        <div className="rounded-xl bg-white/5 p-4">
          <p className="font-semibold">Baixar meus dados</p>
          <p className="mt-1 text-sm text-zinc-400">
            Um arquivo JSON com perfil, fichas, séries, recordes, frequência, peso, medidas, avaliações corporais, refeições, água e grupos.
            As fotos vêm como links válidos por 7 dias.
          </p>
          <button onClick={exportar} disabled={progresso != null} className="btn-ghost btn-sm mt-3">
            {progresso != null ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />}
            {progresso != null ? `Preparando… ${Math.round(progresso * 100)}%` : "Baixar arquivo"}
          </button>
          {erroExport && <p role="alert" className="mt-2 text-sm text-red-300">{erroExport}</p>}
        </div>

        <div id="excluir" className="scroll-mt-28 rounded-xl border border-red-500/25 p-4">
          <p className="font-semibold text-red-300">Excluir minha conta</p>
          <p className="mt-1 text-sm text-zinc-400">Apaga a conta e todos os dados de forma permanente.</p>
          <button onClick={() => { setErro(""); setSenha(""); setConfirmacao(""); setExcluindo(true); }} className="btn-ghost btn-sm mt-3 border-red-500/40! text-red-300!">
            <Trash2 className="size-4" /> Excluir conta
          </button>
        </div>
      </div>

      <Folha aberta={excluindo} onFechar={fechar} titulo="Excluir conta">
        <form onSubmit={excluir} className="space-y-4">
          <div className="flex gap-3 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-zinc-200">
            <AlertTriangle className="mt-0.5 size-5 shrink-0 text-red-300" />
            <div>
              <p className="font-semibold">Isso não pode ser desfeito.</p>
              <p className="mt-1 text-zinc-300">
                Serão apagados: perfil, fichas, séries, recordes, frequência, peso, medidas, avaliações corporais, fotos, refeições, hidratação, seus pontos no ranking
                e os grupos que você criou (os membros deles também perdem o grupo).
              </p>
              <p className="mt-1 text-zinc-400">Se quiser guardar uma cópia, baixe seus dados antes.</p>
            </div>
          </div>
          <label className="flex flex-col gap-1 text-sm font-medium text-zinc-300">
            Sua senha
            <input type="password" autoComplete="current-password" value={senha} onChange={(e) => setSenha(e.target.value)}
              className="min-h-11 rounded-xl border border-white/10 bg-ink-900 px-3 text-base text-white outline-none focus:border-red-400" />
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium text-zinc-300">
            Digite {PALAVRA} para confirmar
            <input value={confirmacao} onChange={(e) => setConfirmacao(e.target.value)} autoCapitalize="characters" autoComplete="off"
              className="min-h-11 rounded-xl border border-white/10 bg-ink-900 px-3 text-base uppercase text-white outline-none focus:border-red-400" />
          </label>
          {erro && <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">{erro}</p>}
          <button type="submit" disabled={!!etapa} className="btn-primary w-full bg-red-600! text-white! hover:bg-red-500!">
            {etapa ? <><Loader2 className="size-5 animate-spin" /> {etapa}</> : <><Trash2 className="size-5" /> Excluir definitivamente</>}
          </button>
        </form>
      </Folha>
    </section>
  );
}