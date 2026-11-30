import { test } from "node:test";
import assert from "node:assert/strict";
import { organizarDesafios, periodosProntos, situacaoDoDesafio, validarDesafio } from "../src/lib/desafios.js";

const HOJE = "2026-11-30"; // segunda-feira

test("períodos prontos: semana de domingo a sábado, mês atual e próximo", () => {
  const [semana, mes, prox] = periodosProntos(HOJE);
  assert.deepEqual([semana.inicio, semana.fim], ["2026-11-29", "2026-12-05"]);
  assert.deepEqual([mes.inicio, mes.fim], ["2026-11-01", "2026-11-30"]);
  assert.deepEqual([prox.inicio, prox.fim], ["2026-12-01", "2026-12-31"]);
  assert.equal(prox.sugestao, "Quem treina mais em dezembro");
});

test("validação do formulário", () => {
  assert.equal(validarDesafio({ nome: "Dezembro", inicio: "2026-12-01", fim: "2026-12-31" }, HOJE), null);
  assert.match(validarDesafio({ nome: "ab", inicio: "2026-12-01", fim: "2026-12-31" }, HOJE), /nome/);
  assert.match(validarDesafio({ nome: "Teste", inicio: "2026-12-10", fim: "2026-12-01" }, HOJE), /depois/);
  assert.match(validarDesafio({ nome: "Teste", inicio: "2026-11-01", fim: "2026-11-20" }, HOJE), /terminou/);
  assert.match(validarDesafio({ nome: "Teste", inicio: "2026-12-01", fim: "2027-04-01" }, HOJE), /3 meses/);
});

test("situação: em andamento, vai começar e encerrado", () => {
  assert.equal(situacaoDoDesafio({ inicio: "2026-11-01", fim: "2026-11-30" }, HOJE).texto, "Último dia!");
  assert.equal(situacaoDoDesafio({ inicio: "2026-12-01", fim: "2026-12-31" }, HOJE).texto, "Começa amanhã");
  assert.equal(situacaoDoDesafio({ inicio: "2026-11-01", fim: "2026-11-20" }, HOJE).id, "fim");
  const lista = organizarDesafios([
    { id: "a", inicio: "2026-11-01", fim: "2026-11-20" },
    { id: "b", inicio: "2026-12-01", fim: "2026-12-31" },
    { id: "c", inicio: "2026-11-15", fim: "2026-12-15" },
  ], HOJE);
  assert.deepEqual(lista.map((d) => d.id), ["c", "b", "a"]);
});
