import { addDias, fromISO, toISO } from "./datas.js";

// Uma ficha costuma render de 6 a 8 semanas. Depois disso, o corpo se adapta e vale variar
// os exercícios complementares (os principais continuam, para seguir progredindo a carga).
export const SEMANAS_MIN = 6;
export const SEMANAS_MAX = 8;
export const TREINOS_MIN = 12; // com 6 semanas, só sugere se a ficha foi realmente usada
export const ADIAR_DIAS = 14;
export const TREINOS_PARA_SUBIR = 24; // iniciante com 24+ treinos na ficha pode passar para intermediário

const chave = (uid) => `gymrank:renovacao:v1:${uid}`;

export function lerAdiamento(uid, armazenamento = globalThis.localStorage) {
  try { return armazenamento.getItem(chave(uid)); } catch { return null; }
}

export function adiarRenovacao(uid, hoje, armazenamento = globalThis.localStorage) {
  const ate = addDias(hoje, ADIAR_DIAS);
  try { armazenamento.setItem(chave(uid), ate); } catch { /* sem armazenamento: só não lembra */ }
  return ate;
}

/**
 * fichas: [{ origem, criado_em, nivel }]
 * frequencia: [{ data, status }]
 * Retorna null quando não é hora; senão { semanas, treinos, nivelAtual, proximoNivel, desde }.
 */
export function avaliarRenovacao({ fichas = [], frequencia = [], hoje, adiadoAte = null }) {
  const sugeridas = fichas.filter((x) => x.origem === "sugerida" && x.criado_em);
  if (!sugeridas.length) return null;
  if (adiadoAte && hoje < adiadoAte) return null;

  // A ficha conta a partir da mais recente (renovar recomeça a contagem)
  const desde = sugeridas.map((x) => toISO(new Date(x.criado_em))).sort().at(-1);
  const dias = Math.floor((fromISO(hoje) - fromISO(desde)) / 86400000);
  const semanas = Math.floor(dias / 7);
  const treinos = frequencia.filter((r) => r.status === "treinou" && r.data >= desde && r.data <= hoje).length;

  const hora = semanas >= SEMANAS_MAX || (semanas >= SEMANAS_MIN && treinos >= TREINOS_MIN);
  if (!hora) return null;

  const nivelAtual = sugeridas.find((x) => x.nivel)?.nivel ?? null;
  const proximoNivel = nivelAtual === "iniciante" && treinos >= TREINOS_PARA_SUBIR ? "intermediario" : nivelAtual;
  return { semanas, treinos, nivelAtual, proximoNivel, desde };
}