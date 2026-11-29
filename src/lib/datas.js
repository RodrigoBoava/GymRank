// Datas sempre no horário LOCAL do usuário (evita virar o dia às 21h no Brasil por causa do UTC)
export const DIAS_ID = ["dom", "seg", "ter", "qua", "qui", "sex", "sab"];

const dois = (n) => String(n).padStart(2, "0");

export const toISO = (d) => `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}`;

export const fromISO = (iso) => {
  const [a, m, d] = iso.split("-").map(Number);
  return new Date(a, m - 1, d);
};

export const hojeISO = () => toISO(new Date());

export const addDias = (iso, n) => {
  const d = fromISO(iso);
  d.setDate(d.getDate() + n);
  return toISO(d);
};

export const diaDaSemanaId = (iso) => DIAS_ID[fromISO(iso).getDay()];

// A semana vai de domingo a sábado, igual ao calendário exibido
export const inicioDaSemana = (iso) => addDias(iso, -fromISO(iso).getDay());

export const mesDe = (iso) => iso.slice(0, 7);

export function diasDoIntervalo(ini, fim) {
  const dias = [];
  for (let d = ini; d <= fim; d = addDias(d, 1)) dias.push(d);
  return dias;
}

export const ultimoDiaDoMes = (ano, mes0) => toISO(new Date(ano, mes0 + 1, 0));

// Formatadores criados uma vez só (são usados em listas e gráficos com muitos itens)
const FMT_MES = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric" });
const FMT_DATA = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit" });
const FMT_DATA_LONGA = new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "2-digit", month: "long" });

export const nomeDoMes = (ano, mes0) => FMT_MES.format(new Date(ano, mes0, 1));
export const formatarData = (iso) => FMT_DATA.format(fromISO(iso));
export const formatarDataLonga = (iso) => FMT_DATA_LONGA.format(fromISO(iso));
