import { addDias, inicioDaSemana } from "./datas.js";

// =====================================================================
// Ligas, conquistas e sequências do ranking.
// Os pontos são calculados no banco (função gr_eventos); aqui só exibimos.
// =====================================================================

// Ligas pela pontuação TOTAL acumulada. As faixas crescem a cada liga para as
// do topo continuarem difíceis (um atleta frequente faz ~100 pontos por semana).
export const LIGAS = [
  { n: 1, nome: "Ferro", min: 0, cor: "#9aa3b2" },
  { n: 2, nome: "Bronze", min: 100, cor: "#cd7f32" },
  { n: 3, nome: "Prata", min: 250, cor: "#c0c7d1" },
  { n: 4, nome: "Ouro", min: 500, cor: "#f5c542" },
  { n: 5, nome: "Platina", min: 900, cor: "#5eead4" },
  { n: 6, nome: "Esmeralda", min: 1500, cor: "#34d399" },
  { n: 7, nome: "Diamante", min: 2300, cor: "#4aa3ff" },
  { n: 8, nome: "Mestre", min: 3300, cor: "#c084fc" },
  { n: 9, nome: "Grão-Mestre", min: 4600, cor: "#f472b6" },
  { n: 10, nome: "Lenda", min: 6200, cor: "#ff6a13" },
];

export function ligaDe(pontosTotal) {
  const p = Math.max(0, Number(pontosTotal) || 0);
  let i = 0;
  while (i + 1 < LIGAS.length && p >= LIGAS[i + 1].min) i++;
  const liga = LIGAS[i];
  const proxima = LIGAS[i + 1] ?? null;
  const progresso = proxima ? (p - liga.min) / (proxima.min - liga.min) : 1;
  return { liga, proxima, progresso: Math.min(1, Math.max(0, progresso)), faltam: proxima ? proxima.min - p : 0 };
}

// Regras exibidas em "Como pontuar" (iguais às do banco)
export const REGRAS = [
  { tipo: "treino", pontos: 10, texto: "Cada dia com séries registradas" },
  { tipo: "agua", pontos: 5, texto: "Cada dia em que bate a meta de água" },
  { tipo: "recorde", pontos: 15, texto: "Cada exercício com recorde pessoal no dia (até 3 por dia)" },
  { tipo: "semana_treino", pontos: 20, texto: "Completar a meta de treinos da semana (seus dias de treino no perfil)" },
  { tipo: "semana_agua", pontos: 10, texto: "Bater a meta de água em 5 dias da mesma semana" },
  { tipo: "conquista", pontos: null, texto: "Conquistas: bônus de 10 a 100 pontos, uma vez cada" },
];

// Treinos, água e recordes só pontuam se registrados em até 2 dias (mesma regra do banco, em gr_eventos)
export const PRAZO_PONTOS_DIAS = 2;
export const pontuaNaData = (data, hoje) => {
  const dias = Math.round((Date.parse(`${hoje}T12:00:00`) - Date.parse(`${data}T12:00:00`)) / 86400000);
  return dias >= -1 && dias <= PRAZO_PONTOS_DIAS;
};

export const NOME_EVENTO = {
  treino: "Treino registrado", agua: "Meta de água", recorde: "Recorde pessoal",
  semana_treino: "Meta de treinos da semana", semana_agua: "Semana hidratada",
};

// Conquistas (ids iguais aos do banco). medida = de onde vem o progresso.
export const CONQUISTAS = [
  { id: "primeiro_treino", nome: "Primeiro passo", desc: "Registre seu primeiro treino", pontos: 10, medida: "treinos", alvo: 1, icone: "dumbbell" },
  { id: "treinos_10", nome: "Pegando ritmo", desc: "10 dias de treino registrados", pontos: 25, medida: "treinos", alvo: 10, icone: "dumbbell" },
  { id: "treinos_50", nome: "Rato de academia", desc: "50 dias de treino registrados", pontos: 50, medida: "treinos", alvo: 50, icone: "dumbbell" },
  { id: "treinos_100", nome: "Centurião", desc: "100 dias de treino registrados", pontos: 100, medida: "treinos", alvo: 100, icone: "crown" },
  { id: "primeiro_recorde", nome: "Primeiro PR", desc: "Bata seu primeiro recorde pessoal", pontos: 10, medida: "recordes", alvo: 1, icone: "trophy" },
  { id: "recordes_10", nome: "Quebrando marcas", desc: "10 recordes pessoais", pontos: 25, medida: "recordes", alvo: 10, icone: "trophy" },
  { id: "recordes_50", nome: "Imparável", desc: "50 recordes pessoais", pontos: 50, medida: "recordes", alvo: 50, icone: "trophy" },
  { id: "agua_7", nome: "Hidratado", desc: "Bata a meta de água em 7 dias", pontos: 15, medida: "agua", alvo: 7, icone: "droplet" },
  { id: "agua_30", nome: "Fonte de energia", desc: "Bata a meta de água em 30 dias", pontos: 40, medida: "agua", alvo: 30, icone: "droplet" },
  { id: "agua_100", nome: "Oceano", desc: "Bata a meta de água em 100 dias", pontos: 80, medida: "agua", alvo: 100, icone: "droplet" },
  { id: "sequencia_4", nome: "Um mês firme", desc: "4 semanas seguidas cumprindo a meta de treinos", pontos: 40, medida: "semanas", alvo: 4, icone: "flame" },
  { id: "sequencia_12", nome: "Disciplina de aço", desc: "12 semanas seguidas cumprindo a meta de treinos", pontos: 100, medida: "semanas", alvo: 12, icone: "flame" },
];

// Sequência de dias seguidos (termina hoje ou ontem, para não "zerar" antes do fim do dia)
export function sequenciaDias(datas, hoje) {
  const set = new Set(datas);
  let dia = set.has(hoje) ? hoje : addDias(hoje, -1);
  let n = 0;
  while (set.has(dia)) {
    n++;
    dia = addDias(dia, -1);
  }
  return n;
}

// Sequência de semanas seguidas (termina nesta semana ou na anterior, que ainda vale)
export function sequenciaSemanas(datasMetaBatida, hoje) {
  const semanas = new Set(datasMetaBatida.map((d) => inicioDaSemana(d)));
  const atual = inicioDaSemana(hoje);
  let semana = semanas.has(atual) ? atual : addDias(atual, -7);
  let n = 0;
  while (semanas.has(semana)) {
    n++;
    semana = addDias(semana, -7);
  }
  return n;
}

// Resume os eventos da própria pessoa (função meus_eventos)
export function resumoEventos(eventos, hoje) {
  const lista = eventos ?? [];
  const inicioSemana = inicioDaSemana(hoje);
  const datasDe = (tipo) => lista.filter((e) => e.tipo === tipo).map((e) => e.data);
  const conquistadas = {};
  for (const e of lista) if (e.tipo.startsWith("conquista:")) conquistadas[e.tipo.slice(10)] = e.data;

  const semanas = sequenciaSemanas(datasDe("semana_treino"), hoje);
  const medidas = {
    treinos: datasDe("treino").length,
    recordes: datasDe("recorde").length,
    agua: datasDe("agua").length,
    semanas,
  };

  return {
    total: lista.reduce((s, e) => s + e.pontos, 0),
    semana: lista.filter((e) => e.data >= inicioSemana).reduce((s, e) => s + e.pontos, 0),
    sequenciaAgua: sequenciaDias(datasDe("agua"), hoje),
    sequenciaSemanas: semanas,
    medidas,
    conquistas: CONQUISTAS.map((c) => ({
      ...c,
      data: conquistadas[c.id] ?? null,
      progresso: Math.min(1, (medidas[c.medida] ?? 0) / c.alvo),
      atual: Math.min(c.alvo, medidas[c.medida] ?? 0),
    })),
    recentes: [...lista].sort((a, b) => b.data.localeCompare(a.data)).slice(0, 8),
  };
}

export const PERIODOS = [
  { id: "semana", nome: "Semana" },
  { id: "mes", nome: "Mês" },
  { id: "geral", nome: "Total" },
];

export const CATEGORIAS = [
  { id: null, nome: "Todos" },
  { id: "masculino", nome: "Masculino" },
  { id: "feminino", nome: "Feminino" },
];

export const normalizarCodigo = (c) => String(c ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);