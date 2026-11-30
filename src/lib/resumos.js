import { addDias, fromISO, inicioDaSemana } from "./datas.js";
import { formatarVolume } from "./volume.js";

const NOME_GRUPO = {
  perna: "Pernas", costas: "Costas", peito: "Peito", ombro: "Ombros",
  biceps: "Bíceps", triceps: "Tríceps", abdomen: "Abdômen", gluteos: "Glúteos",
};
export const nomeDoGrupo = (g) => NOME_GRUPO[g] ?? g;

const ehCardio = (r) => r.tipo_carga === "cardio" || r.grupo === "cardio" || r.duracao_min != null;

// Totais de um conjunto de séries registradas
export function totaisDeSeries(linhas) {
  const t = { series: 0, repeticoes: 0, volume: 0, cardioMin: 0 };
  for (const r of linhas ?? []) {
    if (ehCardio(r)) { t.cardioMin += Number(r.duracao_min) || 0; continue; }
    const reps = Number(r.repeticoes) || 0;
    if (reps < 1) continue;
    t.series += 1;
    t.repeticoes += reps;
    t.volume += (Number(r.carga_total_kg) || 0) * reps;
  }
  t.volume = Math.round(t.volume);
  return t;
}

// Diferença percentual (null quando não há base para comparar)
export const variacao = (atual, anterior) => (anterior > 0 ? Math.round(((atual - anterior) / anterior) * 100) : null);

/**
 * Resumo ao terminar o treino.
 * itens: exercícios da ficha [{ exercicio }]
 * historico: séries desses exercícios até a data (qualquer ordem) [{ exercicio, data, repeticoes, carga_total_kg, duracao_min, tipo_carga, grupo }]
 * recordes: recordes do dia [{ exercicio, tipo }]
 */
export function resumoDoTreino({ itens, historico, recordes = [], data }) {
  const nomes = new Set(itens.map((i) => i.exercicio));
  const doDia = (historico ?? []).filter((r) => r.data === data && nomes.has(r.exercicio));

  // Sessão anterior desta ficha: o último dia antes de hoje em que algum exercício dela foi feito
  const datasAntes = [...new Set((historico ?? []).filter((r) => r.data < data && nomes.has(r.exercicio)).map((r) => r.data))].sort();
  const dataAnterior = datasAntes.at(-1) ?? null;
  const anterior = dataAnterior ? (historico ?? []).filter((r) => r.data === dataAnterior && nomes.has(r.exercicio)) : [];

  const comRecorde = new Set(recordes.map((r) => r.exercicio));
  const exercicios = itens.map((i) => {
    const linhas = doDia.filter((r) => r.exercicio === i.exercicio);
    const t = totaisDeSeries(linhas);
    const maior = Math.max(0, ...linhas.filter((r) => !ehCardio(r)).map((r) => Number(r.carga_total_kg) || 0));
    return { exercicio: i.exercicio, feito: linhas.length > 0, ...t, maiorCarga: maior, recorde: comRecorde.has(i.exercicio) };
  });

  const total = totaisDeSeries(doDia);
  const feitos = exercicios.filter((e) => e.feito);

  // Compara só os exercícios feitos nas duas sessões (pular um exercício não vira "queda de volume")
  const feitosHoje = new Set(feitos.map((e) => e.exercicio));
  const emComum = new Set(anterior.filter((r) => feitosHoje.has(r.exercicio)).map((r) => r.exercicio));
  const volHoje = totaisDeSeries(doDia.filter((r) => emComum.has(r.exercicio))).volume;
  const volAntes = totaisDeSeries(anterior.filter((r) => emComum.has(r.exercicio))).volume;

  const destaque = [...feitos].filter((e) => e.volume > 0).sort((a, b) => b.volume - a.volume)[0] ?? null;

  return {
    completo: feitos.length === itens.length && itens.length > 0,
    feitos: feitos.length,
    total: itens.length,
    faltaram: exercicios.filter((e) => !e.feito).map((e) => e.exercicio),
    ...total,
    recordes: comRecorde.size,
    exercicios,
    destaque,
    comparacao: dataAnterior && emComum.size ? { data: dataAnterior, variacao: variacao(volHoje, volAntes) } : null,
  };
}

// Texto para compartilhar (WhatsApp, Instagram etc.)
export function textoCompartilhar(resumo, nomeFicha, pontos, kcal = 0) {
  const partes = [`💪 ${nomeFicha} concluído no GymRank!`];
  const n = [`${resumo.feitos} exercícios`];
  if (resumo.series) n.push(`${resumo.series} séries`);
  if (resumo.volume) n.push(`${formatarVolume(resumo.volume)} levantados`);
  if (resumo.cardioMin) n.push(`${resumo.cardioMin} min de cardio`);
  partes.push(n.join(" · "));
  if (kcal > 0) partes.push(`🔥 ~${kcal} kcal gastas`);
  if (resumo.recordes) partes.push(`🏆 ${resumo.recordes} ${resumo.recordes === 1 ? "recorde pessoal" : "recordes pessoais"}`);
  if (pontos > 0) partes.push(`+${pontos} pontos no ranking`);
  return partes.join("\n");
}

/**
 * Resumo da semana (domingo a sábado).
 * qual: "atual" (domingo até hoje) ou "anterior" (a semana passada inteira).
 * A comparação usa o mesmo número de dias da semana anterior, para ser justa no meio da semana.
 */
export function resumoSemanal({ registros = [], recordes = [], eventos = [], frequencia = [], hoje, qual = "atual", metaTreinos = 0 }) {
  const iniAtual = inicioDaSemana(hoje);
  const ini = qual === "anterior" ? addDias(iniAtual, -7) : iniAtual;
  const fim = qual === "anterior" ? addDias(ini, 6) : hoje;
  const dias = Math.round((fromISO(fim) - fromISO(ini)) / 86400000) + 1;
  const iniComp = addDias(ini, -7);
  const fimComp = addDias(iniComp, dias - 1);

  const dentro = (d, a, b) => d >= a && d <= b;
  const periodo = (a, b) => {
    const regs = registros.filter((r) => dentro(r.data, a, b));
    const datasTreino = new Set([
      ...regs.map((r) => r.data),
      ...frequencia.filter((f) => f.status === "treinou" && dentro(f.data, a, b)).map((f) => f.data),
    ]);
    const porGrupo = {};
    for (const r of regs) {
      if (ehCardio(r) || !(Number(r.repeticoes) >= 1)) continue;
      porGrupo[r.grupo] = (porGrupo[r.grupo] ?? 0) + 1;
    }
    const evs = eventos.filter((e) => dentro(e.data, a, b));
    return {
      treinos: datasTreino.size,
      ...totaisDeSeries(regs),
      recordes: recordes.filter((r) => dentro(r.data, a, b)).length,
      diasAgua: evs.filter((e) => e.tipo === "agua").length,
      pontos: evs.reduce((s, e) => s + (Number(e.pontos) || 0), 0),
      grupos: Object.entries(porGrupo).sort((x, y) => y[1] - x[1]).map(([grupo, series]) => ({ grupo, series })),
    };
  };

  const atual = periodo(ini, fim);
  const antes = periodo(iniComp, fimComp);
  const varVolume = variacao(atual.volume, antes.volume);

  // Destaques em linguagem simples, do mais importante para o menos
  const destaques = [];
  if (metaTreinos > 0) {
    if (atual.treinos >= metaTreinos) destaques.push({ tipo: "ok", texto: `Meta da semana cumprida: ${atual.treinos} de ${metaTreinos} treinos.` });
    else if (qual === "atual") {
      const faltam = metaTreinos - atual.treinos;
      const restam = 6 - fromISO(hoje).getDay(); // dias depois de hoje até sábado
      if (faltam <= restam + 1) destaques.push({ tipo: "info", texto: `Faltam ${faltam} ${faltam === 1 ? "treino" : "treinos"} para a meta da semana.` });
      else destaques.push({ tipo: "alerta", texto: `Faltam ${faltam} treinos e restam poucos dias. Faça o que der, sem compensar com excesso.` });
    } else destaques.push({ tipo: "alerta", texto: `${atual.treinos} de ${metaTreinos} treinos. Nova semana, nova chance.` });
  }
  if (varVolume != null && atual.volume > 0) {
    if (varVolume >= 5) destaques.push({ tipo: "ok", texto: `Volume ${varVolume}% maior que ${qual === "atual" ? "no mesmo período da semana passada" : "na semana anterior"}.` });
    else if (varVolume <= -15) destaques.push({ tipo: "info", texto: `Volume ${Math.abs(varVolume)}% menor que ${qual === "atual" ? "no mesmo período da semana passada" : "na semana anterior"}.` });
  }
  if (atual.recordes > 0) destaques.push({ tipo: "ok", texto: `${atual.recordes} ${atual.recordes === 1 ? "recorde pessoal" : "recordes pessoais"} na semana.` });
  if (atual.grupos[0]) destaques.push({ tipo: "info", texto: `Mais treinado: ${nomeDoGrupo(atual.grupos[0].grupo)} (${atual.grupos[0].series} séries).` });

  return { ini, fim, dias, ...atual, anterior: antes, variacaoVolume: varVolume, destaques, vazio: atual.treinos === 0 && atual.diasAgua === 0 };
}