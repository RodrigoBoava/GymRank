// =====================================================================
// Sugestão automática de ficha A/B/C.
//
// É uma RECOMENDAÇÃO INICIAL de treino para adultos, não prescrição médica.
// Princípios usados:
//  - Iniciante: menos exercícios, máquinas e movimentos guiados, repetições
//    moderadas e foco em técnica. Sem técnicas de intensidade.
//  - Intermediário: livres + máquinas, mais variedade, volume moderado e uma
//    técnica de intensidade pontual (rest-pause) no fim do treino.
//  - Avançado: compostos pesados + isoladores, um pouco mais de volume e
//    técnicas avançadas (drop-set, bi-set) só onde fazem sentido.
//  O nível muda a ESCOLHA dos exercícios, as séries, as repetições, o descanso
//  e as técnicas, e não apenas a quantidade de exercícios.
//
// Peso e altura não mudam a escolha dos exercícios (não há base técnica para isso);
// eles já entram nas calorias e na hidratação. A idade limita técnicas:
// menores de 18 e maiores de 60 não recebem drop-set/bi-set nem séries de força pesada,
// e maiores de 60 recebem preferência por máquinas nos movimentos principais.
// =====================================================================

export const NIVEIS = {
  iniciante: { id: "iniciante", nome: "Iniciante", n: 1 },
  intermediario: { id: "intermediario", nome: "Intermediário", n: 2 },
  avancado: { id: "avancado", nome: "Avançado", n: 3 },
};

// "zero" (começando) e "iniciante" do questionário viram o nível iniciante
export const nivelDaExperiencia = (exp) =>
  exp === "avancado" ? "avancado" : exp === "intermediario" ? "intermediario" : "iniciante";

// Objetivo do questionário -> estilo de treino
export function estiloDoObjetivo(meta) {
  if (meta === "ganhar_forca") return "forca";
  if (meta === "perder_gordura" || meta === "entrar_em_forma") return "condicionamento";
  return "hipertrofia"; // ganhar_musculos, definir, sem resposta
}

export const DIAS_SEMANA = ["seg", "ter", "qua", "qui", "sex", "sab", "dom"];
export const DIAS_PERMITIDOS = [3, 4, 5, 6];

// Faixa de dias do questionário (usada nas calorias) a partir do número de dias
export const nivelAtividadeDosDias = (n) => (n <= 2 ? "leve" : n <= 5 ? "moderado" : "intenso");

// Ficha que se repete na semana quando há mais de 3 dias (o músculo prioritário treina 2x)
const FICHA_DA_PRIORIDADE = { peito: "A", bracos: "A", costas: "C", pernas: "B", gluteos: "B", abdomen: "B", equilibrado: "B" };

// ---------------------------------------------------------------------
// Catálogo de opções por "posição" do treino.
// m = precisa de máquina/polia; evita = condições em que a opção é pulada;
// p = ordem de preferência por nível (1, 2, 3). Só aparece no nível se estiver na lista.
// ---------------------------------------------------------------------
const OP = (nome, grupo, extra = {}) => ({ nome, grupo, m: false, evita: [], ...extra });

const SLOTS = {
  // ---------- TREINO A: PEITO E TRÍCEPS ----------
  peito_composto: {
    papel: "principal", rotulo: "Peito",
    opcoes: [
      OP("Supino reto na máquina (chest press)", "peito", { m: true }),
      OP("Supino reto com halteres", "peito", {}),
      OP("Supino reto com barra", "peito", { evita: ["ombro"] }),
      OP("Supino articulado (convergente)", "peito", { m: true }),
      OP("Flexão de braço tradicional", "peito"),
    ],
    pref: { 1: ["Supino reto na máquina (chest press)", "Supino reto com halteres", "Flexão de braço tradicional"], 2: ["Supino reto com barra", "Supino reto com halteres", "Supino articulado (convergente)"], 3: ["Supino reto com barra", "Supino reto com halteres", "Supino articulado (convergente)"] },
  },
  peito_inclinado: {
    papel: "composto", rotulo: "Peito superior",
    opcoes: [
      OP("Supino inclinado na máquina", "peito", { m: true }),
      OP("Supino inclinado com halteres", "peito"),
      OP("Supino inclinado com barra", "peito", { evita: ["ombro"] }),
      OP("Supino inclinado no Smith", "peito", { m: true }),
    ],
    pref: { 1: ["Supino inclinado na máquina", "Supino inclinado com halteres"], 2: ["Supino inclinado com halteres", "Supino inclinado no Smith", "Supino inclinado com barra"], 3: ["Supino inclinado com halteres", "Supino inclinado com barra", "Supino inclinado no Smith"] },
  },
  peito_isolador: {
    papel: "isolador", rotulo: "Peito",
    opcoes: [
      OP("Crucifixo na máquina (peck deck)", "peito", { m: true }),
      OP("Crucifixo reto com halteres", "peito", { evita: ["ombro"] }),
      OP("Crossover polia média", "peito", { m: true }),
      OP("Crucifixo inclinado com halteres", "peito", { evita: ["ombro"] }),
      OP("Svend press", "peito"),
    ],
    pref: { 1: ["Crucifixo na máquina (peck deck)", "Crucifixo reto com halteres"], 2: ["Crossover polia média", "Crucifixo na máquina (peck deck)", "Crucifixo inclinado com halteres"], 3: ["Crossover polia média", "Crucifixo na máquina (peck deck)", "Crucifixo inclinado com halteres"] },
  },
  peito_extra: {
    papel: "isolador", rotulo: "Peito inferior",
    opcoes: [
      OP("Crossover polia alta (cima para baixo)", "peito", { m: true }),
      OP("Mergulho nas paralelas (foco em peito)", "peito", { evita: ["ombro"] }),
      OP("Supino declinado com halteres", "peito"),
    ],
    pref: { 3: ["Crossover polia alta (cima para baixo)", "Mergulho nas paralelas (foco em peito)", "Supino declinado com halteres"] },
  },
  ombro_lateral: {
    papel: "isolador", rotulo: "Ombro (complementar)",
    opcoes: [
      OP("Elevação lateral com halteres", "ombro"),
      OP("Elevação lateral na máquina", "ombro", { m: true }),
      OP("Elevação lateral unilateral na polia", "ombro", { m: true }),
    ],
    pref: { 2: ["Elevação lateral com halteres", "Elevação lateral na máquina"], 3: ["Elevação lateral unilateral na polia", "Elevação lateral com halteres", "Elevação lateral na máquina"] },
  },
  triceps_1: {
    papel: "isolador", rotulo: "Tríceps",
    opcoes: [
      OP("Tríceps pulley com barra reta", "triceps", { m: true }),
      OP("Tríceps testa com halteres", "triceps"),
      OP("Tríceps testa com barra W", "triceps"),
      OP("Supino fechado", "triceps", { evita: ["ombro"] }),
      OP("Tríceps pulley com barra V", "triceps", { m: true }),
    ],
    pref: { 1: ["Tríceps pulley com barra reta", "Tríceps testa com halteres"], 2: ["Tríceps testa com barra W", "Tríceps pulley com barra V", "Tríceps testa com halteres"], 3: ["Supino fechado", "Tríceps testa com barra W", "Tríceps testa com halteres"] },
  },
  triceps_2: {
    papel: "isolador", rotulo: "Tríceps",
    opcoes: [
      OP("Tríceps pulley com corda", "triceps", { m: true }),
      OP("Tríceps francês com halter", "triceps", { evita: ["ombro"] }),
      OP("Tríceps francês na polia (corda)", "triceps", { m: true, evita: ["ombro"] }),
      OP("Tríceps coice com halter", "triceps"),
    ],
    pref: { 1: ["Tríceps pulley com corda", "Tríceps coice com halter"], 2: ["Tríceps pulley com corda", "Tríceps francês com halter", "Tríceps coice com halter"], 3: ["Tríceps francês na polia (corda)", "Tríceps pulley com corda", "Tríceps francês com halter"] },
  },

  // ---------- TREINO B: PERNAS ----------
  quad_composto: {
    papel: "principal", rotulo: "Quadríceps",
    opcoes: [
      OP("Leg press 45°", "perna", { m: true }),
      OP("Agachamento goblet", "perna"),
      OP("Agachamento livre com barra", "perna", { evita: ["joelho", "lombar"] }),
      OP("Agachamento hack", "perna", { m: true, evita: ["joelho"] }),
      OP("Agachamento no Smith", "perna", { m: true, evita: ["joelho"] }),
    ],
    pref: { 1: ["Leg press 45°", "Agachamento goblet"], 2: ["Agachamento livre com barra", "Agachamento hack", "Leg press 45°", "Agachamento goblet"], 3: ["Agachamento livre com barra", "Agachamento hack", "Leg press 45°"] },
  },
  quad_2: {
    papel: "composto", rotulo: "Quadríceps",
    opcoes: [
      OP("Cadeira extensora", "perna", { m: true }),
      OP("Leg press 45°", "perna", { m: true }),
      OP("Agachamento búlgaro", "perna", { evita: ["joelho"] }),
      OP("Afundo (passada estacionária)", "perna", { evita: ["joelho"] }),
      OP("Agachamento goblet", "perna", { evita: ["joelho"] }),
      OP("Agachamento sumô", "perna"),
    ],
    pref: { 1: ["Cadeira extensora", "Afundo (passada estacionária)", "Agachamento goblet"], 2: ["Leg press 45°", "Agachamento búlgaro", "Afundo (passada estacionária)"], 3: ["Agachamento búlgaro", "Leg press 45°", "Afundo (passada estacionária)"] },
  },
  posterior_1: {
    papel: "composto", rotulo: "Posterior de coxa",
    opcoes: [
      OP("Mesa flexora", "perna", { m: true }),
      OP("Stiff com halteres", "perna", { evita: ["lombar"] }),
      OP("Levantamento terra romeno", "perna", { evita: ["lombar"] }),
      OP("Cadeira flexora", "perna", { m: true }),
      OP("Flexora deslizante", "perna"),
    ],
    pref: { 1: ["Mesa flexora", "Cadeira flexora", "Stiff com halteres"], 2: ["Stiff com halteres", "Mesa flexora"], 3: ["Levantamento terra romeno", "Stiff com halteres", "Mesa flexora"] },
  },
  posterior_2: {
    papel: "isolador", rotulo: "Posterior de coxa",
    opcoes: [
      OP("Cadeira flexora", "perna", { m: true }),
      OP("Mesa flexora", "perna", { m: true }),
      OP("Stiff unilateral", "perna", { evita: ["lombar"] }),
      OP("Flexora com bola suíça", "perna"),
    ],
    pref: { 2: ["Cadeira flexora", "Mesa flexora", "Stiff unilateral"], 3: ["Cadeira flexora", "Mesa flexora", "Stiff unilateral"] },
  },
  gluteo: {
    papel: "composto", rotulo: "Glúteos",
    opcoes: [
      OP("Elevação pélvica na máquina", "perna", { m: true }),
      OP("Ponte de glúteos", "perna"),
      OP("Elevação pélvica com barra (hip thrust)", "perna"),
    ],
    pref: { 1: ["Elevação pélvica na máquina", "Ponte de glúteos"], 2: ["Elevação pélvica com barra (hip thrust)", "Elevação pélvica na máquina"], 3: ["Elevação pélvica com barra (hip thrust)", "Elevação pélvica na máquina"] },
  },
  gluteo_2: {
    papel: "isolador", rotulo: "Glúteos",
    opcoes: [
      OP("Cadeira abdutora", "perna", { m: true }),
      OP("Abdução de quadril no cabo", "perna", { m: true }),
      OP("Caminhada lateral com elástico", "perna"),
    ],
    pref: { 1: ["Cadeira abdutora", "Caminhada lateral com elástico"], 2: ["Cadeira abdutora", "Abdução de quadril no cabo", "Caminhada lateral com elástico"], 3: ["Cadeira abdutora", "Abdução de quadril no cabo", "Caminhada lateral com elástico"] },
  },
  quad_isolador: {
    papel: "isolador", rotulo: "Quadríceps",
    opcoes: [OP("Cadeira extensora", "perna", { m: true }), OP("Agachamento sissy", "perna", { evita: ["joelho"] })],
    pref: { 3: ["Cadeira extensora", "Agachamento sissy"] },
  },
  panturrilha: {
    papel: "isolador", rotulo: "Panturrilhas",
    opcoes: [
      OP("Panturrilha em pé na máquina", "perna", { m: true }),
      OP("Panturrilha sentada (sóleo)", "perna", { m: true }),
      OP("Panturrilha unilateral com halter", "perna"),
      OP("Panturrilha no degrau (peso corporal)", "perna"),
    ],
    pref: { 1: ["Panturrilha em pé na máquina", "Panturrilha no degrau (peso corporal)"], 2: ["Panturrilha em pé na máquina", "Panturrilha unilateral com halter"], 3: ["Panturrilha em pé na máquina", "Panturrilha sentada (sóleo)", "Panturrilha unilateral com halter"] },
  },

  // ---------- TREINO C: COSTAS E BÍCEPS ----------
  costas_vertical: {
    papel: "principal", rotulo: "Dorsais",
    opcoes: [
      OP("Puxada frontal pegada aberta", "costas", { m: true }),
      OP("Barra fixa assistida na máquina", "costas", { m: true }),
      OP("Barra fixa pronada", "costas", { evita: ["ombro"] }),
      OP("Pullover com halter", "costas", { evita: ["ombro"] }),
      OP("Remada invertida (barra baixa)", "costas"),
    ],
    pref: { 1: ["Puxada frontal pegada aberta", "Pullover com halter"], 2: ["Puxada frontal pegada aberta", "Barra fixa pronada"], 3: ["Barra fixa pronada", "Puxada frontal pegada aberta"] },
  },
  costas_horizontal: {
    papel: "composto", rotulo: "Costas (espessura)",
    opcoes: [
      OP("Remada sentada na máquina", "costas", { m: true }),
      OP("Remada baixa no cabo (triângulo)", "costas", { m: true }),
      OP("Remada curvada com barra", "costas", { evita: ["lombar"] }),
      OP("Remada cavalinho (T-bar)", "costas", { m: true, evita: ["lombar"] }),
      OP("Remada com apoio no peito (chest supported)", "costas"),
    ],
    pref: { 1: ["Remada sentada na máquina", "Remada baixa no cabo (triângulo)", "Remada com apoio no peito (chest supported)"], 2: ["Remada curvada com barra", "Remada baixa no cabo (triângulo)", "Remada com apoio no peito (chest supported)"], 3: ["Remada curvada com barra", "Remada cavalinho (T-bar)", "Remada com apoio no peito (chest supported)"] },
  },
  costas_3: {
    papel: "composto", rotulo: "Costas",
    opcoes: [
      OP("Remada unilateral com halter (serrote)", "costas"),
      OP("Puxada frontal pegada fechada (triângulo)", "costas", { m: true }),
      OP("Remada baixa no cabo (triângulo)", "costas", { m: true }),
    ],
    pref: { 1: ["Remada unilateral com halter (serrote)"], 2: ["Remada unilateral com halter (serrote)", "Puxada frontal pegada fechada (triângulo)"], 3: ["Remada unilateral com halter (serrote)", "Puxada frontal pegada fechada (triângulo)", "Remada baixa no cabo (triângulo)"] },
  },
  costas_isolador: {
    papel: "isolador", rotulo: "Dorsais",
    opcoes: [OP("Pulldown com braços estendidos", "costas", { m: true }), OP("Pullover com halter", "costas", { evita: ["ombro"] })],
    pref: { 3: ["Pulldown com braços estendidos", "Pullover com halter"] },
  },
  ombro_posterior: {
    papel: "isolador", rotulo: "Ombro posterior (complementar)",
    opcoes: [
      OP("Face pull", "ombro", { m: true }),
      OP("Crucifixo inverso na máquina", "ombro", { m: true }),
      OP("Crucifixo inverso com halteres", "ombro"),
    ],
    pref: { 2: ["Crucifixo inverso na máquina", "Face pull", "Crucifixo inverso com halteres"], 3: ["Face pull", "Crucifixo inverso na máquina", "Crucifixo inverso com halteres"] },
  },
  biceps_1: {
    papel: "isolador", rotulo: "Bíceps",
    opcoes: [
      OP("Rosca direta com barra W", "biceps"),
      OP("Rosca alternada com halteres", "biceps"),
      OP("Rosca na máquina", "biceps", { m: true }),
      OP("Rosca direta com barra reta", "biceps"),
    ],
    pref: { 1: ["Rosca direta com barra W", "Rosca alternada com halteres"], 2: ["Rosca direta com barra reta", "Rosca direta com barra W", "Rosca alternada com halteres"], 3: ["Rosca direta com barra W", "Rosca direta com barra reta", "Rosca alternada com halteres"] },
  },
  biceps_2: {
    papel: "isolador", rotulo: "Bíceps",
    opcoes: [
      OP("Rosca martelo com halteres", "biceps"),
      OP("Rosca Scott na máquina", "biceps", { m: true }),
      OP("Rosca inclinada com halteres", "biceps", { evita: ["ombro"] }),
      OP("Rosca Bayesian no cabo", "biceps", { m: true }),
      OP("Rosca concentrada", "biceps"),
    ],
    pref: { 1: ["Rosca martelo com halteres", "Rosca concentrada"], 2: ["Rosca martelo com halteres", "Rosca Scott na máquina", "Rosca concentrada"], 3: ["Rosca inclinada com halteres", "Rosca Bayesian no cabo", "Rosca martelo com halteres"] },
  },

  // ---------- complementares opcionais ----------
  abdomen: {
    papel: "isolador", rotulo: "Abdômen (prioridade)",
    opcoes: [OP("Prancha frontal", "abdomen"), OP("Abdominal na máquina", "abdomen", { m: true }), OP("Abdominal infra (reverse crunch)", "abdomen", { evita: ["lombar"] }), OP("Abdominal supra (crunch)", "abdomen")],
    pref: { 1: ["Prancha frontal", "Abdominal supra (crunch)"], 2: ["Abdominal na máquina", "Abdominal infra (reverse crunch)", "Prancha frontal"], 3: ["Abdominal na máquina", "Abdominal infra (reverse crunch)", "Prancha frontal"] },
  },
};

// Estrutura de cada treino por nível (ordem = ordem de execução)
const ESTRUTURA = {
  A: {
    nome: "Treino A", descricao: "Peito e Tríceps",
    slots: { 1: ["peito_composto", "peito_inclinado", "peito_isolador", "triceps_1", "triceps_2"], 2: ["peito_composto", "peito_inclinado", "peito_isolador", "ombro_lateral", "triceps_1", "triceps_2"], 3: ["peito_composto", "peito_inclinado", "peito_isolador", "peito_extra", "ombro_lateral", "triceps_1", "triceps_2"] },
  },
  B: {
    nome: "Treino B", descricao: "Pernas",
    slots: { 1: ["quad_composto", "quad_2", "posterior_1", "gluteo", "panturrilha"], 2: ["quad_composto", "quad_2", "posterior_1", "posterior_2", "gluteo", "panturrilha"], 3: ["quad_composto", "quad_2", "posterior_1", "posterior_2", "gluteo", "quad_isolador", "panturrilha"] },
  },
  C: {
    nome: "Treino C", descricao: "Costas e Bíceps",
    slots: { 1: ["costas_vertical", "costas_horizontal", "costas_3", "biceps_1", "biceps_2"], 2: ["costas_vertical", "costas_horizontal", "costas_3", "ombro_posterior", "biceps_1", "biceps_2"], 3: ["costas_vertical", "costas_horizontal", "costas_3", "costas_isolador", "ombro_posterior", "biceps_1", "biceps_2"] },
  },
};

// Grupo do slot que recebe +1 série quando é o músculo prioritário
const PRIORIDADE_SLOTS = {
  peito: ["peito_composto", "peito_inclinado"],
  costas: ["costas_vertical", "costas_horizontal"],
  bracos: ["triceps_1", "biceps_1"],
  pernas: ["quad_composto", "quad_2"],
  gluteos: ["gluteo"],
};

// Técnicas de intensidade (só intermediário e avançado; nunca para <18 ou >60 anos)
const TECNICAS = {
  2: { peito_isolador: "Última série: rest-pause (descanse 15 s e faça mais algumas repetições).", gluteo: "Segure 1 s no alto de cada repetição.", biceps_2: "Última série: rest-pause (descanse 15 s e faça mais algumas repetições)." },
  3: {
    peito_isolador: "Drop-set na última série: ao chegar perto da falha, reduza ~25% da carga e continue.",
    triceps_2: "Bi-set com o tríceps anterior: faça os dois em sequência, sem descanso entre eles.",
    quad_isolador: "Drop-set na última série.",
    biceps_2: "Bi-set com a rosca anterior: faça as duas em sequência, sem descanso entre elas.",
    ombro_lateral: "Drop-set na última série.",
  },
};

const OBS_RESTRICAO = {
  joelho: "Joelho: use amplitude confortável e pare se sentir dor.",
  lombar: "Lombar: mantenha a coluna neutra e o abdômen contraído; sem dor.",
  ombro: "Ombro: amplitude confortável, sem dor; evite descer além do necessário.",
};
// Onde cada aviso de restrição aparece (pelo músculo do exercício)
const RESTRICAO_POR_ROTULO = {
  joelho: ["Quadríceps"],
  lombar: ["Quadríceps", "Posterior de coxa", "Costas (espessura)", "Costas"],
  ombro: ["Peito", "Peito superior", "Peito inferior", "Ombro (complementar)", "Tríceps", "Dorsais"],
};

// ---------------------------------------------------------------------
// Séries, repetições e descanso por papel, nível e estilo
// ---------------------------------------------------------------------
export function prescricao({ papel, nivel, estilo, idade }) {
  const n = NIVEIS[nivel].n;
  const protegido = idade != null && (idade < 18 || idade >= 60);

  // Iniciante: 3 séries em tudo. Intermediário/avançado: 4 no exercício principal, 3 nos demais.
  const series = n > 1 && papel === "principal" ? 4 : 3;
  let reps, descanso;

  if (n === 1) {
    reps = papel === "isolador" ? 15 : 12;
    descanso = papel === "isolador" ? 60 : 90;
  } else if (estilo === "forca" && !protegido) {
    if (papel === "principal") { reps = n === 3 ? 5 : 6; descanso = n === 3 ? 180 : 150; }
    else if (papel === "composto") { reps = 8; descanso = 120; }
    else { reps = 12; descanso = 60; }
  } else if (estilo === "condicionamento") {
    reps = papel === "isolador" ? 15 : 12;
    descanso = papel === "isolador" ? 45 : 60;
  } else {
    // hipertrofia (e força para quem está protegido pela idade)
    if (papel === "principal") { reps = n === 3 ? 8 : 10; descanso = 120; }
    else if (papel === "composto") { reps = 10; descanso = 90; }
    else { reps = 12; descanso = 60; }
  }
  if (protegido && reps < 8) reps = 8;
  return { series, repeticoes: reps, descanso_seg: descanso };
}

// ---------------------------------------------------------------------
// Distribuição semanal
// ---------------------------------------------------------------------
export function distribuirSemana(dias, prioridade = "equilibrado") {
  const P = FICHA_DA_PRIORIDADE[prioridade] ?? "B";
  const ordem = ["A", "B", "C"];
  const i = ordem.indexOf(P);
  const [p, n1, n2] = [ordem[i], ordem[(i + 1) % 3], ordem[(i + 2) % 3]];
  // Os dias escolhidos deixam pelo menos 48 h entre repetições da mesma ficha
  const esquemas = {
    3: [["seg", "A"], ["qua", "B"], ["sex", "C"]],
    4: [["seg", p], ["ter", n1], ["qui", n2], ["sab", p]],
    5: [["seg", p], ["ter", n1], ["qua", n2], ["sex", p], ["sab", n1]],
    6: [["seg", "A"], ["ter", "B"], ["qua", "C"], ["qui", "A"], ["sex", "B"], ["sab", "C"]],
  };
  const lista = esquemas[DIAS_PERMITIDOS.includes(dias) ? dias : 3];
  const porFicha = { A: [], B: [], C: [] };
  for (const [dia, ficha] of lista) porFicha[ficha].push(dia);
  const semana = DIAS_SEMANA.map((d) => ({ dia: d, ficha: lista.find(([x]) => x === d)?.[1] ?? null }));
  return { porFicha, semana };
}

// ---------------------------------------------------------------------
// Seleção de exercícios
// ---------------------------------------------------------------------
function opcoesPermitidas(slotId, { n, academia, restricoes, maquinasPrimeiro }, usados = new Set()) {
  const slot = SLOTS[slotId];
  const nomes = slot.pref[n] ?? slot.pref[Math.max(...Object.keys(slot.pref).map(Number).filter((k) => k <= n))] ?? [];
  const segura = (o) => !(academia === "basica" && o.m) && !o.evita.some((c) => restricoes.includes(c)) && !usados.has(o.nome);
  let lista = nomes.map((nome) => slot.opcoes.find((o) => o.nome === nome)).filter((o) => o && segura(o));
  // Se as restrições, o equipamento ou exercícios já usados eliminaram tudo, usa qualquer opção segura do slot
  if (!lista.length) lista = slot.opcoes.filter(segura);
  if (maquinasPrimeiro && slot.papel !== "isolador") lista = [...lista.filter((o) => o.m), ...lista.filter((o) => !o.m)];
  return lista;
}

export const temDadosMinimos = (p) => Boolean(p?.experiencia || p?.nivel);

/**
 * Gera a sugestão A/B/C.
 * entrada: { nivel, estilo, dias, academia, restricoes[], prioridade, idade, cardio, objetivo, evitar[] }
 */
export function gerarSugestao(entrada) {
  const nivel = NIVEIS[entrada.nivel] ? entrada.nivel : "iniciante";
  const n = NIVEIS[nivel].n;
  const estilo = entrada.estilo ?? "hipertrofia";
  const dias = DIAS_PERMITIDOS.includes(entrada.dias) ? entrada.dias : 3;
  const academia = entrada.academia === "basica" ? "basica" : "equipada";
  const restricoes = (entrada.restricoes ?? []).filter((c) => c in OBS_RESTRICAO);
  const idade = entrada.idade ?? null;
  const protegido = idade != null && (idade < 18 || idade >= 60);
  const prioridade = entrada.prioridade ?? "equilibrado";
  const ctx = { n, academia, restricoes, maquinasPrimeiro: idade != null && idade >= 60 && academia === "equipada" };
  // Renovação: exercícios da ficha atual. Os complementares trocam por outra opção do mesmo slot;
  // os principais continuam, para a pessoa seguir progredindo a carga neles.
  const evitar = new Set(entrada.evitar ?? []);
  const { porFicha, semana } = distribuirSemana(dias, prioridade);


  const fichas = ["A", "B", "C"].map((letra, idx) => {
    const est = ESTRUTURA[letra];
    // Ficha feita 2x na semana: tira 1 série dos exercícios não principais, para o volume
    // semanal do músculo não passar do que dá para recuperar
    const repete = porFicha[letra].length >= 2;
    let slots = [...est.slots[n]];
    if (prioridade === "gluteos" && letra === "B" && !slots.includes("gluteo_2")) slots.splice(slots.indexOf("gluteo") + 1, 0, "gluteo_2");
    if (prioridade === "abdomen" && (letra === "B" || letra === "C")) slots.push("abdomen");

    const usados = new Set();
    const exercicios = slots.map((slotId, posicao) => {
      const slot = SLOTS[slotId];
      let permitidas = opcoesPermitidas(slotId, ctx, usados);
      if (evitar.size && slot.papel !== "principal") {
        permitidas = [...permitidas.filter((o) => !evitar.has(o.nome)), ...permitidas.filter((o) => evitar.has(o.nome))];
      }
      const escolhida = permitidas[0];
      if (!escolhida) return null;
      usados.add(escolhida.nome);

      const presc = prescricao({ papel: slot.papel, nivel, estilo, idade });
      // Prioridade: +1 série, a não ser que a ficha já se repita na semana (aí a prioridade é a frequência)
      if (!repete && PRIORIDADE_SLOTS[prioridade]?.includes(slotId)) presc.series += 1;
      if (repete && slot.papel !== "principal") presc.series = Math.max(2, presc.series - 1);
      if (slotId === "abdomen" && escolhida.nome === "Prancha frontal") presc.repeticoes = 1; // segura o tempo (ver observação)

      const notas = [];
      if (n === 1 && posicao === 0) notas.push("Foco na técnica: escolha uma carga que permita completar as repetições com controle.");
      if (!protegido && TECNICAS[n]?.[slotId]) notas.push(TECNICAS[n][slotId]);
      if (slotId === "abdomen" && escolhida.nome === "Prancha frontal") notas.push("Segure de 30 a 45 s por série.");
      for (const c of restricoes) if (RESTRICAO_POR_ROTULO[c]?.includes(slot.rotulo)) notas.push(OBS_RESTRICAO[c]);

      return {
        slot: slotId,
        papel: slot.papel,
        rotulo: slot.rotulo,
        grupo: escolhida.grupo,
        exercicio: escolhida.nome,
        ...presc,
        observacao: notas.join(" ").slice(0, 200) || null,
        alternativas: permitidas.slice(1).map((o) => ({ grupo: o.grupo, exercicio: o.nome })),
      };
    }).filter(Boolean);

    if (entrada.cardio) {
      const leve = restricoes.length > 0 || entrada.condicoesCardio;
      const minutos = entrada.objetivo === "perder_gordura" || entrada.objetivo === "entrar_em_forma" ? 20 : 10;
      const nome = academia === "basica" ? "Caminhada" : restricoes.includes("joelho") ? "Bicicleta ergométrica vertical" : "Esteira inclinada";
      exercicios.push({
        slot: "cardio", papel: "cardio", rotulo: "Cardio", grupo: "cardio", exercicio: nome,
        series: 1, repeticoes: 1, descanso_seg: 0, duracao_min: minutos,
        observacao: leve ? "Intensidade leve a moderada: dá para conversar durante o exercício." : "Ritmo moderado, no fim do treino.",
        alternativas: [],
      });
    }

    return {
      letra, ordem: idx, nome: `${est.nome}`, descricao: est.descricao, nivel,
      dias_semana: porFicha[letra], exercicios,
    };
  });

  return { nivel, estilo, dias, academia, restricoes, prioridade, semana, fichas };
}

// Troca um exercício pela próxima alternativa do mesmo slot (a antiga vira alternativa)
export function trocarExercicio(sugestao, letra, indice) {
  return {
    ...sugestao,
    fichas: sugestao.fichas.map((f) => {
      if (f.letra !== letra) return f;
      return {
        ...f,
        exercicios: f.exercicios.map((e, i) => {
          if (i !== indice || !e.alternativas.length) return e;
          const [proxima, ...resto] = e.alternativas;
          return { ...e, grupo: proxima.grupo, exercicio: proxima.exercicio, alternativas: [...resto, { grupo: e.grupo, exercicio: e.exercicio }] };
        }),
      };
    }),
  };
}

export const removerExercicioSugerido = (sugestao, letra, indice) => ({
  ...sugestao,
  fichas: sugestao.fichas.map((f) => (f.letra !== letra ? f : { ...f, exercicios: f.exercicios.filter((_, i) => i !== indice) })),
});

// Músculo de cada posição, para o resumo de volume semanal
const MUSCULO_DO_ROTULO = {
  "Peito": "Peito", "Peito superior": "Peito", "Peito inferior": "Peito", "Tríceps": "Tríceps",
  "Ombro (complementar)": "Ombros", "Ombro posterior (complementar)": "Ombros",
  "Quadríceps": "Quadríceps", "Posterior de coxa": "Posterior de coxa", "Glúteos": "Glúteos", "Panturrilhas": "Panturrilhas",
  "Dorsais": "Costas", "Costas (espessura)": "Costas", "Costas": "Costas", "Bíceps": "Bíceps", "Abdômen (prioridade)": "Abdômen",
};

// Séries por músculo na semana (séries × vezes que a ficha é feita)
export function seriesPorSemana(sugestao) {
  const total = {};
  for (const f of sugestao.fichas) {
    const vezes = f.dias_semana.length;
    for (const e of f.exercicios) {
      const m = MUSCULO_DO_ROTULO[e.rotulo];
      if (!m) continue;
      total[m] = (total[m] ?? 0) + e.series * vezes;
    }
  }
  return total;
}