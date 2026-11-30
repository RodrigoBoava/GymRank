// Estimativa de calorias gastas na musculação a partir do que a pessoa registrou:
// séries, repetições e carga de cada série, tipo de exercício e tempo real entre os registros.
//
// Base: o gasto médio da musculação (contando o descanso) fica entre ~3 e 11 kcal/min, sobe com
// a carga relativa (% do máximo) e é maior em exercícios de perna e compostos; o volume
// (séries x repetições x carga) também ajuda a prever o gasto. Continua sendo uma estimativa:
// parte da energia vem do metabolismo anaeróbico, que nem o relógio nem o app medem.
import { normalizar } from "../data/exercicios.js";
import { metDoCardio } from "./calorias.js";
import { addDias, formatarData, inicioDaSemana } from "./datas.js";

// Os valores são calorias ATIVAS: descontam 1 MET, o que a pessoa gastaria parada no mesmo tempo
// (esse gasto em repouso já está na taxa metabólica basal). Sem arredondar aqui: soma-se antes.
const ativas = (met, peso, minutos) => Math.max(0, met - 1) * peso * (minutos / 60);

// Faixa de MET médio (com descanso) de cada tipo de exercício: da carga leve à pesada
const FAIXAS = {
  perna_composto: [3, 6],
  composto: [2.8, 4.8],
  isolado: [2.5, 3.8],
  core: [2.3, 3.3],
};
// kcal extras por kg movido (séries x repetições x carga): pequeno, para a carga absoluta também contar
const KCAL_POR_KG = 0.0015;
// Parte do peso do corpo que a pessoa levanta em exercícios com peso corporal (barra fixa, paralela, flexão)
const FRACAO_CORPO = 0.65;

const PERNA_COMPOSTO =
  /agachamento|leg press|terra|stiff|afundo|avanco|passada|step-up|subida no banco|hack|pendulo|hip thrust|elevacao pelvica|bom dia|good morning|swing|zercher|belt squat|trenó|treno|farmer|carregamento/;
const COMPOSTO =
  /supino|remada|puxada|pulldown|barra fixa|chin-up|pull-up|desenvolvimento|paralela|mergulho|flexao de braco|arremesso|clean|snatch|push press|landmine|pullover|encolhimento|levantamento/;

export function categoriaDoExercicio(nome, grupo) {
  const n = normalizar(nome);
  if (grupo === "abdomen") return "core";
  if (grupo === "perna" || grupo === "gluteos") return PERNA_COMPOSTO.test(n) ? "perna_composto" : "isolado";
  return COMPOSTO.test(n) ? "composto" : "isolado";
}

const ehCardio = (r) => r.tipo_carga === "cardio" || r.grupo === "cardio" || r.duracao_min != null;

// Carga efetiva da série: nos exercícios com peso do corpo, soma parte do peso corporal à carga extra
function cargaEfetiva(r, peso) {
  const c = Number(r.carga_total_kg) || 0;
  return r.tipo_carga === "peso_corporal" ? c + peso * FRACAO_CORPO : c;
}

// 1RM estimado (Epley) sem o limite de repetições: aqui só serve para medir a intensidade
const epley = (c, reps) => (c > 0 && reps > 0 ? c * (1 + Math.min(reps, 20) / 30) : 0);

// Intensidade de 0 a 1 a partir da carga relativa média (carga / melhor 1RM estimado da pessoa)
function intensidade(linhas, historico, peso) {
  const melhor = Math.max(0, ...[...historico, ...linhas].map((r) => epley(cargaEfetiva(r, peso), Number(r.repeticoes) || 0)));
  if (!melhor) return 0.35; // sem carga informada: considera intensidade leve a moderada
  const rel = linhas.reduce((s, r) => s + cargaEfetiva(r, peso) / melhor, 0) / linhas.length;
  return Math.min(1, Math.max(0, (rel - 0.4) / 0.45));
}

// Tempo padrão de uma série (execução + descanso), quando não dá para medir pelo relógio
export const minutosDaSerie = (reps, descansoSeg = 90) => (Number(descansoSeg) || 90) / 60 + (Number(reps) || 10) * 0.07;

// Calorias de um exercício de força a partir das séries feitas
export function kcalDoExercicio({ nome, grupo, linhas, historico = [], peso, minutos }) {
  const validas = linhas.filter((r) => (Number(r.repeticoes) || 0) > 0);
  if (!validas.length || !(peso > 0)) return 0;
  const [min, max] = FAIXAS[categoriaDoExercicio(nome, grupo)];
  const met = min + (max - min) * intensidade(validas, historico, peso);
  const volume = validas.reduce((s, r) => s + cargaEfetiva(r, peso) * Number(r.repeticoes), 0);
  const tempo = minutos ?? validas.reduce((s, r) => s + minutosDaSerie(r.repeticoes), 0);
  return ativas(met, peso, tempo) + volume * KCAL_POR_KG;
}

// Minutos gastos em cada exercício, pelo intervalo entre um registro salvo e o anterior.
// Todas as séries de um exercício são salvas juntas, então o intervalo cobre as séries e os descansos.
// Quando o intervalo não é plausível (registrou tudo depois do treino, ou voltou horas depois), usa o tempo padrão.
export function minutosPorExercicio(linhasDoDia) {
  const grupos = new Map();
  for (const r of linhasDoDia) {
    const g = grupos.get(r.exercicio) ?? { exercicio: r.exercicio, momento: 0, series: 0, padrao: 0, cardio: 0 };
    const t = r.criado_em ? Date.parse(r.criado_em) : 0;
    g.momento = Math.max(g.momento, t || 0);
    if (ehCardio(r)) g.cardio += Number(r.duracao_min) || 0;
    else if ((Number(r.repeticoes) || 0) > 0) { g.series += 1; g.padrao += minutosDaSerie(r.repeticoes); }
    grupos.set(r.exercicio, g);
  }
  const ordem = [...grupos.values()].sort((a, b) => a.momento - b.momento);
  const res = {};
  let anterior = null;
  for (const g of ordem) {
    let min = g.cardio || g.padrao;
    if (!g.cardio && anterior?.momento && g.momento) {
      const intervalo = (g.momento - anterior.momento) / 60000;
      if (intervalo >= g.series * 0.75 && intervalo <= g.series * 8) min = Math.min(intervalo, g.series * 4.5);
    }
    res[g.exercicio] = { minutos: min, medido: min !== (g.cardio || g.padrao) };
    anterior = g;
  }
  return res;
}

/**
 * Gasto do treino de um dia.
 * linhasDoDia: séries registradas no dia [{ exercicio, grupo, tipo_carga, repeticoes, carga_total_kg, duracao_min, criado_em }]
 * historico: séries de dias anteriores dos mesmos exercícios (para saber a carga relativa)
 * Devolve { total, minutos, porExercicio: { [nome]: { kcal, minutos } } } com kcal arredondadas.
 */
export function gastoDoTreino(linhasDoDia, { peso, historico = [] }) {
  const vazio = { total: 0, minutos: 0, porExercicio: {} };
  if (!(peso > 0) || !linhasDoDia?.length) return vazio;
  const tempos = minutosPorExercicio(linhasDoDia);
  const porExercicio = {};
  let total = 0;
  let minutos = 0;
  for (const nome of Object.keys(tempos)) {
    const linhas = linhasDoDia.filter((r) => r.exercicio === nome);
    const { minutos: m } = tempos[nome];
    const cardio = linhas.some(ehCardio);
    const kcal = cardio
      ? ativas(metDoCardio(nome), peso, m)
      : kcalDoExercicio({ nome, grupo: linhas[0].grupo, linhas, historico: historico.filter((r) => r.exercicio === nome), peso, minutos: m });
    porExercicio[nome] = { kcal: Math.round(kcal), minutos: Math.round(m) };
    total += kcal;
    minutos += m;
  }
  return { total: Math.round(total), minutos: Math.round(minutos), porExercicio };
}

/**
 * Previsão para a ficha antes de treinar: repete a última sessão de cada exercício
 * (cargas e repetições reais); sem histórico, usa séries, repetições e descanso da ficha.
 * itens: exercícios da ficha; historico: séries anteriores desses exercícios (qualquer ordem)
 */
export function preverGastoDaFicha(itens, { peso, historico = [] }) {
  if (!(peso > 0)) return null;
  let total = 0;
  let minutos = 0;
  for (const item of itens) {
    if (item.grupo === "cardio" || item.tipo_carga === "cardio") {
      const m = Number(item.duracao_min) || 0;
      total += ativas(metDoCardio(item.exercicio), peso, m);
      minutos += m;
      continue;
    }
    const doExercicio = historico.filter((r) => r.exercicio === item.exercicio && !ehCardio(r));
    const ultimaData = doExercicio.reduce((d, r) => (r.data > d ? r.data : d), "");
    const ultima = doExercicio.filter((r) => r.data === ultimaData);
    const series = Number(item.series) || 0;
    const linhas = ultima.length
      ? ultima
      : Array.from({ length: series }, () => ({ repeticoes: Number(item.repeticoes) || 10, carga_total_kg: 0, tipo_carga: item.tipo_carga }));
    const m = linhas.reduce((s, r) => s + minutosDaSerie(r.repeticoes, item.descanso_seg), 0);
    total += kcalDoExercicio({ nome: item.exercicio, grupo: item.grupo, linhas, historico: doExercicio, peso, minutos: m });
    minutos += m;
  }
  return { total: Math.round(total), minutos: Math.round(minutos), comHistorico: historico.length > 0 };
}

/**
 * Calorias do treino por semana (domingo a sábado), da mais antiga à atual.
 * registros: séries de várias semanas (e de até 90 dias antes, para a carga relativa)
 */
export function gastoPorSemana(registros, { peso, hoje, semanas = 8 }) {
  const atual = inicioDaSemana(hoje);
  const lista = Array.from({ length: semanas }, (_, i) => {
    const inicio = addDias(atual, -7 * (semanas - 1 - i));
    return { inicio, fim: addDias(inicio, 6), rotulo: i === semanas - 1 ? "Esta" : formatarData(inicio), kcal: 0, minutos: 0, treinos: 0 };
  });
  if (!(peso > 0)) return lista;
  const porDia = new Map();
  for (const r of registros ?? []) porDia.set(r.data, [...(porDia.get(r.data) ?? []), r]);
  for (const s of lista) {
    for (const [dia, linhas] of porDia) {
      if (dia < s.inicio || dia > s.fim) continue;
      const desde = addDias(dia, -90);
      const historico = (registros ?? []).filter((r) => r.data < dia && r.data >= desde);
      const g = gastoDoTreino(linhas, { peso, historico });
      s.kcal += g.total;
      s.minutos += g.minutos;
      if (g.total > 0) s.treinos += 1;
    }
  }
  return lista;
}
