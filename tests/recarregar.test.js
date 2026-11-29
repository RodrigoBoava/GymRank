import { test } from "node:test";
import assert from "node:assert/strict";
import { ehErroDeCarregamento, recarregarUmaVez } from "../src/lib/recarregar.js";

test("reconhece erros de arquivo que não carregou (Chrome, Firefox e Safari)", () => {
  assert.ok(ehErroDeCarregamento(new TypeError("Failed to fetch dynamically imported module: https://x/assets/Ficha-abc.js")));
  assert.ok(ehErroDeCarregamento(new TypeError("error loading dynamically imported module")));
  assert.ok(ehErroDeCarregamento(new TypeError("Importing a module script failed.")));
  assert.equal(ehErroDeCarregamento(new Error("Cannot read properties of undefined")), false);
});

test("recarrega no máximo uma vez a cada 30 segundos (sem loop)", () => {
  const mapa = new Map();
  const arm = { getItem: (k) => mapa.get(k) ?? null, setItem: (k, v) => mapa.set(k, v) };
  let recargas = 0;
  const r = () => recargas++;
  assert.equal(recarregarUmaVez(arm, 1_000_000, r), true);
  assert.equal(recarregarUmaVez(arm, 1_010_000, r), false); // 10 s depois: não recarrega de novo
  assert.equal(recarregarUmaVez(arm, 1_031_000, r), true); // 31 s depois: pode
  assert.equal(recargas, 2);
});