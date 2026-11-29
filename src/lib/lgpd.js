// Portabilidade (LGPD, art. 18, V): reúne todos os dados do usuário num arquivo JSON.
// O RLS do banco garante que cada consulta só devolve os dados de quem está logado.

export const TABELAS_EXPORTACAO = [
  ["perfil", "perfis"],
  ["fichas", "fichas"],
  ["exercicios_das_fichas", "ficha_exercicios"],
  ["series_registradas", "registros_carga"],
  ["recordes", "recordes"],
  ["frequencia", "frequencia"],
  ["peso_corporal", "peso_corporal"],
  ["medidas_corporais", "medidas_corporais"],
  ["bioimpedancias", "bioimpedancias"],
  ["calculos_de_gordura_corporal", "avaliacoes_bf"],
  ["refeicoes", "refeicoes"],
  ["uso_da_ia", "ia_uso"],
  ["hidratacao_registros", "hidratacao_registros"],
  ["hidratacao_metas", "hidratacao_metas"],
  ["fotos_de_progresso", "fotos_progresso"],
  ["grupos_do_ranking", "grupo_membros"],
  ["grupos", "grupos"],
  ["lembretes_preferencias", "lembretes_config"],
  ["aparelhos_para_lembretes", "push_inscricoes"],
  ["treino_antigo", "treino_itens"],
];

const PAGINA = 1000; // o Supabase devolve no máximo 1000 linhas por consulta

export async function buscarTudo(supabase, tabela) {
  const linhas = [];
  for (let de = 0; ; de += PAGINA) {
    const { data, error } = await supabase.from(tabela).select("*").range(de, de + PAGINA - 1);
    if (error) throw error;
    linhas.push(...(data ?? []));
    if (!data || data.length < PAGINA) return linhas;
  }
}

export async function montarExportacao(supabase, user, { aoAvancar } = {}) {
  const dados = {};
  let i = 0;
  for (const [nome, tabela] of TABELAS_EXPORTACAO) {
    aoAvancar?.(++i / (TABELAS_EXPORTACAO.length + 1));
    dados[nome] = await buscarTudo(supabase, tabela);
  }

  // Links temporários (7 dias) para baixar as fotos de progresso
  const caminhos = dados.fotos_de_progresso.map((f) => f.caminho);
  if (caminhos.length) {
    const { data } = await supabase.storage.from("progresso").createSignedUrls(caminhos, 7 * 24 * 3600);
    const links = new Map((data ?? []).map((l) => [l.path, l.signedUrl]));
    dados.fotos_de_progresso = dados.fotos_de_progresso.map((f) => ({ ...f, link_para_baixar_7_dias: links.get(f.caminho) ?? null }));
  }
  aoAvancar?.(1);

  return {
    sobre: "Exportação dos seus dados no GymRank (LGPD, art. 18). Datas no formato AAAA-MM-DD; pesos em kg; medidas em cm.",
    gerado_em: new Date().toISOString(),
    conta: { id: user.id, email: user.email, criada_em: user.created_at, nome: user.user_metadata?.nome ?? null },
    ...dados,
  };
}

export function baixarJSON(objeto, nomeArquivo) {
  const blob = new Blob([JSON.stringify(objeto, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nomeArquivo;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Apaga todos os arquivos da pasta do usuário no Storage (antes de excluir a conta)
export async function apagarFotos(supabase, uid, caminhosConhecidos = []) {
  const { data, error } = await supabase.storage.from("progresso").list(uid, { limit: 1000 });
  if (error) throw error;
  const caminhos = [...new Set([...(data ?? []).map((f) => `${uid}/${f.name}`), ...caminhosConhecidos])];
  if (!caminhos.length) return 0;
  const { error: e } = await supabase.storage.from("progresso").remove(caminhos);
  if (e) throw e;
  return caminhos.length;
}