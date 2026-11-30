import { test } from "node:test";
import assert from "node:assert/strict";
import { limparPreferencias, metasDoCardapio, totalDosItens } from "../src/lib/cardapio.js";

const macros = { proteina_g: 146, carbo_g: 350, gordura_g: 73 };

test("dia inteiro: 4 refeições somando a meta", () => {
  const { refeicoes } = metasDoCardapio({ meta: 2639, macros, considerar: false });
  assert.deepEqual(refeicoes.map((r) => r.momento), ["cafe", "almoco", "lanche", "jantar"]);
  const soma = refeicoes.reduce((t, r) => t + r.kcal, 0);
  assert.ok(Math.abs(soma - 2639) <= 2, `soma ${soma}`);
  assert.equal(refeicoes.find((r) => r.momento === "almoco").kcal, Math.round(2639 * 0.35));
});

test("considera o que já comeu: só lanche e jantar com o que sobrou", () => {
  const consumido = { kcal: 1747, proteina_g: 77.1, carbo_g: 171.7, gordura_g: 83.6 };
  const r = metasDoCardapio({ meta: 2639, macros, consumido, feitas: ["cafe", "almoco"] });
  assert.deepEqual(r.refeicoes.map((x) => x.momento), ["lanche", "jantar"]);
  assert.equal(r.restante.kcal, 892);
  assert.ok(r.avisos.includes("gordura-passou"));
  const lanche = r.refeicoes[0];
  assert.equal(lanche.kcal, Math.round(892 * 0.15 / 0.4));
  assert.ok(lanche.gordura_g >= 4, "sempre deixa um pouco de gordura");
  assert.ok(r.refeicoes.reduce((t, x) => t + x.proteina_g, 0) <= 70);
});

test("sobra pequena: junta em menos refeições; meta batida: não sugere", () => {
  const poucas = metasDoCardapio({ meta: 2000, macros, consumido: { kcal: 1700, proteina_g: 100, carbo_g: 200, gordura_g: 50 }, feitas: ["cafe"] });
  assert.ok(poucas.refeicoes.length < 3);
  assert.ok(poucas.refeicoes.every((r) => r.kcal >= 120));
  assert.deepEqual(metasDoCardapio({ meta: 2000, macros, consumido: { kcal: 1950 } }).avisos, ["meta-batida"]);
  assert.deepEqual(metasDoCardapio({ meta: 2000, macros, feitas: ["cafe", "almoco", "lanche", "jantar"] }).avisos, ["todas-feitas"]);
  assert.deepEqual(metasDoCardapio({ meta: null, macros }).avisos, ["sem-meta"]);
});

test("preferências só aceitam as opções conhecidas; totais dos itens", () => {
  assert.deepEqual(limparPreferencias(["vegetariano", "x", "vegetariano", "pouco_sal"]), ["vegetariano", "pouco_sal"]);
  assert.deepEqual(totalDosItens([{ kcal: 100, proteina_g: 10, carbo_g: 5, gordura_g: 2 }, { kcal: 50, proteina_g: 1 }]), { kcal: 150, proteina_g: 11, carbo_g: 5, gordura_g: 2 });
});
