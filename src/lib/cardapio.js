// Cardápio do dia sugerido pela IA: metas de cada refeição a partir da meta diária,
// dos macros e do que a pessoa já comeu. A IA só monta os pratos para essas metas.

// Divisão típica das calorias do dia entre as refeições
export const DIVISAO = { cafe: 0.25, almoco: 0.35, lanche: 0.15, jantar: 0.25 };
export const REFEICOES_DO_CARDAPIO = Object.keys(DIVISAO);

export const PREFERENCIAS = [
  { id: "pratico", nome: "Prático, pouco preparo" },
  { id: "economico", nome: "Econômico" },
  { id: "vegetariano", nome: "Vegetariano" },
  { id: "sem_lactose", nome: "Sem lactose" },
  { id: "sem_gluten", nome: "Sem glúten" },
  { id: "pouco_sal", nome: "Pouco sal" },
  { id: "pouco_acucar", nome: "Pouco açúcar" },
];
const IDS_PREFERENCIA = new Set(PREFERENCIAS.map((p) => p.id));
export const limparPreferencias = (lista) => [...new Set((lista ?? []).filter((p) => IDS_PREFERENCIA.has(p)))];

const MIN_REFEICAO = 120; // abaixo disso não vale montar uma refeição
const MIN_GORDURA = 4; // mesmo sem "sobra" de gordura, um prato real sempre tem um pouco

const r1 = (x) => Math.round(x);

/**
 * Metas de cada refeição que falta no dia.
 * meta: kcal do dia; macros: { proteina_g, carbo_g, gordura_g } do dia
 * consumido: totais já comidos { kcal, proteina_g, carbo_g, gordura_g }
 * feitas: momentos que já têm refeição registrada (ex.: ["cafe", "almoco"])
 * considerar: false = planeja o dia inteiro, ignorando o que já foi comido
 * Devolve { refeicoes: [{ momento, kcal, proteina_g, carbo_g, gordura_g }], restante, avisos }
 */
export function metasDoCardapio({ meta, macros, consumido, feitas = [], considerar = true }) {
  if (!(meta > 0) || !macros) return { refeicoes: [], restante: null, avisos: ["sem-meta"] };
  const usar = considerar ? consumido ?? {} : {};
  const restante = {
    kcal: meta - (usar.kcal ?? 0),
    proteina_g: macros.proteina_g - (usar.proteina_g ?? 0),
    carbo_g: macros.carbo_g - (usar.carbo_g ?? 0),
    gordura_g: macros.gordura_g - (usar.gordura_g ?? 0),
  };
  const momentos = REFEICOES_DO_CARDAPIO.filter((m) => !considerar || !feitas.includes(m));
  const avisos = [];
  if (!momentos.length) return { refeicoes: [], restante, avisos: ["todas-feitas"] };
  if (restante.kcal < MIN_REFEICAO) return { refeicoes: [], restante, avisos: ["meta-batida"] };
  if (restante.gordura_g <= 0) avisos.push("gordura-passou");
  if (restante.carbo_g <= 0) avisos.push("carbo-passou");

  // Refeições que cabem: tira as menores (lanche primeiro) se a sobra não der para todas
  let lista = [...momentos];
  while (lista.length > 1 && restante.kcal / lista.length < MIN_REFEICAO * 1.5) {
    lista = lista.filter((m) => m !== [...lista].sort((a, b) => DIVISAO[a] - DIVISAO[b])[0]);
  }
  const soma = lista.reduce((t, m) => t + DIVISAO[m], 0);
  const refeicoes = lista.map((momento) => {
    const parte = DIVISAO[momento] / soma;
    return {
      momento,
      kcal: r1(restante.kcal * parte),
      proteina_g: r1(Math.max(0, restante.proteina_g) * parte),
      carbo_g: r1(Math.max(0, restante.carbo_g) * parte),
      gordura_g: r1(Math.max(MIN_GORDURA, restante.gordura_g * parte)),
    };
  });
  return { refeicoes, restante, avisos };
}

/** Soma dos itens de uma refeição sugerida (ou de várias) */
export function totalDosItens(itens) {
  return (itens ?? []).reduce(
    (t, i) => ({
      kcal: t.kcal + (Number(i.kcal) || 0),
      proteina_g: t.proteina_g + (Number(i.proteina_g) || 0),
      carbo_g: t.carbo_g + (Number(i.carbo_g) || 0),
      gordura_g: t.gordura_g + (Number(i.gordura_g) || 0),
    }),
    { kcal: 0, proteina_g: 0, carbo_g: 0, gordura_g: 0 }
  );
}

/** Cardápio guardado no aparelho, por pessoa e por dia (some sozinho nos dias seguintes) */
const chave = (uid, data) => `gymrank:cardapio:${uid}:${data}`;
export function lerCardapio(uid, data) {
  try {
    const v = JSON.parse(localStorage.getItem(chave(uid, data)) ?? "null");
    return v && Array.isArray(v.refeicoes) ? v : null;
  } catch {
    return null;
  }
}
export function guardarCardapio(uid, data, cardapio) {
  try {
    // Apaga os de outros dias desta pessoa
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (k?.startsWith(`gymrank:cardapio:${uid}:`) && k !== chave(uid, data)) localStorage.removeItem(k);
    }
    if (cardapio) localStorage.setItem(chave(uid, data), JSON.stringify(cardapio));
    else localStorage.removeItem(chave(uid, data));
  } catch { /* sem armazenamento: o cardápio vale só enquanto a tela estiver aberta */ }
}

const PREF_CHAVE = "gymrank:cardapio-preferencias";
export function lerPreferencias() {
  try {
    const v = JSON.parse(localStorage.getItem(PREF_CHAVE) ?? "null");
    return { lista: limparPreferencias(v?.lista), evitar: String(v?.evitar ?? "").slice(0, 120) };
  } catch {
    return { lista: [], evitar: "" };
  }
}
export function guardarPreferencias(p) {
  try { localStorage.setItem(PREF_CHAVE, JSON.stringify({ lista: limparPreferencias(p.lista), evitar: String(p.evitar ?? "").slice(0, 120) })); } catch { /* ignore */ }
}
