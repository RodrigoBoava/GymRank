import { test } from "node:test";
import assert from "node:assert/strict";
import { resumoDoTreino, resumoSemanal, textoCompartilhar, totaisDeSeries, variacao } from "../src/lib/resumos.js";
import { avaliarRenovacao, adiarRenovacao, lerAdiamento } from "../src/lib/renovacaoFicha.js";
import { gerarSugestao } from "../src/lib/sugestaoTreino.js";
import { limparDadosLocais } from "../src/lib/dadosLocais.js";

const s = (exercicio, data, reps, kg, extra = {}) => ({ exercicio, data, repeticoes: reps, carga_total_kg: kg, grupo: "peito", tipo_carga: "barra", ...extra });

test("totais: séries, volume e cardio separados", () => {
  const t = totaisDeSeries([s("Supino", "2026-11-28", 10, 50), s("Supino", "2026-11-28", 8, 55), { exercicio: "Esteira", data: "2026-11-28", duracao_min: 20, tipo_carga: "cardio", grupo: "cardio" }]);
  assert.deepEqual(t, { series: 2, repeticoes: 18, volume: 940, cardioMin: 20 });
});

test("variação percentual e sem base", () => {
  assert.equal(variacao(110, 100), 10);
  assert.equal(variacao(50, 0), null);
});

test("resumo do treino: completo, recorde e comparação só com exercícios em comum", () => {
  const itens = [{ exercicio: "Supino" }, { exercicio: "Crucifixo" }];
  const historico = [
    s("Supino", "2026-11-28", 10, 60), s("Supino", "2026-11-28", 10, 60),
    s("Crucifixo", "2026-11-28", 12, 20),
    s("Supino", "2026-11-25", 10, 50), s("Supino", "2026-11-25", 10, 50),
    s("Supino", "2026-11-20", 10, 40),
  ];
  const r = resumoDoTreino({ itens, historico, recordes: [{ exercicio: "Supino", tipo: "carga" }], data: "2026-11-28" });
  assert.equal(r.completo, true);
  assert.equal(r.series, 3);
  assert.equal(r.volume, 1440);
  assert.equal(r.recordes, 1);
  // Na última sessão (25/11) só houve Supino: compara 1200 com 1000, sem contar o Crucifixo
  assert.deepEqual(r.comparacao, { data: "2026-11-25", variacao: 20 });
  assert.equal(r.destaque.exercicio, "Supino");
});

test("resumo parcial lista o que faltou e não compara sem sessão anterior", () => {
  const r = resumoDoTreino({ itens: [{ exercicio: "Supino" }, { exercicio: "Remada" }], historico: [s("Supino", "2026-11-28", 10, 60)], data: "2026-11-28" });
  assert.equal(r.completo, false);
  assert.deepEqual(r.faltaram, ["Remada"]);
  assert.equal(r.comparacao, null);
});

test("texto para compartilhar", () => {
  const r = resumoDoTreino({ itens: [{ exercicio: "Supino" }], historico: [s("Supino", "2026-11-28", 10, 100)], recordes: [{ exercicio: "Supino" }], data: "2026-11-28" });
  const t = textoCompartilhar(r, "Treino A", 25);
  assert.match(t, /Treino A concluído/);
  assert.match(t, /1 recorde pessoal/);
  assert.match(t, /\+25 pontos/);
});

test("resumo semanal: compara com o mesmo período da semana passada", () => {
  // 2026-11-25 é quarta; semana atual começa no domingo 22
  const registros = [
    s("Supino", "2026-11-23", 10, 60), s("Supino", "2026-11-25", 10, 60), // 1200
    s("Supino", "2026-11-16", 10, 50), // semana passada, até quarta: 500
    s("Supino", "2026-11-20", 10, 100), // sexta da semana passada: fora da comparação
  ];
  const eventos = [{ data: "2026-11-23", tipo: "treino", pontos: 10 }, { data: "2026-11-24", tipo: "agua", pontos: 5 }];
  const r = resumoSemanal({ registros, eventos, hoje: "2026-11-25", metaTreinos: 3 });
  assert.equal(r.ini, "2026-11-22");
  assert.equal(r.dias, 4);
  assert.equal(r.treinos, 2);
  assert.equal(r.volume, 1200);
  assert.equal(r.variacaoVolume, 140);
  assert.equal(r.diasAgua, 1);
  assert.equal(r.pontos, 15);
  assert.ok(r.destaques.some((d) => /Faltam 1 treino/.test(d.texto)));
});

test("resumo da semana passada inteira e meta cumprida", () => {
  const registros = ["2026-11-16", "2026-11-18", "2026-11-20"].map((d) => s("Supino", d, 10, 50));
  const r = resumoSemanal({ registros, hoje: "2026-11-25", qual: "anterior", metaTreinos: 3 });
  assert.equal(r.ini, "2026-11-15");
  assert.equal(r.fim, "2026-11-21");
  assert.equal(r.dias, 7);
  assert.ok(r.destaques.some((d) => d.tipo === "ok" && /cumprida/.test(d.texto)));
});

test("renovação: só fichas sugeridas, a partir de 6 semanas com uso ou 8 semanas", () => {
  const fichas = [{ origem: "sugerida", criado_em: "2026-10-10T12:00:00Z", nivel: "iniciante" }];
  const treinos = (n) => Array.from({ length: n }, (_, i) => ({ data: `2026-11-${String(i + 1).padStart(2, "0")}`, status: "treinou" }));
  assert.equal(avaliarRenovacao({ fichas, frequencia: treinos(5), hoje: "2026-11-25" }), null); // 6 semanas, pouco uso
  const r = avaliarRenovacao({ fichas, frequencia: treinos(12), hoje: "2026-11-25" });
  assert.equal(r.semanas, 6);
  assert.equal(r.proximoNivel, "iniciante");
  assert.ok(avaliarRenovacao({ fichas, frequencia: [], hoje: "2026-12-06" })); // 8 semanas
  assert.equal(avaliarRenovacao({ fichas: [{ origem: "manual", criado_em: "2026-01-01T12:00:00Z" }], hoje: "2026-11-25" }), null);
  assert.equal(avaliarRenovacao({ fichas, frequencia: treinos(12), hoje: "2026-11-25", adiadoAte: "2026-12-01" }), null);
});

test("renovação sugere subir de nível com bastante treino", () => {
  const fichas = [{ origem: "sugerida", criado_em: "2026-09-01T12:00:00Z", nivel: "iniciante" }];
  const frequencia = Array.from({ length: 30 }, (_, i) => ({ data: `2026-10-${String(i + 1).padStart(2, "0")}`, status: "treinou" }));
  assert.equal(avaliarRenovacao({ fichas, frequencia, hoje: "2026-11-25" }).proximoNivel, "intermediario");
});

test("adiar renovação guarda a data e é limpo ao sair", () => {
  const mapa = new Map();
  const arm = {
    getItem: (k) => mapa.get(k) ?? null, setItem: (k, v) => mapa.set(k, v), removeItem: (k) => mapa.delete(k),
    key: (i) => [...mapa.keys()][i], get length() { return mapa.size; },
  };
  assert.equal(adiarRenovacao("u1", "2026-11-25", arm), "2026-12-09");
  assert.equal(lerAdiamento("u1", arm), "2026-12-09");
  limparDadosLocais(arm);
  assert.equal(lerAdiamento("u1", arm), null);
});

test("ficha renovada mantém os principais e troca complementares", () => {
  const entrada = { nivel: "intermediario", estilo: "hipertrofia", dias: 3, academia: "equipada", restricoes: [] };
  const atual = gerarSugestao(entrada);
  const nomes = atual.fichas.flatMap((f) => f.exercicios.map((e) => e.exercicio));
  const nova = gerarSugestao({ ...entrada, evitar: nomes });
  const todos = (sug) => sug.fichas.flatMap((f) => f.exercicios);
  for (const [i, e] of todos(nova).entries()) {
    if (e.papel === "principal") assert.equal(e.exercicio, todos(atual)[i].exercicio);
  }
  const trocados = todos(nova).filter((e) => e.papel !== "principal" && !nomes.includes(e.exercicio));
  assert.ok(trocados.length >= 3, `trocou ${trocados.length}`);
});

// ===== Corpo e LGPD =====
import { MEDIDAS, caminhoFoto, evolucaoMedidas, fotosPorData, validarMedidas } from "../src/lib/corpo.js";
import { TABELAS_EXPORTACAO, buscarTudo } from "../src/lib/lgpd.js";

test("medidas: valida faixa, aceita vírgula e exige ao menos uma", () => {
  assert.deepEqual(validarMedidas({ cintura_cm: "82,55", braco_cm: "" }).linha, { cintura_cm: 82.6 });
  assert.match(validarMedidas({ braco_cm: "300" }).erro, /Braço/);
  assert.match(validarMedidas({}).erro, /pelo menos uma/);
  assert.match(validarMedidas({ cintura_cm: "abc" }).erro, /Cintura/);
});

test("medidas: evolução desde o primeiro registro de cada medida", () => {
  const ev = evolucaoMedidas([
    { data: "2026-11-01", cintura_cm: 85 },
    { data: "2026-11-29", cintura_cm: 82.5, braco_cm: 36 },
  ]);
  const cintura = ev.find((m) => m.id === "cintura_cm");
  assert.equal(cintura.atual, 82.5);
  assert.equal(cintura.diferenca, -2.5);
  assert.equal(ev.find((m) => m.id === "braco_cm").diferenca, null);
  assert.equal(ev.find((m) => m.id === "coxa_cm").atual, null);
});

test("medidas do app batem com as colunas do banco", async () => {
  const { readFileSync } = await import("node:fs");
  const sql = ["008_corpo_e_lgpd.sql", "011_avaliacao_corporal.sql"].map((f) => readFileSync(new URL(`../supabase/migracoes/${f}`, import.meta.url), "utf8")).join("\n");
  for (const m of MEDIDAS) assert.match(sql, new RegExp(`${m.id} numeric`), m.id);
});

test("fotos: caminho na pasta do usuário e agrupamento por data", () => {
  assert.equal(caminhoFoto("u1", "2026-11-29", "frente", "abc"), "u1/2026-11-29-frente-abc.jpg");
  const g = fotosPorData([
    { data: "2026-11-01", angulo: "frente" }, { data: "2026-11-29", angulo: "lado" }, { data: "2026-11-29", angulo: "frente" },
  ]);
  assert.deepEqual(g.map((x) => x.data), ["2026-11-29", "2026-11-01"]);
  assert.deepEqual(Object.keys(g[0].angulos).sort(), ["frente", "lado"]);
});

test("exportação pagina além de 1000 linhas", async () => {
  const total = 2345;
  const falso = { from: () => ({ select: () => ({ range: async (de, ate) => ({ data: Array.from({ length: Math.max(0, Math.min(ate, total - 1) - de + 1) }, (_, i) => ({ i: de + i })), error: null }) }) }) };
  const linhas = await buscarTudo(falso, "registros_carga");
  assert.equal(linhas.length, total);
  assert.equal(linhas.at(-1).i, total - 1);
});

test("exportação cobre todas as tabelas com dados pessoais", () => {
  const tabelas = TABELAS_EXPORTACAO.map(([, t]) => t);
  for (const t of ["perfis", "registros_carga", "recordes", "frequencia", "peso_corporal", "medidas_corporais", "fotos_progresso", "hidratacao_registros", "grupo_membros"]) {
    assert.ok(tabelas.includes(t), t);
  }
});
// ===== Refeições e IA =====
import { ajustarGramas, linhaDaRefeicao, metaMacros, momentoPelaHora, resumoDoDia, somarItens } from "../src/lib/refeicoes.js";

test("refeições: soma, ajuste proporcional de gramas e momento pela hora", () => {
  const arroz = { nome: "Arroz", porcao: "4 colheres", gramas: 100, kcal: 128, proteina_g: 2.5, carbo_g: 28, gordura_g: 0.2 };
  const dobro = ajustarGramas(arroz, 200);
  assert.equal(dobro.kcal, 256);
  assert.equal(dobro.carbo_g, 56);
  assert.equal(dobro.porcao, "200 g");
  assert.deepEqual(somarItens([arroz, dobro]), { kcal: 384, proteina_g: 7.5, carbo_g: 84, gordura_g: 0.6 });
  assert.equal(momentoPelaHora(7), "cafe");
  assert.equal(momentoPelaHora(12), "almoco");
  assert.equal(momentoPelaHora(16), "lanche");
  assert.equal(momentoPelaHora(20), "jantar");
});

test("refeições: macros da meta e resumo do dia", () => {
  const m = metaMacros(2400, 80);
  assert.deepEqual(m, { proteina_g: 144, carbo_g: 305, gordura_g: 67 });
  const r = resumoDoDia([{ momento: "almoco", kcal: 700, proteina_g: 40, carbo_g: 80, gordura_g: 20 }, { momento: "cafe", kcal: 300 }], 2400, 80);
  assert.equal(r.kcal, 1000);
  assert.equal(r.restante, 1400);
  assert.deepEqual(r.porMomento.map((x) => x.id), ["cafe", "almoco"]);
  assert.equal(resumoDoDia([], null, null).restante, null);
});

test("refeições: linha para salvar ignora itens vazios e valida total", () => {
  const ok = linhaDaRefeicao({ userId: "u", data: "2026-11-29", momento: "almoco", descricao: "", origem: "ia",
    itens: [{ nome: "Frango", gramas: 120, kcal: 198, proteina_g: 37, carbo_g: 0, gordura_g: 4.3 }, { nome: "  ", kcal: 50 }] });
  assert.equal(ok.linha.itens.length, 1);
  assert.equal(ok.linha.descricao, "Frango");
  assert.equal(ok.linha.kcal, 198);
  assert.match(linhaDaRefeicao({ itens: [] }).erro, /pelo menos um/);
  assert.match(linhaDaRefeicao({ itens: [{ nome: "x", kcal: 20000 }] }).erro, /10.000/);
});