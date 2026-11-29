import test from "node:test";
import assert from "node:assert/strict";
import { ligaDe, LIGAS, sequenciaDias, sequenciaSemanas, resumoEventos, normalizarCodigo, CONQUISTAS } from "../src/lib/ranking.js";

test("ligas pela pontuação total", () => {
  assert.equal(ligaDe(0).liga.nome, "Ferro");
  assert.equal(ligaDe(99).liga.nome, "Ferro");
  assert.equal(ligaDe(100).liga.nome, "Bronze");
  assert.equal(ligaDe(250).liga.nome, "Prata");
  assert.equal(ligaDe(99999).liga.nome, "Lenda");
  assert.equal(ligaDe(99999).proxima, null);
  const meio = ligaDe(175); // Bronze 100 -> Prata 250
  assert.equal(meio.faltam, 75);
  assert.equal(meio.progresso, 0.5);
  for (let i = 1; i < LIGAS.length; i++) assert.ok(LIGAS[i].min > LIGAS[i - 1].min);
});

test("sequência de dias termina hoje ou ontem", () => {
  assert.equal(sequenciaDias(["2026-11-27", "2026-11-28", "2026-11-29"], "2026-11-29"), 3);
  assert.equal(sequenciaDias(["2026-11-27", "2026-11-28"], "2026-11-29"), 2); // hoje ainda não bateu
  assert.equal(sequenciaDias(["2026-11-26", "2026-11-27"], "2026-11-29"), 0); // falhou ontem
  assert.equal(sequenciaDias([], "2026-11-29"), 0);
});

test("sequência de semanas (domingo a sábado)", () => {
  // hoje: domingo 29/11 (semana nova começou hoje, ainda não bateu a meta)
  assert.equal(sequenciaSemanas(["2026-11-25", "2026-11-18", "2026-11-12"], "2026-11-29"), 3);
  assert.equal(sequenciaSemanas(["2026-11-25", "2026-11-04"], "2026-11-29"), 1);
  assert.equal(sequenciaSemanas(["2026-11-30", "2026-11-25"], "2026-12-01"), 2);
  assert.equal(sequenciaSemanas(["2026-11-11"], "2026-11-29"), 0);
});

test("resumo dos eventos: totais, semana, conquistas e progresso", () => {
  const ev = [
    { data: "2026-11-24", tipo: "treino", pontos: 10 },
    { data: "2026-11-24", tipo: "conquista:primeiro_treino", pontos: 10 },
    { data: "2026-11-27", tipo: "treino", pontos: 10 },
    { data: "2026-11-28", tipo: "agua", pontos: 5 },
    { data: "2026-11-29", tipo: "agua", pontos: 5 },
    { data: "2026-11-29", tipo: "recorde", pontos: 15 },
  ];
  const r = resumoEventos(ev, "2026-11-29");
  assert.equal(r.total, 55);
  assert.equal(r.semana, 20); // semana começou domingo 29
  assert.equal(r.sequenciaAgua, 2);
  assert.equal(r.medidas.treinos, 2);
  const primeiro = r.conquistas.find((c) => c.id === "primeiro_treino");
  assert.equal(primeiro.data, "2026-11-24");
  const dez = r.conquistas.find((c) => c.id === "treinos_10");
  assert.equal(dez.data, null);
  assert.equal(dez.atual, 2);
  assert.equal(dez.progresso, 0.2);
  assert.equal(r.recentes[0].data, "2026-11-29");
  assert.equal(resumoEventos(null, "2026-11-29").total, 0);
});

test("ids das conquistas batem com o banco e código de convite é normalizado", async () => {
  const fs = await import("node:fs");
  const sql = fs.readFileSync(new URL("../supabase/migracoes/005_ranking.sql", import.meta.url), "utf8");
  for (const c of CONQUISTAS) assert.ok(sql.includes(`'${c.id}'`) || sql.includes(`conquista:${c.id}`), c.id);
  assert.equal(normalizarCodigo(" 2fq-3gb x"), "2FQ3GB");
});
import { pontuaNaData } from "../src/lib/ranking.js";
test("prazo de pontos: até 2 dias para trás e 1 para frente (igual ao banco)", () => {
  assert.equal(pontuaNaData("2026-11-29", "2026-11-29"), true);
  assert.equal(pontuaNaData("2026-11-27", "2026-11-29"), true);
  assert.equal(pontuaNaData("2026-11-26", "2026-11-29"), false);
  assert.equal(pontuaNaData("2026-11-30", "2026-11-29"), true);
  assert.equal(pontuaNaData("2026-12-01", "2026-11-29"), false);
  assert.equal(pontuaNaData("2026-03-01", "2026-03-03"), true); // virada de mês
});
