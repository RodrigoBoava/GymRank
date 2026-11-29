import { GRUPOS } from "../data/exercicios";

// Índice do catálogo: (grupo + nome) -> grupo e subdivisão anatômica
const indice = new Map();
for (const g of GRUPOS) {
  for (const s of g.subgrupos) {
    for (const nome of s.exercicios) indice.set(`${g.id}|${nome}`, { grupoId: g.id, grupo: g.nome, subgrupo: s.nome, nome });
  }
}

export function infoDoExercicio(grupoId, nome) {
  return indice.get(`${grupoId}|${nome}`) ?? { grupoId, grupo: grupoId, subgrupo: "", nome };
}

// As descrições (46 KB) só são baixadas quando precisam: ao adicionar/trocar um exercício
// ou salvar uma ficha sugerida. Devolve uma função nome -> equipamento.
export async function carregarEquipamentos() {
  const { DESCRICOES } = await import("../data/descricoes");
  return (nome) => DESCRICOES[nome]?.equipamento ?? "";
}

export const nomeDoGrupo = (grupoId) => GRUPOS.find((g) => g.id === grupoId)?.nome ?? grupoId;
