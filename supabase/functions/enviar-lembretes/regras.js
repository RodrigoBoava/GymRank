// Regras dos lembretes (JavaScript puro: usado pela Edge Function e pelos testes).
// Tudo é calculado no fuso do usuário, em horas inteiras.

export const DIAS_ID = ["dom", "seg", "ter", "qua", "qui", "sex", "sab"];
const DIAS_CURTOS = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

/** Data (AAAA-MM-DD), hora (0-23) e dia da semana (0 = domingo) de um instante, no fuso dado */
export function momentoLocal(instante, fuso) {
  let partes;
  try {
    partes = new Intl.DateTimeFormat("en-CA", {
      timeZone: fuso, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23", weekday: "short",
    }).formatToParts(instante);
  } catch {
    return momentoLocal(instante, "America/Sao_Paulo");
  }
  const p = Object.fromEntries(partes.map((x) => [x.type, x.value]));
  return { data: `${p.year}-${p.month}-${p.day}`, hora: Number(p.hour) % 24, dow: DIAS_CURTOS[p.weekday] };
}

/** Soma dias a uma data AAAA-MM-DD */
export function somarDias(data, n) {
  const d = new Date(`${data}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Domingo da semana da data (a semana do ranking vai de domingo a sábado) */
export const inicioDaSemana = (data, dow) => somarDias(data, -dow);

/** Meta de dias de treino por semana usada no ranking (entre 2 e 6; padrão 3) */
export const alvoSemanal = (diasPerfil) => Math.min(Math.max(diasPerfil ?? 3, 2), 6);

/**
 * Semanas seguidas que bateram a meta, contando para trás a partir da semana passada
 * (a semana atual ainda está em andamento). `datas`: dias com treino registrado.
 */
export function semanasSeguidas(datas, domingoAtual, alvo, inicioRanking) {
  const porSemana = new Map();
  for (const d of new Set(datas)) {
    if (inicioRanking && d < inicioRanking) continue;
    const dow = new Date(`${d}T12:00:00Z`).getUTCDay();
    const dom = somarDias(d, -dow);
    porSemana.set(dom, (porSemana.get(dom) ?? 0) + 1);
  }
  let n = 0;
  for (let dom = somarDias(domingoAtual, -7); (porSemana.get(dom) ?? 0) >= alvo; dom = somarDias(dom, -7)) n++;
  return n;
}

const litros = (ml) => `${(ml / 1000).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} L`;

/** Hora de beber água: nos horários da janela, só se a pessoa estiver abaixo do ritmo esperado */
export function lembreteAgua({ hora, cfg, totalMl, metaMl }) {
  if (!cfg.agua || !metaMl) return null;
  const { agua_inicio: ini, agua_fim: fim, agua_intervalo: passo } = cfg;
  if (hora < ini || hora > fim || (hora - ini) % passo !== 0) return null;
  if (totalMl >= metaMl) return null;
  // Ritmo esperado: a meta distribuída pela janela, um intervalo à frente
  const esperado = metaMl * Math.min(1, (hora - ini + passo) / Math.max(fim - ini, 1));
  if (totalMl >= esperado) return null;
  const falta = metaMl - totalMl;
  return {
    titulo: "Hora de beber água 💧",
    corpo: totalMl > 0
      ? `Você está em ${litros(totalMl)} de ${litros(metaMl)} hoje. Faltam ${litros(falta)}: que tal um copo agora?`
      : `Sua meta de hoje é ${litros(metaMl)}. Comece com um copo agora.`,
    url: "/calorias",
    tag: "agua",
  };
}

/** Nome curto do treino: "Treino B" vira "o B"; outros nomes aparecem inteiros */
export function fraseDoTreino(nome) {
  const m = /^treino\s+([a-z0-9])$/i.exec((nome ?? "").trim());
  return m ? `Seu treino de hoje é o ${m[1].toUpperCase()}` : `Seu treino de hoje: ${(nome ?? "").trim()}`;
}

/** Treino do dia: no horário escolhido, se há ficha para hoje e a pessoa ainda não treinou */
export function lembreteTreino({ hora, dow, cfg, fichas, treinouHoje }) {
  if (!cfg.treino || hora !== cfg.treino_hora || treinouHoje) return null;
  const ficha = (fichas ?? []).find((f) => (f.dias_semana ?? []).includes(DIAS_ID[dow]));
  if (!ficha) return null;
  return {
    titulo: `${fraseDoTreino(ficha.nome)} 💪`,
    corpo: ficha.descricao ? `${ficha.descricao}. Abra o app e registre suas séries.` : "Abra o app e registre suas séries.",
    url: "/treino",
    tag: "treino",
  };
}

/**
 * Sequência: avisa quando a pessoa PRECISA treinar hoje para não perder as semanas seguidas
 * (faltam exatamente tantos treinos quanto dias restantes na semana, contando hoje).
 */
export function lembreteSequencia({ hora, dow, cfg, treinosSemana, alvo, sequencia, treinouHoje }) {
  if (!cfg.sequencia || hora !== cfg.sequencia_hora || treinouHoje || sequencia < 1) return null;
  const faltam = alvo - treinosSemana;
  const restantes = 7 - dow;
  if (faltam <= 0 || faltam !== restantes) return null;
  const semanas = sequencia === 1 ? "1 semana seguida" : `${sequencia} semanas seguidas`;
  return restantes === 1
    ? { titulo: "Sua sequência termina hoje! 🔥", corpo: `Falta 1 treino para manter ${semanas}. Treine hoje e não perca o embalo.`, url: "/treino", tag: "sequencia" }
    : { titulo: "Sua sequência depende de hoje 🔥", corpo: `Faltam ${faltam} treinos e ${restantes} dias nesta semana. Treine hoje para manter ${semanas}.`, url: "/treino", tag: "sequencia" };
}

/** Algum lembrete pode cair nesta hora? (evita consultar o banco à toa) */
export function podeTerLembrete(hora, cfg) {
  const agua = cfg.agua && hora >= cfg.agua_inicio && hora <= cfg.agua_fim && (hora - cfg.agua_inicio) % cfg.agua_intervalo === 0;
  return agua || (cfg.treino && hora === cfg.treino_hora) || (cfg.sequencia && hora === cfg.sequencia_hora);
}
