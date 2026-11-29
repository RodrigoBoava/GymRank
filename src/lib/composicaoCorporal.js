// Composição corporal: estimativas de BF%, massa gorda/magra, classificação e metas.
// Todas as funções são puras (sem banco), para poderem ser testadas com exemplos conhecidos.

const umDec = (v) => Math.round(v * 10) / 10;

// Número no formato brasileiro (vírgula), sem ",0" no final
export const fmt = (v, casas = 1) => {
  if (v == null || Number.isNaN(Number(v))) return "–";
  const s = Number(v).toFixed(casas);
  return (s.includes(".") ? s.replace(/\.?0+$/, "") : s).replace(".", ","); // 81,25 · 80,5 · 80
};
const duasCasas = (v) => Math.round(v * 100) / 100;
const log10 = Math.log10;

export const METODOS = {
  navy: {
    nome: "US Navy",
    descricao: "Circunferências do pescoço e do abdômen (homens) ou da cintura e do quadril (mulheres), mais a altura.",
    precisao: "Erro típico de 3 a 4 pontos percentuais em relação a métodos de referência.",
  },
  deurenberg: {
    nome: "IMC + idade (Deurenberg)",
    descricao: "Estimativa indireta a partir do IMC, da idade e do sexo.",
    precisao: "Estimativa indireta, com erros individuais grandes: superestima a gordura de quem tem muita massa muscular e pode subestimar em quem tem pouca.",
  },
  bio: {
    nome: "Bioimpedância",
    descricao: "Valor medido por balança ou aparelho de bioimpedância e digitado por você.",
    precisao: "Varia com hidratação, refeição recente e treino. Compare sempre nas mesmas condições.",
  },
};

export const AVISO_ESTIMATIVA =
  "Importante: o resultado é uma estimativa, não uma medição exata. O método pode apresentar diferenças em relação ao DEXA ou à avaliação por dobras cutâneas.";

const NOMES_CAMPOS = {
  altura_cm: "altura", pescoco_cm: "pescoço", abdomen_cm: "abdômen (altura do umbigo)",
  cintura_cm: "cintura", quadril_cm: "quadril", peso_kg: "peso", idade: "idade", sexo: "sexo no perfil",
};
const faltando = (dados, campos) => campos.filter((c) => !(Number(dados[c]) > 0) && !(c === "sexo" && dados.sexo)).map((c) => NOMES_CAMPOS[c]);

/**
 * US Navy (Hodgdon & Beckett, 1984), versão em centímetros:
 *   Homens:   BF% = 495 / (1,0324 − 0,19077·log10(abdômen − pescoço) + 0,15456·log10(altura)) − 450
 *   Mulheres: BF% = 495 / (1,29579 − 0,35004·log10(cintura + quadril − pescoço) + 0,22100·log10(altura)) − 450
 * Equivalente à fórmula original em polegadas (ver bfNavyPolegadas, usada nos testes).
 */
export function bfNavy({ sexo, altura_cm, pescoco_cm, abdomen_cm, cintura_cm, quadril_cm }) {
  const dados = { sexo, altura_cm, pescoco_cm, abdomen_cm, cintura_cm, quadril_cm };
  const campos = sexo === "feminino" ? ["sexo", "altura_cm", "pescoco_cm", "cintura_cm", "quadril_cm"] : ["sexo", "altura_cm", "pescoco_cm", "abdomen_cm"];
  const faltam = faltando(dados, campos);
  if (faltam.length) return { faltam };

  const h = Number(altura_cm);
  const pescoco = Number(pescoco_cm);
  let bf;
  if (sexo === "masculino") {
    const dif = Number(abdomen_cm) - pescoco;
    if (dif <= 0) return { erro: "O abdômen precisa ser maior que o pescoço. Confira as medidas." };
    bf = 495 / (1.0324 - 0.19077 * log10(dif) + 0.15456 * log10(h)) - 450;
  } else {
    const soma = Number(cintura_cm) + Number(quadril_cm) - pescoco;
    if (soma <= 0) return { erro: "Cintura + quadril precisam ser maiores que o pescoço. Confira as medidas." };
    bf = 495 / (1.29579 - 0.35004 * log10(soma) + 0.221 * log10(h)) - 450;
  }
  if (!Number.isFinite(bf) || bf < 2 || bf > 70) return { erro: "O resultado ficou fora do esperado (2% a 70%). Confira se as medidas foram tiradas nos pontos certos." };
  return { valor: umDec(bf), entradas: sexo === "masculino" ? { altura_cm: h, pescoco_cm: pescoco, abdomen_cm: Number(abdomen_cm) } : { altura_cm: h, pescoco_cm: pescoco, cintura_cm: Number(cintura_cm), quadril_cm: Number(quadril_cm) } };
}

// Fórmula original em polegadas (só para conferência)
export function bfNavyPolegadas({ sexo, altura_cm, pescoco_cm, abdomen_cm, cintura_cm, quadril_cm }) {
  const pol = (cm) => cm / 2.54;
  if (sexo === "masculino") return 86.01 * log10(pol(abdomen_cm - pescoco_cm)) - 70.041 * log10(pol(altura_cm)) + 36.76;
  return 163.205 * log10(pol(cintura_cm + quadril_cm - pescoco_cm)) - 97.684 * log10(pol(altura_cm)) - 78.387;
}

export const imc = (peso_kg, altura_cm) => (peso_kg > 0 && altura_cm > 0 ? peso_kg / (altura_cm / 100) ** 2 : null);

/**
 * Deurenberg et al. (1991): BF% = 1,20·IMC + 0,23·idade − 10,8·sexo − 5,4  (sexo: masculino = 1, feminino = 0)
 * Validada para adultos (18 anos ou mais).
 */
export function bfDeurenberg({ sexo, peso_kg, altura_cm, idade }) {
  const faltam = faltando({ sexo, peso_kg, altura_cm, idade }, ["sexo", "peso_kg", "altura_cm", "idade"]);
  if (faltam.length) return { faltam };
  if (Number(idade) < 18) return { erro: "Esta fórmula vale para adultos (18 anos ou mais)." };
  const valorImc = imc(Number(peso_kg), Number(altura_cm));
  const bf = 1.2 * valorImc + 0.23 * Number(idade) - 10.8 * (sexo === "masculino" ? 1 : 0) - 5.4;
  if (!Number.isFinite(bf) || bf < 2 || bf > 70) return { erro: "O resultado ficou fora do esperado (2% a 70%). Confira peso, altura e idade." };
  return { valor: umDec(bf), imc: umDec(valorImc), entradas: { peso_kg: Number(peso_kg), altura_cm: Number(altura_cm), idade: Number(idade) } };
}

// Massa de gordura = peso × BF% / 100; massa magra = peso − massa de gordura
export function composicao(peso_kg, gordura_pct) {
  const peso = Number(peso_kg);
  const bf = Number(gordura_pct);
  if (!(peso > 0) || !(bf > 0 && bf < 100)) return null;
  const gordura = (peso * bf) / 100;
  return { peso: duasCasas(peso), gordura_pct: umDec(bf), massa_gordura: umDec(gordura), massa_magra: umDec(peso - gordura) };
}

// Faixas do American Council on Exercise (ACE)
const FAIXAS = {
  masculino: [
    { ate: 5.99, nome: "Gordura essencial", cor: "#4aa3ff" },
    { ate: 13.99, nome: "Atleta", cor: "#22c55e" },
    { ate: 17.99, nome: "Fitness", cor: "#22c55e" },
    { ate: 24.99, nome: "Média", cor: "#facc15" },
    { ate: 100, nome: "Acima do recomendado", cor: "#ff6a13" },
  ],
  feminino: [
    { ate: 13.99, nome: "Gordura essencial", cor: "#4aa3ff" },
    { ate: 20.99, nome: "Atleta", cor: "#22c55e" },
    { ate: 24.99, nome: "Fitness", cor: "#22c55e" },
    { ate: 31.99, nome: "Média", cor: "#facc15" },
    { ate: 100, nome: "Acima do recomendado", cor: "#ff6a13" },
  ],
};
export const faixasBF = (sexo) => FAIXAS[sexo === "feminino" ? "feminino" : "masculino"];

export function classificarBF(gordura_pct, sexo) {
  const bf = Number(gordura_pct);
  if (!(bf > 0)) return null;
  const faixas = faixasBF(sexo);
  const i = faixas.findIndex((f) => bf <= f.ate);
  return { ...faixas[i], indice: i };
}

// Metas sugeridas. Para mulheres, 10% a 15% fica na faixa de gordura essencial (risco à saúde),
// então as metas padrão são 20%, 22% e 25%.
export const metasPadrao = (sexo) => (sexo === "feminino" ? [25, 22, 20] : [15, 12, 10]);
export const MINIMO_SEGURO = { masculino: 6, feminino: 14 };

/**
 * Peso-alvo = massa magra atual / (1 − BF% desejado)
 * Peso a perder = peso atual − peso-alvo (pressupõe a massa magra 100% preservada)
 */
export function simularMeta({ peso_kg, gordura_pct, alvo_pct, sexo }) {
  const c = composicao(peso_kg, gordura_pct);
  const alvo = Number(alvo_pct);
  if (!c || !(alvo > 0 && alvo < 100)) return null;
  const abaixoDoSeguro = alvo < (MINIMO_SEGURO[sexo] ?? 6);
  if (c.gordura_pct <= alvo) return { alvo, atingida: true, abaixoDoSeguro, peso_atual: c.peso };
  const pesoAlvo = c.massa_magra / (1 - alvo / 100);
  const gorduraFinal = pesoAlvo - c.massa_magra;
  return {
    alvo,
    atingida: false,
    abaixoDoSeguro,
    peso_atual: c.peso,
    peso_alvo: umDec(pesoAlvo),
    gordura_a_perder: umDec(c.massa_gordura - gorduraFinal),
    diferenca: umDec(c.peso - pesoAlvo),
    massa_magra: c.massa_magra,
  };
}

/**
 * Resultado mais recente de cada fonte, para escolher a base das metas.
 * avaliacoes: [{ data, metodo, gordura_pct, peso_kg }], bios: [{ data, gordura_pct, peso_kg, massa_gordura_kg }]
 */
export function resultadosDisponiveis(avaliacoes = [], bios = []) {
  const lista = [];
  for (const metodo of ["navy", "deurenberg"]) {
    const a = avaliacoes.filter((x) => x.metodo === metodo).sort((x, y) => y.data.localeCompare(x.data))[0];
    if (a) lista.push({ fonte: metodo, data: a.data, gordura_pct: Number(a.gordura_pct), peso_kg: Number(a.peso_kg) });
  }
  const b = bios
    .map((x) => ({ ...x, gordura_pct: x.gordura_pct ?? (x.massa_gordura_kg && x.peso_kg ? (x.massa_gordura_kg / x.peso_kg) * 100 : null) }))
    .filter((x) => x.gordura_pct && x.peso_kg)
    .sort((x, y) => y.data.localeCompare(x.data))[0];
  if (b) lista.push({ fonte: "bio", data: b.data, gordura_pct: umDec(Number(b.gordura_pct)), peso_kg: Number(b.peso_kg) });
  return lista.sort((x, y) => y.data.localeCompare(x.data));
}

// ===== Bioimpedância =====
export const CAMPOS_BIO = [
  { id: "gordura_pct", nome: "Gordura corporal", unidade: "%", min: 2, max: 70 },
  { id: "peso_kg", nome: "Peso", unidade: "kg", min: 20, max: 400, casas: 2 },
  { id: "massa_gordura_kg", nome: "Massa de gordura", unidade: "kg", min: 0.5, max: 300 },
  { id: "massa_muscular_kg", nome: "Massa muscular", unidade: "kg", min: 5, max: 200 },
  { id: "massa_magra_kg", nome: "Massa magra", unidade: "kg", min: 10, max: 300 },
  { id: "agua_pct", nome: "Água corporal", unidade: "%", min: 20, max: 80 },
  { id: "gordura_visceral", nome: "Gordura visceral", unidade: "nível", min: 1, max: 60 },
  { id: "idade_metabolica", nome: "Idade metabólica", unidade: "anos", min: 10, max: 110, inteiro: true, opcional: true },
];

const numero = (v) => {
  if (v == null || String(v).trim() === "") return null;
  const n = Number(String(v).replace(",", "."));
  return Number.isFinite(n) ? n : NaN;
};

export function validarBio(valores) {
  const linha = {};
  for (const c of CAMPOS_BIO) {
    const n = numero(valores[c.id]);
    if (n == null) continue;
    if (Number.isNaN(n) || n < c.min || n > c.max) return { erro: `${c.nome}: informe um valor entre ${c.min} e ${c.max}${c.unidade === "%" ? "%" : ` ${c.unidade}`}.` };
    if (c.inteiro && !Number.isInteger(n)) return { erro: `${c.nome}: use um número inteiro.` };
    linha[c.id] = c.casas === 2 ? duasCasas(n) : umDec(n);
  }
  if (!Object.keys(linha).length) return { erro: "Preencha pelo menos um resultado." };
  const { peso_kg: p, massa_gordura_kg: mg, massa_magra_kg: mm, massa_muscular_kg: mus, gordura_pct: bf } = linha;
  if (p && mg && mg >= p) return { erro: "A massa de gordura precisa ser menor que o peso." };
  if (p && mm && mm > p) return { erro: "A massa magra não pode ser maior que o peso." };
  if (mm && mus && mus > mm) return { erro: "A massa muscular não pode ser maior que a massa magra." };
  if (p && mg && mm && Math.abs(mg + mm - p) > Math.max(1.5, p * 0.03)) return { erro: "Massa de gordura + massa magra deveriam somar perto do peso. Confira os valores." };
  if (p && bf && mg && Math.abs((p * bf) / 100 - mg) > Math.max(1.5, mg * 0.1)) return { erro: "Gordura (%) e massa de gordura (kg) não batem com o peso. Confira os valores." };
  return { linha };
}

// ===== Comparação entre duas avaliações =====
// campos: [{ id, nome, unidade }]; devolve só o que existe nas duas
export function compararRegistros(antes, depois, campos) {
  return campos
    .filter((c) => antes?.[c.id] != null && depois?.[c.id] != null)
    .map((c) => ({ ...c, antes: Number(antes[c.id]), depois: Number(depois[c.id]), diferenca: umDec(Number(depois[c.id]) - Number(antes[c.id])) }));
}