import { arredondar, num } from "./cargas.js";

// =====================================================================
// Sugestão de carga para o próximo treino ("progressão dupla").
//
// 1. Bateu as repetições-alvo em TODAS as séries da última vez -> sobe a carga
//    no menor salto prático do equipamento.
// 2. Ficou perto (faltaram poucas repetições) -> mantém a carga e busca as reps.
// 3. Ficou bem abaixo do alvo -> sugere reduzir ~10% para treinar na faixa certa.
//
// Tudo é calculado na MESMA unidade do campo que a pessoa preenche:
// halter = cada halter; barra = total ou cada lado; máquina = total;
// peso corporal = carga extra.
// =====================================================================

// Menor salto prático de carga, na unidade do campo
export function incrementoDaCarga(tipo, valor, { porLado = false } = {}) {
  if (tipo === "halter") return valor >= 10 ? 2 : 1;
  if (tipo === "barra") return porLado ? 1.25 : 2.5;
  if (tipo === "peso_corporal") return 2.5;
  return valor >= 50 ? 5 : 2.5; // máquina / polia
}

const arredPara = (v, passo) => arredondar(Math.round(v / passo) * passo);
const fmtNum = (n) => String(arredondar(n)).replace(".", ",");
export const fmtKgCampo = (n) => `${fmtNum(n)} kg`;

// series: [{ reps, kg }] da última sessão, já convertidas para a unidade do campo
export function sugerirCarga({ series, alvoReps, tipo, porLado = false, sufixo = "" }) {
  const validas = (series ?? [])
    .map((s) => ({ reps: Number(s.reps), kg: num(s.kg) ?? 0 }))
    .filter((s) => s.reps >= 1);
  if (!validas.length || tipo === "cardio" || !(alvoReps >= 1)) return null;

  const topo = Math.max(...validas.map((s) => s.kg));
  const noTopo = validas.filter((s) => s.kg === topo);
  const repsTexto = validas.map((s) => s.reps).join(", ");
  const bateuTodas = validas.every((s) => s.reps >= alvoReps);
  const piorNoTopo = Math.min(...noTopo.map((s) => s.reps));
  const ultima = topo > 0 ? `${fmtKgCampo(topo)}${sufixo} × ${repsTexto}` : `${repsTexto} reps`;

  // Peso corporal sem carga extra: progride em repetições
  if (tipo === "peso_corporal" && topo === 0) {
    if (bateuTodas) {
      const novoAlvo = alvoReps + 2;
      return { acao: "reps", kg: 0, alvoReps: novoAlvo, ultima, texto: `Tente ${novoAlvo} repetições por série. Se ficar fácil, acrescente carga extra.` };
    }
    return { acao: "manter", kg: 0, alvoReps, ultima, texto: `Busque ${alvoReps} repetições em todas as séries.` };
  }

  if (bateuTodas) {
    const novo = arredondar(topo + incrementoDaCarga(tipo, topo, { porLado }));
    return { acao: "subir", kg: novo, alvoReps, ultima, texto: `Tente ${fmtKgCampo(novo)}${sufixo}. Você completou ${alvoReps} reps em todas as séries.` };
  }

  // Muito abaixo do alvo na carga mais alta: reduzir ~10% (no salto do equipamento)
  if (topo > 0 && piorNoTopo < Math.ceil(alvoReps * 0.6)) {
    const passo = incrementoDaCarga(tipo, topo, { porLado });
    const novo = Math.max(0, Math.min(topo - passo, arredPara(topo * 0.9, passo)));
    return { acao: "reduzir", kg: novo, alvoReps, ultima, texto: `Considere ${fmtKgCampo(novo)}${sufixo} para completar as ${alvoReps} repetições com boa execução.` };
  }

  return { acao: "manter", kg: topo, alvoReps, ultima, texto: `Mantenha ${fmtKgCampo(topo)}${sufixo} e busque ${alvoReps} reps em todas as séries.` };
}