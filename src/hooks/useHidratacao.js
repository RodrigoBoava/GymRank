import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "../lib/supabase.js";
import { useAuth } from "../context/AuthContext";
import { addDias, hojeISO } from "../lib/datas.js";
import {
  calcularMetaAgua, deveOferecerEstimativa, estatisticasSemana, metaDoDia, resumoDoDia, totalDoDia,
} from "../lib/hidratacao.js";

const ordenarRegistros = (a, b) => a.registrado_em.localeCompare(b.registrado_em);

// ----- Cache local: mostra os últimos dados na hora e atualiza em segundo plano -----
const chaveCache = (uid) => `gymrank:agua:v1:${uid}`;
function lerCache(uid) {
  try {
    const c = JSON.parse(localStorage.getItem(chaveCache(uid)) ?? "null");
    return c && Array.isArray(c.registros) && Array.isArray(c.metas) ? c : null;
  } catch {
    return null;
  }
}
function gravarCache(uid, dados) {
  try {
    localStorage.setItem(chaveCache(uid), JSON.stringify(dados));
  } catch {
    /* sem armazenamento (aba anônima cheia etc.): segue sem cache */
  }
}

// Acompanha a virada do dia no fuso do usuário (confere a cada minuto e ao voltar para a aba)
function useHoje() {
  const [hoje, setHoje] = useState(hojeISO());
  useEffect(() => {
    const conferir = () => setHoje((atual) => (atual === hojeISO() ? atual : hojeISO()));
    const t = setInterval(conferir, 60_000);
    document.addEventListener("visibilitychange", conferir);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", conferir);
    };
  }, []);
  return hoje;
}

export function useHidratacao() {
  const { user } = useAuth();
  const uid = user?.id;
  const hoje = useHoje();

  // Começa com o que estava salvo no aparelho (se houver): a seção aparece na hora
  const [cache] = useState(() => (uid ? lerCache(uid) : null));
  const [registros, setRegistros] = useState(cache?.registros ?? []);
  const [metas, setMetas] = useState(cache?.metas ?? []);
  const [dadosCorpo, setDadosCorpo] = useState(cache?.dadosCorpo ?? null);
  const [diasPlanejados, setDiasPlanejados] = useState(cache?.diasPlanejados ?? []);
  const [carregando, setCarregando] = useState(!cache);
  const [sincronizado, setSincronizado] = useState(false); // já veio a resposta do servidor?
  const [erro, setErro] = useState("");
  const [primeiroDia, setPrimeiroDia] = useState(cache?.primeiroDia ?? null);
  const [primeiraVez, setPrimeiraVez] = useState(false);
  const criandoMeta = useRef(false);

  // Tudo em paralelo, buscando só as colunas necessárias
  const buscar = useCallback(
    () => Promise.all([
      supabase.from("hidratacao_registros").select("id,data,quantidade_ml,registrado_em")
        .gte("data", addDias(hoje, -6)).order("registrado_em"),
      supabase.from("hidratacao_metas").select("vigente_desde,meta_ml,origem,estimativa_ml").order("vigente_desde"),
      supabase.from("perfis").select("peso_kg,nivel_atividade").eq("user_id", uid).maybeSingle(),
      supabase.from("hidratacao_registros").select("data").order("data").limit(1).maybeSingle(),
      supabase.from("fichas").select("dias_semana"),
    ]),
    [uid, hoje]
  );

  const aplicar = useCallback(([r, m, p, inicio, f]) => {
    if (r.error || m.error) {
      // Se já há dados do cache na tela, mantém e não mostra erro
      if (!cache) setErro("Não foi possível carregar sua hidratação. Tente atualizar a página.");
    } else {
      setRegistros(r.data ?? []);
      setMetas(m.data ?? []);
      setPrimeiroDia(inicio.data?.data ?? null);
      setErro("");
      setSincronizado(true);
    }
    setDadosCorpo(p.data ?? {});
    if (!f.error) setDiasPlanejados([...new Set((f.data ?? []).flatMap((x) => x.dias_semana ?? []))]);
    setCarregando(false);
  }, [cache]);

  const carregar = useCallback(async () => {
    if (uid) aplicar(await buscar());
  }, [uid, buscar, aplicar]);

  useEffect(() => {
    if (!uid) return;
    let ativo = true;
    buscar().then((r) => ativo && aplicar(r));
    return () => { ativo = false; };
  }, [uid, buscar, aplicar]);

  // Outro aparelho pode ter registrado água: recarrega ao voltar para a aba
  useEffect(() => {
    const aoVoltar = () => document.visibilityState === "visible" && carregar();
    document.addEventListener("visibilitychange", aoVoltar);
    return () => document.removeEventListener("visibilitychange", aoVoltar);
  }, [carregar]);

  // Guarda o estado atual no aparelho para a próxima abertura
  useEffect(() => {
    if (!uid || !sincronizado) return;
    gravarCache(uid, { registros, metas, dadosCorpo, diasPlanejados, primeiroDia });
  }, [uid, sincronizado, registros, metas, dadosCorpo, diasPlanejados, primeiroDia]);

  // ----- Meta -----
  const sugestao = useMemo(
    () => calcularMetaAgua({
      peso_kg: dadosCorpo?.peso_kg,
      treinosPorSemana: diasPlanejados.length,
      nivel_atividade: dadosCorpo?.nivel_atividade,
    }),
    [dadosCorpo, diasPlanejados.length]
  );

  const metaAtual = metaDoDia(metas, hoje);
  const meta_ml = metaAtual?.meta_ml ?? sugestao.meta_ml;

  // Grava a meta a partir de hoje, junto com a estimativa do momento (para saber depois se os dados mudaram)
  const definirMeta = useCallback(async (valor, origem) => {
    const linha = { user_id: uid, vigente_desde: hoje, meta_ml: valor, origem, estimativa_ml: sugestao.meta_ml };
    const { error } = await supabase.from("hidratacao_metas").upsert(linha, { onConflict: "user_id,vigente_desde" });
    if (error) throw error;
    setMetas((a) => [...a.filter((x) => x.vigente_desde !== hoje), linha].sort((x, y) => x.vigente_desde.localeCompare(y.vigente_desde)));
  }, [uid, hoje, sugestao.meta_ml]);

  // Primeira visita: grava a estimativa como meta inicial (ela fica no histórico)
  // Decisões que gravam no banco só depois da resposta do servidor (nunca com base no cache)
  const pronto = sincronizado && dadosCorpo != null && !erro;
  useEffect(() => {
    if (!pronto || metas.length > 0 || criandoMeta.current) return;
    criandoMeta.current = true;
    definirMeta(sugestao.meta_ml, "sugerida")
      .then(() => setPrimeiraVez(true))
      .catch(() => {})
      .finally(() => {
        criandoMeta.current = false;
      });
  }, [pronto, metas.length, sugestao.meta_ml, definirMeta]);

  // Nova estimativa (peso ou frequência mudaram): oferecida, nunca aplicada sozinha
  const novaEstimativa = pronto && deveOferecerEstimativa(metaAtual, sugestao) ? sugestao.meta_ml : null;

  const aceitarEstimativa = () => definirMeta(sugestao.meta_ml, "sugerida");
  // Manter: registra a decisão (mesma meta, estimativa atualizada), vale em todos os aparelhos
  const manterMeta = () => definirMeta(metaAtual.meta_ml, metaAtual.origem);

  // ----- Registros -----
  const registrosHoje = useMemo(() => registros.filter((r) => r.data === hoje), [registros, hoje]);
  const consumido = totalDoDia(registros, hoje);
  const resumo = resumoDoDia(consumido, meta_ml);

  const adicionar = async (ml) => {
    const antes = consumido;
    const { data, error } = await supabase.from("hidratacao_registros")
      .insert({ user_id: uid, data: hoje, quantidade_ml: ml, registrado_em: new Date().toISOString() })
      .select("id,data,quantidade_ml,registrado_em").single();
    if (error) throw error;
    setRegistros((a) => [...a, data].sort(ordenarRegistros));
    setPrimeiroDia((p) => (!p || data.data < p ? data.data : p));
    return { id: data.id, antes, depois: antes + ml };
  };

  const editar = async (id, campos) => {
    const { data, error } = await supabase.from("hidratacao_registros").update(campos).eq("id", id)
      .select("id,data,quantidade_ml,registrado_em").single();
    if (error) throw error;
    setRegistros((a) => a.map((x) => (x.id === id ? data : x)).sort(ordenarRegistros));
  };

  const excluir = async (id) => {
    const { error } = await supabase.from("hidratacao_registros").delete().eq("id", id);
    if (error) throw error;
    setRegistros((a) => a.filter((x) => x.id !== id));
  };

  const semana = useMemo(
    () => estatisticasSemana({ registros, metas, hoje, metaPadrao: meta_ml, primeiroDia }),
    [registros, metas, hoje, meta_ml, primeiroDia]
  );

  return {
    hoje, carregando, erro,
    sugestao, metaAtual, meta_ml, resumo, registrosHoje, semana,
    primeiraVez, dispensarBoasVindas: () => setPrimeiraVez(false),
    novaEstimativa, aceitarEstimativa, manterMeta, definirMeta,
    adicionar, editar, excluir, recarregar: carregar,
  };
}