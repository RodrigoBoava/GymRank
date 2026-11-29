import { test } from "node:test";
import assert from "node:assert/strict";
import {
  bfDeurenberg, bfNavy, bfNavyPolegadas, classificarBF, compararRegistros, composicao, imc,
  metasPadrao, resultadosDisponiveis, simularMeta, validarBio,
} from "../src/lib/composicaoCorporal.js";
import { MEDIDAS, validarMedidas } from "../src/lib/corpo.js";

const perto = (a, b, tol = 0.15) => assert.ok(Math.abs(a - b) <= tol, `${a} deveria ser ~${b}`);

test("US Navy homem: exemplo conhecido (178 cm, pescoço 38, abdômen 85) ≈ 16,4%", () => {
  const r = bfNavy({ sexo: "masculino", altura_cm: 178, pescoco_cm: 38, abdomen_cm: 85 });
  perto(r.valor, 16.4);
});

test("US Navy mulher: exemplo conhecido (165 cm, pescoço 32, cintura 70, quadril 95) ≈ 24,9%", () => {
  const r = bfNavy({ sexo: "feminino", altura_cm: 165, pescoco_cm: 32, cintura_cm: 70, quadril_cm: 95 });
  perto(r.valor, 24.9);
});

test("US Navy: versão em cm é equivalente à fórmula original em polegadas (diferença < 0,6 ponto)", () => {
  const casos = [
    { sexo: "masculino", altura_cm: 170, pescoco_cm: 36, abdomen_cm: 80 },
    { sexo: "masculino", altura_cm: 185, pescoco_cm: 41, abdomen_cm: 102 },
    { sexo: "masculino", altura_cm: 175, pescoco_cm: 39, abdomen_cm: 92 },
    { sexo: "feminino", altura_cm: 160, pescoco_cm: 31, cintura_cm: 68, quadril_cm: 94 },
    { sexo: "feminino", altura_cm: 172, pescoco_cm: 34, cintura_cm: 85, quadril_cm: 110 },
  ];
  for (const c of casos) {
    const cm = bfNavy(c).valor;
    const pol = bfNavyPolegadas(c);
    assert.ok(Math.abs(cm - pol) < 0.6, `${JSON.stringify(c)}: cm ${cm} x pol ${pol.toFixed(2)}`);
  }
});

test("US Navy: lista o que falta e valida medidas impossíveis", () => {
  assert.deepEqual(bfNavy({ sexo: "masculino", altura_cm: 178, pescoco_cm: 38 }).faltam, ["abdômen (altura do umbigo)"]);
  assert.deepEqual(bfNavy({ sexo: "feminino", altura_cm: 165, pescoco_cm: 32, cintura_cm: 70 }).faltam, ["quadril"]);
  assert.deepEqual(bfNavy({ altura_cm: 178, pescoco_cm: 38, abdomen_cm: 85 }).faltam.includes("sexo no perfil"), true);
  assert.match(bfNavy({ sexo: "masculino", altura_cm: 178, pescoco_cm: 40, abdomen_cm: 38 }).erro, /maior que o pescoço/);
});

test("Deurenberg: exemplo do enunciado (homem 30 anos, 80 kg, 178 cm) = 21,0%", () => {
  // IMC = 80 / 1,78² = 25,25 → 1,2·25,25 + 0,23·30 − 10,8 − 5,4 = 21,0
  perto(imc(80, 178), 25.25, 0.01);
  const r = bfDeurenberg({ sexo: "masculino", peso_kg: 80, altura_cm: 178, idade: 30 });
  assert.equal(r.valor, 21);
  assert.equal(r.imc, 25.2);
});

test("Deurenberg: mulher (25 anos, 60 kg, 165 cm) = 26,8% e exige adulto", () => {
  // IMC 22,04 → 26,45 + 5,75 − 0 − 5,4 = 26,8
  assert.equal(bfDeurenberg({ sexo: "feminino", peso_kg: 60, altura_cm: 165, idade: 25 }).valor, 26.8);
  assert.match(bfDeurenberg({ sexo: "masculino", peso_kg: 60, altura_cm: 170, idade: 16 }).erro, /adultos/);
  assert.deepEqual(bfDeurenberg({ sexo: "masculino", peso_kg: 80 }).faltam, ["altura", "idade"]);
});

test("Composição: massa de gordura e massa magra", () => {
  assert.deepEqual(composicao(80, 20), { peso: 80, gordura_pct: 20, massa_gordura: 16, massa_magra: 64 });
  assert.equal(composicao(0, 20), null);
});

test("Classificação ACE por sexo", () => {
  assert.equal(classificarBF(12, "masculino").nome, "Atleta");
  assert.equal(classificarBF(16, "masculino").nome, "Fitness");
  assert.equal(classificarBF(20, "masculino").nome, "Média");
  assert.equal(classificarBF(26, "masculino").nome, "Acima do recomendado");
  assert.equal(classificarBF(23, "feminino").nome, "Fitness");
  assert.equal(classificarBF(12, "feminino").nome, "Gordura essencial");
});

test("Simulador de metas: peso-alvo = massa magra / (1 − meta)", () => {
  // 80 kg com 20% → magra 64 kg. Meta 15%: 64 / 0,85 = 75,29 → perder 4,7 kg
  const m15 = simularMeta({ peso_kg: 80, gordura_pct: 20, alvo_pct: 15, sexo: "masculino" });
  assert.equal(m15.peso_alvo, 75.3);
  assert.equal(m15.diferenca, 4.7);
  assert.equal(m15.gordura_a_perder, 4.7);
  // Meta 10%: 64 / 0,9 = 71,11 → perder 8,9 kg
  assert.equal(simularMeta({ peso_kg: 80, gordura_pct: 20, alvo_pct: 10, sexo: "masculino" }).peso_alvo, 71.1);
  // Já abaixo da meta
  assert.equal(simularMeta({ peso_kg: 70, gordura_pct: 11, alvo_pct: 12, sexo: "masculino" }).atingida, true);
  // Meta abaixo do mínimo seguro para mulher
  assert.equal(simularMeta({ peso_kg: 60, gordura_pct: 28, alvo_pct: 12, sexo: "feminino" }).abaixoDoSeguro, true);
  assert.deepEqual(metasPadrao("masculino"), [15, 12, 10]);
});

test("Bioimpedância: valida faixas e coerência entre os valores", () => {
  assert.deepEqual(validarBio({ gordura_pct: "18,5", peso_kg: "80", massa_gordura_kg: "14,8", massa_magra_kg: "65,2" }).linha,
    { gordura_pct: 18.5, peso_kg: 80, massa_gordura_kg: 14.8, massa_magra_kg: 65.2 });
  assert.match(validarBio({ peso_kg: "80", massa_gordura_kg: "85" }).erro, /menor que o peso/);
  assert.match(validarBio({ peso_kg: "80", massa_gordura_kg: "10", massa_magra_kg: "50" }).erro, /somar perto do peso/);
  assert.match(validarBio({ peso_kg: "80", gordura_pct: "20", massa_gordura_kg: "30" }).erro, /não batem/);
  assert.match(validarBio({ massa_magra_kg: "50", massa_muscular_kg: "55" }).erro, /muscular/);
  assert.match(validarBio({ idade_metabolica: "30,5" }).erro, /inteiro/);
  assert.match(validarBio({}).erro, /pelo menos um/);
});

test("Resultados disponíveis: mais recente de cada fonte, sem misturar", () => {
  const r = resultadosDisponiveis(
    [{ data: "2026-11-01", metodo: "navy", gordura_pct: 18, peso_kg: 80 }, { data: "2026-11-20", metodo: "navy", gordura_pct: 17, peso_kg: 79 }],
    [{ data: "2026-11-25", peso_kg: 79, massa_gordura_kg: 15.8 }]
  );
  assert.deepEqual(r.map((x) => [x.fonte, x.gordura_pct]), [["bio", 20], ["navy", 17]]);
});

test("Medidas: novos campos, lados e dados da avaliação", () => {
  assert.equal(MEDIDAS.length, 11);
  const { linha } = validarMedidas({ pescoco_cm: "38", abdomen_cm: "85,5", braco_esq_cm: "36", peso_kg: "80", idade: "30" });
  assert.deepEqual(linha, { pescoco_cm: 38, abdomen_cm: 85.5, braco_esq_cm: 36, peso_kg: 80, idade: 30 });
  assert.match(validarMedidas({ idade: "30" }).erro, /pelo menos uma/);
  assert.match(validarMedidas({ pescoco_cm: "38", idade: "30,5" }).erro, /inteiro/);
  assert.match(validarMedidas({ pescoco_cm: "5" }).erro, /Pescoço/);
});

test("Comparação entre avaliações só usa medidas presentes nas duas", () => {
  const c = compararRegistros({ cintura_cm: 85, braco_cm: 35 }, { cintura_cm: 82.5, peito_cm: 100 }, MEDIDAS);
  assert.deepEqual(c.map((x) => [x.id, x.diferenca]), [["cintura_cm", -2.5]]);
});
import { fmt } from "../src/lib/composicaoCorporal.js";
import { num } from "../src/lib/cargas.js";
test("peso com 2 casas decimais (81,25 kg) em todo o fluxo", () => {
  assert.equal(num("81,25"), 81.25);
  assert.equal(validarMedidas({ peso_kg: "81,25", pescoco_cm: "38,46" }).linha.peso_kg, 81.25);
  assert.equal(validarMedidas({ pescoco_cm: "38,46" }).linha.pescoco_cm, 38.5); // medidas continuam com 1 casa
  assert.equal(validarBio({ peso_kg: "81,25" }).linha.peso_kg, 81.25);
  assert.equal(composicao(81.25, 20).peso, 81.25);
  assert.equal(fmt(81.25, 2), "81,25");
  assert.equal(fmt(80.5, 2), "80,5");
  assert.equal(fmt(80, 2), "80");
  assert.equal(fmt(16.4), "16,4");
  assert.equal(fmt(20), "20");
});