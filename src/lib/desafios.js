// Desafios entre amigos nos grupos: critérios, períodos prontos e situação de cada desafio
import { addDias, formatarData, fromISO, inicioDaSemana, toISO, ultimoDiaDoMes } from "./datas.js";

const FMT_MES = new Intl.DateTimeFormat("pt-BR", { month: "long" });
const mesNome = (ano, mes0) => FMT_MES.format(new Date(ano, mes0, 1));

export const METRICAS = [
  { id: "dias", nome: "Dias treinados", curto: "dias", unidade: (n) => (n === 1 ? "dia" : "dias"), desc: "Quem treina em mais dias" },
  { id: "pontos", nome: "Pontos do ranking", curto: "pontos", unidade: (n) => (n === 1 ? "ponto" : "pontos"), desc: "Treino, água e recordes" },
  { id: "series", nome: "Séries feitas", curto: "séries", unidade: (n) => (n === 1 ? "série" : "séries"), desc: "Quem registra mais séries" },
];
export const metricaDe = (id) => METRICAS.find((m) => m.id === id) ?? METRICAS[0];

const MAX_DIAS = 92;

/** Períodos prontos a partir de hoje: esta semana, este mês e o próximo mês */
export function periodosProntos(hoje) {
  const d = fromISO(hoje);
  const ano = d.getFullYear();
  const mes = d.getMonth();
  const prox = new Date(ano, mes + 1, 1);
  const semana = inicioDaSemana(hoje);
  return [
    { id: "semana", nome: "Esta semana", inicio: semana, fim: addDias(semana, 6), sugestao: "Quem treina mais na semana" },
    { id: "mes", nome: `Mês de ${mesNome(ano, mes)}`, inicio: toISO(new Date(ano, mes, 1)), fim: ultimoDiaDoMes(ano, mes), sugestao: `Quem treina mais em ${mesNome(ano, mes)}` },
    { id: "proximo", nome: `Mês de ${mesNome(prox.getFullYear(), prox.getMonth())}`, inicio: toISO(prox), fim: ultimoDiaDoMes(prox.getFullYear(), prox.getMonth()), sugestao: `Quem treina mais em ${mesNome(prox.getFullYear(), prox.getMonth())}` },
  ];
}

/** Confere o formulário; devolve a mensagem de erro ou null */
export function validarDesafio({ nome, inicio, fim }, hoje) {
  const n = (nome ?? "").trim();
  if (n.length < 3) return "Dê um nome ao desafio (pelo menos 3 letras).";
  if (n.length > 50) return "O nome pode ter até 50 letras.";
  if (!inicio || !fim) return "Escolha o período.";
  if (fim < inicio) return "O fim precisa ser depois do início.";
  if (fim < hoje) return "Esse período já terminou.";
  const dias = (fromISO(fim) - fromISO(inicio)) / 864e5;
  if (dias > MAX_DIAS) return "O desafio pode durar até 3 meses.";
  return null;
}

/** Situação do desafio hoje: em andamento, ainda vai começar ou encerrado */
export function situacaoDoDesafio({ inicio, fim }, hoje) {
  const dias = (a, b) => Math.round((fromISO(b) - fromISO(a)) / 864e5);
  if (hoje < inicio) {
    const n = dias(hoje, inicio);
    return { id: "breve", texto: n === 1 ? "Começa amanhã" : `Começa em ${n} dias` };
  }
  if (hoje > fim) return { id: "fim", texto: "Encerrado" };
  const n = dias(hoje, fim);
  return { id: "ativo", texto: n === 0 ? "Último dia!" : n === 1 ? "Falta 1 dia" : `Faltam ${n} dias`, progresso: (dias(inicio, hoje) + 1) / (dias(inicio, fim) + 1) };
}

export const periodoTexto = ({ inicio, fim }) => `${formatarData(inicio)} a ${formatarData(fim)}`;

/** Ordena para mostrar: em andamento primeiro, depois os que vão começar, por fim os encerrados (até 3) */
export function organizarDesafios(lista, hoje) {
  const com = (lista ?? []).map((d) => ({ ...d, situacao: situacaoDoDesafio(d, hoje) }));
  const ativos = com.filter((d) => d.situacao.id === "ativo").sort((a, b) => a.fim.localeCompare(b.fim));
  const breve = com.filter((d) => d.situacao.id === "breve").sort((a, b) => a.inicio.localeCompare(b.inicio));
  const fim = com.filter((d) => d.situacao.id === "fim").sort((a, b) => b.fim.localeCompare(a.fim)).slice(0, 3);
  return [...ativos, ...breve, ...fim];
}
