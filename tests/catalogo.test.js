import { test } from "node:test";
import assert from "node:assert/strict";
import { GRUPOS } from "../src/data/exercicios.js";
import { DESCRICOES_PEITO } from "../src/data/descricoes/peito.js";
import { DESCRICOES_PERNA } from "../src/data/descricoes/perna.js";
import { DESCRICOES_COSTAS } from "../src/data/descricoes/costas.js";
import { DESCRICOES_OMBRO } from "../src/data/descricoes/ombro.js";
import { DESCRICOES_BICEPS } from "../src/data/descricoes/biceps.js";
import { DESCRICOES_TRICEPS } from "../src/data/descricoes/triceps.js";
import { DESCRICOES_ANTEBRACO } from "../src/data/descricoes/antebraco.js";
import { DESCRICOES_ABDOMEN } from "../src/data/descricoes/abdomen.js";
import { DESCRICOES_CARDIO } from "../src/data/descricoes/cardio.js";
import { tipoCargaDoExercicio, ehUnilateral } from "../src/lib/cargas.js";

const POR_GRUPO = {
  peito: DESCRICOES_PEITO, perna: DESCRICOES_PERNA, costas: DESCRICOES_COSTAS, ombro: DESCRICOES_OMBRO, biceps: DESCRICOES_BICEPS,
  triceps: DESCRICOES_TRICEPS, antebraco: DESCRICOES_ANTEBRACO, abdomen: DESCRICOES_ABDOMEN, cardio: DESCRICOES_CARDIO,
};
const DESCRICOES = Object.assign({}, ...Object.values(POR_GRUPO));
const todos = GRUPOS.flatMap((g) => g.subgrupos.flatMap((s) => s.exercicios));

test("nenhum exercício repetido no catálogo", () => {
  const vistos = new Set(); const repetidos = todos.filter((n) => (vistos.has(n) ? true : (vistos.add(n), false)));
  assert.deepEqual(repetidos, []);
});

test("todo exercício tem o 'Como fazer' completo", () => {
  const faltando = [];
  for (const nome of todos) {
    const d = DESCRICOES[nome];
    if (!d) { faltando.push(`${nome}: sem descrição`); continue; }
    for (const c of ["equipamento", "posicao", "respiracao"]) if (!d[c]?.trim()) faltando.push(`${nome}: ${c}`);
    for (const c of ["execucao", "principais", "erros", "dicas"]) if (!Array.isArray(d[c]) || !d[c].length) faltando.push(`${nome}: ${c}`);
    if (!Array.isArray(d.secundarios)) faltando.push(`${nome}: secundarios`);
  }
  assert.deepEqual(faltando, []);
});

test("nenhuma descrição sobrando (nome diferente do catálogo)", () => {
  const nomes = new Set(todos);
  assert.deepEqual(Object.keys(DESCRICOES).filter((n) => !nomes.has(n)), []);
});

test("cada descrição está no arquivo do seu grupo", () => {
  for (const g of GRUPOS) for (const s of g.subgrupos) for (const n of s.exercicios) assert.ok(POR_GRUPO[g.id][n], `${n} deveria estar em descricoes/${g.id}.js`);
});

test("tipo de carga dos exercícios novos", () => {
  const tipo = (n, g) => tipoCargaDoExercicio(n, DESCRICOES[n].equipamento, g);
  assert.equal(tipo("Voador reto (fly na máquina)", "peito"), "maquina");
  assert.equal(tipo("Tríceps cruzado na polia alta", "triceps"), "maquina");
  assert.equal(tipo("Mergulho nas paralelas com peso", "peito"), "peso_corporal");
  assert.equal(tipo("Elevação lateral inclinada (lean-away)", "ombro"), "halter");
  assert.equal(tipo("Frog pump (ponte com pés unidos)", "perna"), "peso_corporal");
  assert.equal(tipo("Agachamento Zercher", "perna"), "barra");
  assert.equal(tipo("JM press", "triceps"), "barra");
  assert.equal(tipo("Barra fixa negativa (excêntrica)", "costas"), "peso_corporal");
  assert.ok(ehUnilateral("Rosca taça (waiter curl)") && ehUnilateral("Desvio radial com halter") && ehUnilateral("Carregamento unilateral (suitcase carry)"));
  assert.ok(!ehUnilateral("Agachamento com halteres") && !ehUnilateral("Tate press"));
});

test("busca por apelidos de academia", async () => {
  const { correspondeBusca, normalizar } = await import("../src/data/exercicios.js");
  const achar = (t) => todos.filter((n) => correspondeBusca(n, normalizar(t)));
  assert.ok(achar("voador").includes("Crucifixo na máquina (peck deck)"));
  assert.ok(achar("voador").includes("Voador inclinado na máquina"));
  assert.ok(achar("pulley").includes("Puxada frontal pegada aberta"));
  assert.ok(achar("gêmeos").includes("Panturrilha em pé na máquina"));
  assert.ok(achar("triceps cross").includes("Tríceps cruzado na polia alta"));
  // apelido não pode existir para nome fora do catálogo
  const src = (await import("node:fs")).readFileSync(new URL("../src/data/exercicios.js", import.meta.url), "utf8");
  const nomesApelidos = [...src.slice(src.indexOf("const APELIDOS")).matchAll(/^  "([^"]+)":/gm)].map((m) => m[1]);
  assert.deepEqual(nomesApelidos.filter((n) => !todos.includes(n)), []);
});

test("números do catálogo da página inicial batem com o catálogo", async () => {
  const { NUMEROS_CATALOGO } = await import("../src/data/numerosCatalogo.js");
  const { contarExercicios } = await import("../src/data/exercicios.js");
  assert.deepEqual(NUMEROS_CATALOGO, {
    exercicios: GRUPOS.reduce((t, g) => t + contarExercicios(g), 0),
    grupos: GRUPOS.length,
    subgrupos: GRUPOS.reduce((t, g) => t + g.subgrupos.length, 0),
  });
});
