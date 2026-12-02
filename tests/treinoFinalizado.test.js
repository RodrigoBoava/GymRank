import { test } from "node:test";
import assert from "node:assert/strict";

// localStorage simples para os testes (no navegador é o real)
const mem = new Map();
globalThis.localStorage = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => mem.set(k, String(v)),
  removeItem: (k) => mem.delete(k),
  key: (i) => [...mem.keys()][i] ?? null,
  get length() { return mem.size; },
};
const { desmarcarFinalizado, lerFinalizado, marcarFinalizado } = await import("../src/lib/treinoFinalizado.js");

test("finalizar, ler e reabrir o treino do dia", () => {
  assert.equal(lerFinalizado("u1", "2026-12-01", "f1"), null);
  const em = marcarFinalizado("u1", "2026-12-01", "f1", new Date("2026-12-01T23:10:00-03:00"));
  assert.equal(lerFinalizado("u1", "2026-12-01", "f1"), em);
  assert.equal(lerFinalizado("u1", "2026-12-01", "f2"), null, "outra ficha não fica finalizada");
  assert.equal(lerFinalizado("u2", "2026-12-01", "f1"), null, "outra pessoa não fica finalizada");
  desmarcarFinalizado("u1", "2026-12-01", "f1");
  assert.equal(lerFinalizado("u1", "2026-12-01", "f1"), null);
});

test("marcas antigas (mais de 2 semanas) são apagadas", () => {
  marcarFinalizado("u1", "2026-11-01", "f1", new Date("2026-11-01T20:00:00Z"));
  marcarFinalizado("u1", "2026-12-01", "f1", new Date("2026-12-01T20:00:00Z"));
  assert.equal(lerFinalizado("u1", "2026-11-01", "f1"), null);
  assert.ok(lerFinalizado("u1", "2026-12-01", "f1"));
  assert.equal(lerFinalizado(null, "2026-12-01", "f1"), null);
});
