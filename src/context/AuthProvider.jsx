import { useCallback, useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { limparDadosLocais } from "../lib/dadosLocais";
import { AuthContext } from "./AuthContext";

async function buscarPerfil() {
  const { data } = await supabase.from("perfis").select("*").maybeSingle();
  return data ?? null;
}

export default function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [carregando, setCarregando] = useState(true);
  // Perfil guardado junto com o usuário a que pertence: ao trocar de conta (ou sair),
  // o perfil antigo deixa de valer na hora, sem precisar zerar o estado num efeito
  const [carregado, setCarregado] = useState({ uid: null, perfil: null });

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setUser(data.session?.user ?? null);
      setCarregando(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((evento, session) => {
      // Saiu (por botão, em outra aba ou porque a sessão expirou): apaga o cache pessoal do aparelho
      if (evento === "SIGNED_OUT") limparDadosLocais();
      setUser(session?.user ?? null);
    });

    return () => listener.subscription.unsubscribe();
  }, []);

  const uid = user?.id ?? null;
  const perfil = uid && carregado.uid === uid ? carregado.perfil : null;
  const perfilCarregando = Boolean(uid) && carregado.uid !== uid;

  useEffect(() => {
    if (!uid) return;
    let ativo = true;
    buscarPerfil().then((p) => {
      if (ativo) setCarregado({ uid, perfil: p });
    });
    return () => {
      ativo = false;
    };
  }, [uid]);

  const recarregarPerfil = useCallback(async () => {
    if (!uid) return;
    const p = await buscarPerfil();
    setCarregado({ uid, perfil: p });
  }, [uid]);

  const sair = async () => {
    limparDadosLocais();
    // Este aparelho para de receber os lembretes da conta que está saindo
    await import("../lib/notificacoes").then((m) => m.esquecerAparelhoAoSair()).catch(() => {});
    await supabase.auth.signOut();
  };

  return (
    <AuthContext.Provider value={{ user, carregando, sair, perfil, perfilCarregando, recarregarPerfil }}>
      {children}
    </AuthContext.Provider>
  );
}
