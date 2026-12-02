// Marca de "treino finalizado" por pessoa, dia e ficha (guardada no aparelho).
// Os registros de séries continuam no servidor; isto só guarda o momento em que a pessoa encerrou o treino.
const chave = (uid, data, fichaId) => `gymrank:finalizado:${uid}:${data}:${fichaId}`;
const PREFIXO = (uid) => `gymrank:finalizado:${uid}:`;
const DIAS_GUARDADOS = 14;

/** Momento em que o treino foi finalizado (ISO) ou null */
export function lerFinalizado(uid, data, fichaId) {
  if (!uid || !data || !fichaId) return null;
  try {
    const v = JSON.parse(localStorage.getItem(chave(uid, data, fichaId)) ?? "null");
    return typeof v?.em === "string" ? v.em : null;
  } catch {
    return null;
  }
}

/** Marca o treino como finalizado agora (e apaga marcas com mais de 2 semanas) */
export function marcarFinalizado(uid, data, fichaId, agora = new Date()) {
  if (!uid || !data || !fichaId) return null;
  const em = agora.toISOString();
  try {
    localStorage.setItem(chave(uid, data, fichaId), JSON.stringify({ em }));
    const limite = new Date(agora.getTime() - DIAS_GUARDADOS * 864e5).toISOString().slice(0, 10);
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (!k?.startsWith(PREFIXO(uid))) continue;
      const dia = k.slice(PREFIXO(uid).length, PREFIXO(uid).length + 10);
      if (dia < limite) localStorage.removeItem(k);
    }
  } catch { /* sem armazenamento: vale só enquanto a tela estiver aberta */ }
  return em;
}

/** Desfaz a finalização (a pessoa quer continuar treinando) */
export function desmarcarFinalizado(uid, data, fichaId) {
  try { localStorage.removeItem(chave(uid, data, fichaId)); } catch { /* ignore */ }
}

const FMT_HORA = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit" });
export const horaDe = (iso) => (iso ? FMT_HORA.format(new Date(iso)) : "");
