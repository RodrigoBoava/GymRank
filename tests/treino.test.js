import test from "node:test";
import assert from "node:assert/strict";
import { sugerirCarga, incrementoDaCarga } from "../src/lib/progressao.js";
import { volumeSemanal, faixaSeries, formatarVolume } from "../src/lib/volume.js";
import { formatarTempo } from "../src/lib/descanso.js";

const s = (...pares) => pares.map(([kg, reps]) => ({ kg: String(kg), reps }));

test("progressão: bateu as reps em todas as séries -> sobe no salto do equipamento", () => {
  const r = sugerirCarga({ series: s([40, 10], [40, 10], [40, 10]), alvoReps: 10, tipo: "barra" });
  assert.equal(r.acao, "subir");
  assert.equal(r.kg, 42.5);
  assert.match(r.texto, /42,5 kg/);
  assert.equal(r.ultima, "40 kg × 10, 10, 10");
  assert.equal(sugerirCarga({ series: s([20, 12], [20, 12]), alvoReps: 12, tipo: "barra", porLado: true }).kg, 21.25);
  assert.equal(sugerirCarga({ series: s([60, 10], [60, 10]), alvoReps: 10, tipo: "maquina" }).kg, 65);
  assert.equal(sugerirCarga({ series: s([12, 10], [12, 10]), alvoReps: 10, tipo: "halter" }).kg, 14);
  assert.equal(sugerirCarga({ series: s([8, 10], [8, 10]), alvoReps: 10, tipo: "halter" }).kg, 9);
});

test("progressão: faltaram poucas reps -> mantém; muito abaixo -> reduz", () => {
  const manter = sugerirCarga({ series: s([40, 10], [40, 9], [40, 8]), alvoReps: 10, tipo: "barra" });
  assert.equal(manter.acao, "manter");
  assert.equal(manter.kg, 40);
  const reduzir = sugerirCarga({ series: s([50, 5], [50, 4]), alvoReps: 10, tipo: "barra" });
  assert.equal(reduzir.acao, "reduzir");
  assert.equal(reduzir.kg, 45);
  assert.ok(reduzir.kg < 50);
  // redução sempre de pelo menos um salto
  assert.equal(sugerirCarga({ series: s([10, 3]), alvoReps: 12, tipo: "maquina" }).kg, 7.5);
});

test("progressão: peso corporal e casos sem sugestão", () => {
  assert.equal(sugerirCarga({ series: s([0, 12], [0, 12]), alvoReps: 12, tipo: "peso_corporal" }).alvoReps, 14);
  assert.equal(sugerirCarga({ series: s([0, 8], [0, 12]), alvoReps: 12, tipo: "peso_corporal" }).acao, "manter");
  assert.equal(sugerirCarga({ series: s([10, 12], [10, 12]), alvoReps: 12, tipo: "peso_corporal" }).kg, 12.5);
  assert.equal(sugerirCarga({ series: [], alvoReps: 10, tipo: "barra" }), null);
  assert.equal(sugerirCarga({ series: s([0, 1]), alvoReps: 1, tipo: "cardio" }), null);
  assert.equal(incrementoDaCarga("maquina", 49), 2.5);
});

test("volume semanal por grupo", () => {
  const hoje = "2026-11-28"; // sábado; semana atual começa domingo 22/11
  const reg = [
    { data: "2026-11-23", grupo: "peito", repeticoes: 10, carga_total_kg: 60, tipo_carga: "barra" },
    { data: "2026-11-23", grupo: "peito", repeticoes: 8, carga_total_kg: 70, tipo_carga: "barra" },
    { data: "2026-11-24", grupo: "perna", repeticoes: 12, carga_total_kg: 100, tipo_carga: "maquina" },
    { data: "2026-11-17", grupo: "peito", repeticoes: 10, carga_total_kg: 50, tipo_carga: "barra" },
    { data: "2026-11-24", grupo: "cardio", repeticoes: null, carga_total_kg: null, tipo_carga: "cardio" },
    { data: "2026-09-01", grupo: "costas", repeticoes: 10, carga_total_kg: 50, tipo_carga: "barra" }, // fora da janela
  ];
  const { semanas, grupos } = volumeSemanal(reg, hoje, 8);
  assert.equal(semanas.length, 8);
  const atual = semanas[7];
  assert.equal(atual.inicio, "2026-11-22");
  assert.equal(atual.rotulo, "Esta");
  assert.deepEqual(atual.porGrupo.peito, { series: 2, volume: 1160 });
  assert.equal(atual.total.series, 3);
  assert.equal(semanas[6].porGrupo.peito.series, 1);
  assert.deepEqual(grupos, ["peito", "perna"]);
  assert.equal(faixaSeries(0).id, "zero");
  assert.equal(faixaSeries(6).id, "abaixo");
  assert.equal(faixaSeries(14).id, "faixa");
  assert.equal(faixaSeries(25).id, "acima");
  assert.equal(formatarVolume(1500), "1,5 t");
});

test("formato do cronômetro", () => {
  assert.equal(formatarTempo(90), "1:30");
  assert.equal(formatarTempo(5.2), "0:06");
  assert.equal(formatarTempo(-3), "0:00");
});