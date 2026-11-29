import test from "node:test";
import assert from "node:assert/strict";
import { GRUPOS } from "../src/data/exercicios.js";
import {
  gerarSugestao, distribuirSemana, nivelDaExperiencia, estiloDoObjetivo, prescricao,
  trocarExercicio, removerExercicioSugerido, seriesPorSemana, nivelAtividadeDosDias,
} from "../src/lib/sugestaoTreino.js";

const catalogo = new Set(GRUPOS.flatMap((g) => g.subgrupos.flatMap((s) => s.exercicios.map((n) => `${g.id}|${n}`))));
const todas = [];
for (const nivel of ["iniciante", "intermediario", "avancado"])
  for (const academia of ["basica", "equipada"])
    for (const restricoes of [[], ["joelho"], ["lombar"], ["ombro"], ["joelho", "lombar", "ombro"]])
      for (const prioridade of ["equilibrado", "gluteos", "abdomen", "peito"])
        todas.push(gerarSugestao({ nivel, estilo: "hipertrofia", dias: 3, academia, restricoes, prioridade, cardio: true }));

test("todo exercício sugerido existe no catálogo (com o grupo certo)", () => {
  for (const s of todas)
    for (const f of s.fichas)
      for (const e of f.exercicios) {
        assert.ok(catalogo.has(`${e.grupo}|${e.exercicio}`), `${e.grupo}|${e.exercicio}`);
        for (const a of e.alternativas) assert.ok(catalogo.has(`${a.grupo}|${a.exercicio}`), `alt ${a.exercicio}`);
      }
});

test("sempre gera A (peito e tríceps), B (pernas) e C (costas e bíceps), sem exercício repetido na ficha", () => {
  for (const s of todas) {
    assert.deepEqual(s.fichas.map((f) => f.descricao), ["Peito e Tríceps", "Pernas", "Costas e Bíceps"]);
    for (const f of s.fichas) {
      const nomes = f.exercicios.map((e) => e.exercicio);
      assert.equal(new Set(nomes).size, nomes.length, f.nome);
      assert.ok(f.exercicios.length >= 5);
    }
    const [a, b, c] = s.fichas;
    assert.ok(a.exercicios.some((e) => e.grupo === "peito") && a.exercicios.some((e) => e.grupo === "triceps"));
    for (const sub of ["Quadríceps", "Posterior de coxa", "Glúteos", "Panturrilhas"]) assert.ok(b.exercicios.some((e) => e.rotulo === sub), sub);
    assert.ok(c.exercicios.some((e) => e.grupo === "costas") && c.exercicios.some((e) => e.grupo === "biceps"));
  }
});

test("o nível muda exercícios, séries, repetições e técnicas, não só a quantidade", () => {
  const ini = gerarSugestao({ nivel: "iniciante", dias: 3 });
  const ava = gerarSugestao({ nivel: "avancado", dias: 3 });
  const nomesIni = ini.fichas[0].exercicios.map((e) => e.exercicio);
  assert.equal(nomesIni[0], "Supino reto na máquina (chest press)"); // guiado para iniciante
  assert.equal(ava.fichas[0].exercicios[0].exercicio, "Supino reto com barra");
  assert.ok(ini.fichas.every((f) => f.exercicios.every((e) => e.series === 3)));
  assert.ok(ini.fichas.every((f) => f.exercicios.every((e) => !/drop-set|bi-set|rest-pause/i.test(e.observacao ?? ""))));
  assert.ok(ava.fichas.some((f) => f.exercicios.some((e) => /drop-set/i.test(e.observacao ?? ""))));
  assert.ok(ini.fichas[1].exercicios.length < ava.fichas[1].exercicios.length);
  assert.equal(ini.fichas[0].exercicios[0].repeticoes, 12);
  assert.equal(ava.fichas[0].exercicios[0].repeticoes, 8);
});

test("objetivo e idade ajustam a prescrição", () => {
  assert.deepEqual(prescricao({ papel: "principal", nivel: "avancado", estilo: "forca" }), { series: 4, repeticoes: 5, descanso_seg: 180 });
  assert.equal(prescricao({ papel: "isolador", nivel: "intermediario", estilo: "condicionamento" }).descanso_seg, 45);
  // menor de 18 ou 60+: sem séries de força pesada nem técnicas avançadas
  assert.equal(prescricao({ papel: "principal", nivel: "avancado", estilo: "forca", idade: 16 }).repeticoes, 8);
  const idoso = gerarSugestao({ nivel: "avancado", dias: 3, idade: 65 });
  assert.ok(idoso.fichas.every((f) => f.exercicios.every((e) => !/drop-set|bi-set/i.test(e.observacao ?? ""))));
  assert.equal(idoso.fichas[0].exercicios[0].exercicio, "Supino articulado (convergente)"); // máquina primeiro
  assert.equal(estiloDoObjetivo("ganhar_forca"), "forca");
  assert.equal(estiloDoObjetivo("perder_gordura"), "condicionamento");
  assert.equal(estiloDoObjetivo(null), "hipertrofia");
  assert.equal(nivelDaExperiencia("zero"), "iniciante");
  assert.equal(nivelDaExperiencia("avancado"), "avancado");
});

test("academia básica não recebe máquinas; restrições trocam exercícios e geram observação", () => {
  const basica = gerarSugestao({ nivel: "intermediario", dias: 3, academia: "basica" });
  const maquinas = /máquina|polia|cabo|Leg press|Puxada|Cadeira|Mesa flexora|Crossover|pulley|Face pull|peck deck|chest press|Smith|hack|cavalinho/i;
  for (const f of basica.fichas) for (const e of f.exercicios) assert.ok(!maquinas.test(e.exercicio), e.exercicio);

  const joelho = gerarSugestao({ nivel: "avancado", dias: 3, restricoes: ["joelho"] });
  const pernas = joelho.fichas[1].exercicios.map((e) => e.exercicio);
  assert.ok(!pernas.some((n) => /Agachamento livre|búlgaro|Afundo|sissy|hack/i.test(n)), pernas.join(", "));
  assert.ok(joelho.fichas[1].exercicios.some((e) => /Joelho/.test(e.observacao ?? "")));
  const lombar = gerarSugestao({ nivel: "avancado", dias: 3, restricoes: ["lombar"] });
  assert.ok(!lombar.fichas.flatMap((f) => f.exercicios).some((e) => /terra|Stiff|Remada curvada/i.test(e.exercicio)));
});

test("distribuição semanal respeita a frequência e o descanso", () => {
  const d3 = distribuirSemana(3);
  assert.deepEqual(d3.porFicha, { A: ["seg"], B: ["qua"], C: ["sex"] });
  const d4 = distribuirSemana(4, "costas");
  assert.deepEqual(d4.porFicha.C, ["seg", "sab"]); // prioridade repete
  const d5 = distribuirSemana(5, "pernas");
  assert.deepEqual(d5.porFicha.B, ["seg", "sex"]);
  assert.equal(Object.values(d5.porFicha).flat().length, 5);
  const d6 = distribuirSemana(6);
  assert.deepEqual(d6.porFicha, { A: ["seg", "qui"], B: ["ter", "sex"], C: ["qua", "sab"] });
  assert.equal(d6.semana.find((x) => x.dia === "dom").ficha, null); // domingo de descanso
  // mesma ficha nunca em dias seguidos
  for (const n of [3, 4, 5, 6]) for (const p of ["peito", "costas", "pernas", "equilibrado"]) {
    const { semana } = distribuirSemana(n, p);
    for (let i = 1; i < semana.length; i++) if (semana[i].ficha) assert.notEqual(semana[i].ficha, semana[i - 1].ficha);
  }
  assert.equal(nivelAtividadeDosDias(4), "moderado");
});

test("6 dias reduz séries dos acessórios; prioridade soma séries; edição na prévia", () => {
  const s3 = gerarSugestao({ nivel: "intermediario", dias: 3 });
  const s6 = gerarSugestao({ nivel: "intermediario", dias: 6 });
  assert.ok(s6.fichas[0].exercicios[2].series < s3.fichas[0].exercicios[2].series);
  const vol = seriesPorSemana(s6);
  assert.ok(vol.Peito > seriesPorSemana(s3).Peito); // treina 2x, mais volume semanal total
  // nenhum músculo passa de ~20 séries na semana
  for (const n of [3, 4, 5, 6]) for (const nivel of ["iniciante", "intermediario", "avancado"]) for (const prioridade of ["pernas", "peito", "costas", "bracos", "gluteos"]) {
    const v = seriesPorSemana(gerarSugestao({ nivel, dias: n, prioridade }));
    for (const [m, total] of Object.entries(v)) assert.ok(total <= 22, `${nivel} ${n}d ${prioridade}: ${m}=${total}`);
  }
  const pri = gerarSugestao({ nivel: "intermediario", dias: 3, prioridade: "peito" });
  assert.equal(pri.fichas[0].exercicios[0].series, s3.fichas[0].exercicios[0].series + 1);

  const trocado = trocarExercicio(s3, "A", 0);
  assert.notEqual(trocado.fichas[0].exercicios[0].exercicio, s3.fichas[0].exercicios[0].exercicio);
  assert.ok(trocado.fichas[0].exercicios[0].alternativas.some((a) => a.exercicio === s3.fichas[0].exercicios[0].exercicio));
  const menos = removerExercicioSugerido(s3, "B", 0);
  assert.equal(menos.fichas[1].exercicios.length, s3.fichas[1].exercicios.length - 1);
});

test("cardio opcional no fim de cada treino", () => {
  const s = gerarSugestao({ nivel: "iniciante", dias: 3, cardio: true, objetivo: "perder_gordura" });
  for (const f of s.fichas) {
    const ult = f.exercicios.at(-1);
    assert.equal(ult.grupo, "cardio");
    assert.equal(ult.duracao_min, 20);
  }
  assert.ok(gerarSugestao({ nivel: "iniciante", dias: 3 }).fichas.every((f) => f.exercicios.every((e) => e.grupo !== "cardio")));
});