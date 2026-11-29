// Diário de refeições: calorias e macros do dia comparados com a meta

export const MOMENTOS = [
  { id: "cafe", nome: "Café da manhã", emoji: "☕" },
  { id: "almoco", nome: "Almoço", emoji: "🍽️" },
  { id: "lanche", nome: "Lanche", emoji: "🍎" },
  { id: "jantar", nome: "Jantar", emoji: "🌙" },
  { id: "outro", nome: "Outro", emoji: "🥤" },
];

// Momento provável pela hora do dia
export function momentoPelaHora(hora) {
  if (hora >= 5 && hora < 10) return "cafe";
  if (hora >= 11 && hora < 15) return "almoco";
  if (hora >= 18 && hora < 23) return "jantar";
  return "lanche";
}

const um = (v) => Math.round((Number(v) || 0) * 10) / 10;

export function somarItens(itens) {
  const t = (itens ?? []).reduce(
    (s, i) => ({ kcal: s.kcal + (Number(i.kcal) || 0), proteina_g: s.proteina_g + (Number(i.proteina_g) || 0), carbo_g: s.carbo_g + (Number(i.carbo_g) || 0), gordura_g: s.gordura_g + (Number(i.gordura_g) || 0) }),
    { kcal: 0, proteina_g: 0, carbo_g: 0, gordura_g: 0 }
  );
  return { kcal: Math.round(t.kcal), proteina_g: um(t.proteina_g), carbo_g: um(t.carbo_g), gordura_g: um(t.gordura_g) };
}

// Ajusta a quantidade de um item mantendo a proporção de calorias e macros
export function ajustarGramas(item, novasGramas) {
  const g = Math.max(0, Number(novasGramas) || 0);
  const base = Number(item.gramas) || 0;
  if (base <= 0) return { ...item, gramas: g };
  const f = g / base;
  return {
    ...item, gramas: g, porcao: g === base ? item.porcao : `${Math.round(g)} g`,
    kcal: Math.round(item.kcal * f), proteina_g: um(item.proteina_g * f), carbo_g: um(item.carbo_g * f), gordura_g: um(item.gordura_g * f),
  };
}

// Divisão de macros a partir da meta de calorias:
// proteína ~1,8 g/kg (faixa de 1,6 a 2,2 g/kg para quem treina), gordura ~25% das calorias, carboidrato no restante
export function metaMacros(metaKcal, pesoKg) {
  if (!(metaKcal > 0)) return null;
  const proteina = Math.round((pesoKg > 0 ? pesoKg * 1.8 : (metaKcal * 0.25) / 4));
  const gordura = Math.round((metaKcal * 0.25) / 9);
  const carbo = Math.max(0, Math.round((metaKcal - proteina * 4 - gordura * 9) / 4));
  return { proteina_g: proteina, carbo_g: carbo, gordura_g: gordura };
}

export function resumoDoDia(refeicoes, metaKcal, pesoKg) {
  const total = somarItens(refeicoes);
  const macros = metaMacros(metaKcal, pesoKg);
  return {
    ...total,
    meta: metaKcal ?? null,
    restante: metaKcal ? metaKcal - total.kcal : null,
    progresso: metaKcal ? Math.min(1.5, total.kcal / metaKcal) : 0,
    macros,
    porMomento: MOMENTOS.map((m) => {
      const lista = (refeicoes ?? []).filter((r) => r.momento === m.id);
      return { ...m, refeicoes: lista, kcal: somarItens(lista).kcal };
    }).filter((m) => m.refeicoes.length),
  };
}

// Linha para salvar no banco a partir dos itens (revisados pelo usuário)
export function linhaDaRefeicao({ userId, data, momento, descricao, itens, origem }) {
  const limpos = (itens ?? []).filter((i) => String(i.nome ?? "").trim() && Number(i.kcal) >= 0).slice(0, 30).map((i) => ({
    nome: String(i.nome).trim().slice(0, 60), porcao: String(i.porcao ?? "").slice(0, 60), gramas: um(i.gramas),
    kcal: Math.round(Number(i.kcal) || 0), proteina_g: um(i.proteina_g), carbo_g: um(i.carbo_g), gordura_g: um(i.gordura_g),
  }));
  if (!limpos.length) return { erro: "Adicione pelo menos um alimento." };
  const t = somarItens(limpos);
  if (t.kcal > 10000) return { erro: "O total passou de 10.000 kcal. Confira as quantidades." };
  const nomes = limpos.map((i) => i.nome).join(", ");
  return {
    linha: {
      user_id: userId, data, momento, origem, itens: limpos,
      descricao: (descricao?.trim() || nomes).slice(0, 200),
      kcal: t.kcal, proteina_g: t.proteina_g, carbo_g: t.carbo_g, gordura_g: t.gordura_g,
    },
  };
}

// Mensagens de erro da função de IA
export function mensagemErroIA(codigo, mensagem) {
  switch (codigo) {
    case "LIMITE_DIARIO": return mensagem ?? "Você atingiu o limite de análises de hoje.";
    case "SEM_CHAVE": return "A análise por foto ainda está sendo configurada. Enquanto isso, adicione manualmente.";
    case "NAO_LOGADO": return "Sua sessão expirou. Entre de novo na sua conta.";
    case "IMAGEM_INVALIDA": return "Não foi possível usar esta foto. Tente outra.";
    default: return mensagem ?? "Não foi possível analisar agora. Tente de novo em instantes.";
  }
}