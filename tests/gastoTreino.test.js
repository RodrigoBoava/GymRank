import { test } from "node:test";
import assert from "node:assert/strict";
import { categoriaDoExercicio, gastoDoTreino, kcalDoExercicio, minutosPorExercicio, preverGastoDaFicha } from "../src/lib/gastoTreino.js";

const DIA = "2026-11-30";
const hora = (h, m) => `${DIA}T${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:00Z`;
const series = (exercicio, grupo, lista, criado_em, tipo_carga = "maquina") =>
  lista.map(([reps, kg], i) => ({ exercicio, grupo, tipo_carga, data: DIA, serie_num: i + 1, repeticoes: reps, carga_total_kg: kg, criado_em }));

test("categorias: perna composta, composto, isolado e core", () => {
  assert.equal(categoriaDoExercicio("Leg press 45°", "perna"), "perna_composto");
  assert.equal(categoriaDoExercicio("Cadeira extensora", "perna"), "isolado");
  assert.equal(categoriaDoExercicio("Supino reto com barra", "peito"), "composto");
  assert.equal(categoriaDoExercicio("Rosca direta com barra", "biceps"), "isolado");
  assert.equal(categoriaDoExercicio("Abdominal na máquina", "abdomen"), "core");
});

test("mais carga gasta mais, e perna gasta mais que braço no mesmo tempo", () => {
  const base = { peso: 80, minutos: 9 };
  const leve = kcalDoExercicio({ ...base, nome: "Leg press 45°", grupo: "perna", linhas: series("Leg press 45°", "perna", [[12, 100], [12, 100], [12, 100]]), historico: series("x", "perna", [[10, 250]]).map((r) => ({ ...r, exercicio: "Leg press 45°" })) });
  const pesado = kcalDoExercicio({ ...base, nome: "Leg press 45°", grupo: "perna", linhas: series("Leg press 45°", "perna", [[12, 200], [12, 200], [12, 200]]), historico: series("x", "perna", [[10, 250]]).map((r) => ({ ...r, exercicio: "Leg press 45°" })) });
  const rosca = kcalDoExercicio({ ...base, nome: "Rosca direta com barra", grupo: "biceps", linhas: series("Rosca", "biceps", [[12, 30], [12, 30], [12, 30]]) });
  assert.ok(pesado > leve, `${pesado} > ${leve}`);
  assert.ok(pesado > rosca * 1.4, `${pesado} vs ${rosca}`);
  assert.ok(pesado > 40 && pesado < 120, `leg press pesado: ${pesado}`);
});

test("sem carga ou sem peso corporal não quebra", () => {
  assert.ok(kcalDoExercicio({ nome: "Leg press 45°", grupo: "perna", linhas: series("Leg press 45°", "perna", [[12, 0]]), peso: 70 }) > 0);
  assert.equal(kcalDoExercicio({ nome: "Leg press 45°", grupo: "perna", linhas: series("Leg press 45°", "perna", [[12, 100]]), peso: null }), 0);
  assert.deepEqual(gastoDoTreino([], { peso: 70 }), { total: 0, minutos: 0, porExercicio: {} });
});

test("tempo pelo relógio: usa o intervalo entre registros quando é plausível", () => {
  const linhas = [
    ...series("Supino reto com barra", "peito", [[10, 60], [10, 60], [8, 60]], hora(18, 0), "barra"),
    ...series("Leg press 45°", "perna", [[12, 200], [12, 200], [12, 200], [12, 200]], hora(18, 12)),
    ...series("Rosca direta com barra", "biceps", [[12, 30], [12, 30], [12, 30]], hora(18, 13)), // registrado de uma vez: usa padrão
  ];
  const t = minutosPorExercicio(linhas);
  assert.equal(t["Leg press 45°"].minutos, 12);
  assert.equal(t["Leg press 45°"].medido, true);
  assert.equal(t["Rosca direta com barra"].medido, false);
  assert.equal(t["Supino reto com barra"].medido, false); // primeiro do dia
});

test("gasto do dia soma força e cardio", () => {
  const linhas = [
    ...series("Leg press 45°", "perna", [[12, 200], [12, 200], [12, 200]], hora(18, 0)),
    { exercicio: "Esteira (corrida)", grupo: "cardio", tipo_carga: "cardio", data: DIA, serie_num: 1, duracao_min: 20, criado_em: hora(18, 30) },
  ];
  const g = gastoDoTreino(linhas, { peso: 80 });
  assert.equal(g.porExercicio["Esteira (corrida)"].kcal, 213); // (9 - 1) MET x 80 kg x 1/3 h (calorias ativas)
  assert.equal(g.total, g.porExercicio["Leg press 45°"].kcal + 213);
  assert.equal(g.minutos, 20 + g.porExercicio["Leg press 45°"].minutos);
});

test("previsão da ficha usa a última sessão e, sem histórico, a própria ficha", () => {
  const itens = [{ exercicio: "Leg press 45°", grupo: "perna", series: 4, repeticoes: 12, descanso_seg: 90, tipo_carga: "maquina" }];
  const sem = preverGastoDaFicha(itens, { peso: 80 });
  const historico = [
    ...series("Leg press 45°", "perna", [[12, 220], [12, 220], [12, 220], [10, 240]]).map((r) => ({ ...r, data: "2026-11-27" })),
    ...series("Leg press 45°", "perna", [[12, 100]]).map((r) => ({ ...r, data: "2026-11-20" })),
  ];
  const com = preverGastoDaFicha(itens, { peso: 80, historico });
  assert.equal(com.comHistorico, true);
  assert.ok(com.total > sem.total, `${com.total} > ${sem.total}`);
  assert.equal(preverGastoDaFicha(itens, { peso: 0 }), null);
});

test("calorias por semana: soma os treinos de cada semana", async () => {
  const { gastoPorSemana } = await import("../src/lib/gastoTreino.js");
  const reg = (data, kg) => [12, 12, 12].map((reps, i) => ({ exercicio: "Leg press 45°", grupo: "perna", tipo_carga: "maquina", data, serie_num: i + 1, repeticoes: reps, carga_total_kg: kg }));
  const linhas = [...reg("2026-11-17", 180), ...reg("2026-11-19", 190), ...reg("2026-11-30", 200)];
  const s = gastoPorSemana(linhas, { peso: 80, hoje: "2026-11-30", semanas: 3 });
  assert.deepEqual(s.map((x) => x.inicio), ["2026-11-15", "2026-11-22", "2026-11-29"]);
  assert.deepEqual(s.map((x) => x.treinos), [2, 0, 1]);
  assert.ok(s[0].kcal > s[2].kcal && s[2].kcal > 0);
  assert.equal(s[2].rotulo, "Esta");
  assert.equal(gastoPorSemana(linhas, { peso: 0, hoje: "2026-11-30", semanas: 3 })[0].kcal, 0);
});
