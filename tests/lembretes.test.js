import { test } from "node:test";
import assert from "node:assert/strict";
import {
  momentoLocal, inicioDaSemana, alvoSemanal, semanasSeguidas, lembreteAgua, lembreteTreino, lembreteSequencia, fraseDoTreino, podeTerLembrete,
} from "../supabase/functions/enviar-lembretes/regras.js";

const CFG = { agua: true, agua_inicio: 9, agua_fim: 21, agua_intervalo: 2, treino: true, treino_hora: 7, sequencia: true, sequencia_hora: 18 };

test("momento local respeita o fuso", () => {
  const m = momentoLocal(new Date("2026-11-29T10:00:00Z"), "America/Sao_Paulo");
  assert.deepEqual(m, { data: "2026-11-29", hora: 7, dow: 0 });
  const m2 = momentoLocal(new Date("2026-11-30T02:30:00Z"), "America/Sao_Paulo");
  assert.deepEqual(m2, { data: "2026-11-29", hora: 23, dow: 0 });
  assert.equal(momentoLocal(new Date("2026-11-29T10:00:00Z"), "Fuso/Invalido").hora, 7);
});

test("semana começa no domingo e meta fica entre 2 e 6", () => {
  assert.equal(inicioDaSemana("2026-12-05", 6), "2026-11-29");
  assert.equal(alvoSemanal(null), 3); assert.equal(alvoSemanal(1), 2); assert.equal(alvoSemanal(7), 6);
});

test("semanas seguidas contam a partir da semana passada", () => {
  const datas = ["2026-12-06", "2026-12-08", "2026-12-10", "2026-12-13", "2026-12-14", "2026-12-15", "2026-12-21"];
  // semanas: 06/12 (3 treinos), 13/12 (3 treinos), 20/12 (atual, 1 treino)
  assert.equal(semanasSeguidas(datas, "2026-12-20", 3, "2026-11-29"), 2);
  assert.equal(semanasSeguidas(datas, "2026-12-20", 4, "2026-11-29"), 0);
  assert.equal(semanasSeguidas(["2026-11-20", "2026-11-21"], "2026-11-29", 2, "2026-11-29"), 0, "antes do início do ranking não conta");
});

test("água: só abaixo do ritmo, nos horários da janela", () => {
  assert.ok(lembreteAgua({ hora: 9, cfg: CFG, totalMl: 0, metaMl: 3000 }));
  assert.equal(lembreteAgua({ hora: 10, cfg: CFG, totalMl: 0, metaMl: 3000 }), null, "fora do intervalo de 2 h");
  assert.equal(lembreteAgua({ hora: 23, cfg: CFG, totalMl: 0, metaMl: 3000 }), null, "fora da janela");
  assert.equal(lembreteAgua({ hora: 13, cfg: CFG, totalMl: 2000, metaMl: 3000 }), null, "adiantado no ritmo");
  const a = lembreteAgua({ hora: 15, cfg: CFG, totalMl: 1200, metaMl: 3250 });
  assert.match(a.corpo, /1,2 L de 3,3 L/); assert.equal(a.titulo, "Hora de beber água 💧");
  assert.equal(lembreteAgua({ hora: 21, cfg: CFG, totalMl: 3250, metaMl: 3250 }), null, "meta batida");
  assert.equal(lembreteAgua({ hora: 9, cfg: { ...CFG, agua: false }, totalMl: 0, metaMl: 3000 }), null);
});

test("treino do dia: nome da ficha certa e só se não treinou", () => {
  const fichas = [{ nome: "Treino A", dias_semana: ["seg", "qui"] }, { nome: "Treino B", descricao: "Costas e bíceps", dias_semana: ["ter", "sex"] }];
  const t = lembreteTreino({ hora: 7, dow: 2, cfg: CFG, fichas, treinouHoje: false });
  assert.equal(t.titulo, "Seu treino de hoje é o B 💪"); assert.match(t.corpo, /Costas e bíceps/);
  assert.equal(lembreteTreino({ hora: 7, dow: 0, cfg: CFG, fichas, treinouHoje: false }), null, "domingo sem ficha");
  assert.equal(lembreteTreino({ hora: 7, dow: 2, cfg: CFG, fichas, treinouHoje: true }), null);
  assert.equal(lembreteTreino({ hora: 8, dow: 2, cfg: CFG, fichas, treinouHoje: false }), null);
  assert.equal(fraseDoTreino("Pernas pesado"), "Seu treino de hoje: Pernas pesado");
});

test("sequência: avisa só quando precisa treinar hoje", () => {
  const base = { hora: 18, cfg: CFG, alvo: 4, sequencia: 3, treinouHoje: false };
  const s = lembreteSequencia({ ...base, dow: 6, treinosSemana: 3 });
  assert.equal(s.titulo, "Sua sequência termina hoje! 🔥"); assert.match(s.corpo, /3 semanas seguidas/);
  const s2 = lembreteSequencia({ ...base, dow: 5, treinosSemana: 2 });
  assert.match(s2.corpo, /Faltam 2 treinos e 2 dias/);
  assert.equal(lembreteSequencia({ ...base, dow: 3, treinosSemana: 2 }), null, "ainda há folga");
  assert.equal(lembreteSequencia({ ...base, dow: 6, treinosSemana: 4 }), null, "meta já batida");
  assert.equal(lembreteSequencia({ ...base, dow: 6, treinosSemana: 1 }), null, "já não dá mais");
  assert.equal(lembreteSequencia({ ...base, dow: 6, treinosSemana: 3, sequencia: 0 }), null, "sem sequência ativa");
  assert.match(lembreteSequencia({ ...base, dow: 6, treinosSemana: 3, sequencia: 1 }).corpo, /1 semana seguida/);
});

test("filtro rápido por hora", () => {
  assert.equal(podeTerLembrete(7, CFG), true); assert.equal(podeTerLembrete(4, CFG), false); assert.equal(podeTerLembrete(11, CFG), true);
});
