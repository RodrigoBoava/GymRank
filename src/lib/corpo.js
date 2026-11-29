// Medidas corporais e fotos de progresso

export const MEDIDAS = [
  { id: "cintura_cm", nome: "Cintura", unidade: "cm", min: 30, max: 250, dica: "Na altura do umbigo, sem apertar" },
  { id: "quadril_cm", nome: "Quadril", unidade: "cm", min: 30, max: 250, dica: "Na parte mais larga do glúteo" },
  { id: "peito_cm", nome: "Peito", unidade: "cm", min: 30, max: 250, dica: "Na linha dos mamilos, braços relaxados" },
  { id: "braco_cm", nome: "Braço", unidade: "cm", min: 10, max: 90, dica: "Bíceps contraído, no ponto mais alto" },
  { id: "coxa_cm", nome: "Coxa", unidade: "cm", min: 20, max: 130, dica: "Logo abaixo do glúteo" },
  { id: "panturrilha_cm", nome: "Panturrilha", unidade: "cm", min: 15, max: 80, dica: "Na parte mais grossa" },
  { id: "gordura_pct", nome: "Gordura corporal", unidade: "%", min: 2, max: 70, dica: "Se tiver de bioimpedância ou avaliação física" },
];

export const ANGULOS = [
  { id: "frente", nome: "Frente" },
  { id: "lado", nome: "Lado" },
  { id: "costas", nome: "Costas" },
];

const numero = (v) => {
  if (v == null || String(v).trim() === "") return null;
  const n = Number(String(v).replace(",", "."));
  return Number.isFinite(n) ? n : NaN;
};

// valores: { cintura_cm: "82,5", ... } -> { linha, erro }
export function validarMedidas(valores) {
  const linha = {};
  for (const m of MEDIDAS) {
    const n = numero(valores[m.id]);
    if (n == null) continue;
    if (Number.isNaN(n) || n < m.min || n > m.max) {
      return { erro: `${m.nome}: informe um valor entre ${m.min} e ${m.max} ${m.unidade}.` };
    }
    linha[m.id] = Math.round(n * 10) / 10;
  }
  if (!Object.keys(linha).length) return { erro: "Preencha pelo menos uma medida." };
  return { linha };
}

// Diferença entre a primeira e a última vez que cada medida foi registrada
// registros: [{ data, cintura_cm, ... }] (qualquer ordem)
export function evolucaoMedidas(registros) {
  const ordenados = [...(registros ?? [])].sort((a, b) => a.data.localeCompare(b.data));
  return MEDIDAS.map((m) => {
    const com = ordenados.filter((r) => r[m.id] != null);
    if (!com.length) return { ...m, atual: null };
    const primeiro = com[0];
    const ultimo = com[com.length - 1];
    const atual = Number(ultimo[m.id]);
    const diferenca = com.length > 1 ? Math.round((atual - Number(primeiro[m.id])) * 10) / 10 : null;
    return { ...m, atual, data: ultimo.data, desde: primeiro.data, diferenca, pontos: com.map((r) => ({ data: r.data, valor: Number(r[m.id]) })) };
  });
}

export const formatarMedida = (v, unidade) => `${String(v).replace(".", ",")} ${unidade}`;

// Caminho no bucket: <user_id>/<data>-<angulo>-<aleatório>.jpg (a pasta do usuário garante o isolamento)
export function caminhoFoto(uid, data, angulo, aleatorio = Math.random().toString(36).slice(2, 10)) {
  return `${uid}/${data}-${angulo}-${aleatorio}.jpg`;
}

// Agrupa as fotos por data (mais recente primeiro)
export function fotosPorData(fotos) {
  const mapa = new Map();
  for (const f of fotos ?? []) {
    if (!mapa.has(f.data)) mapa.set(f.data, {});
    mapa.get(f.data)[f.angulo] = f;
  }
  return [...mapa.entries()].sort((a, b) => b[0].localeCompare(a[0])).map(([data, angulos]) => ({ data, angulos }));
}

/**
 * Reduz a foto antes de enviar (até 1440 px, JPEG). Redesenhar no canvas também remove os
 * metadados da câmera (EXIF), incluindo a localização do GPS.
 */
export async function comprimirImagem(arquivo, ladoMax = 1440, limiteBytes = 2.8 * 1024 * 1024) {
  let imagem;
  try {
    imagem = await createImageBitmap(arquivo, { imageOrientation: "from-image" });
  } catch {
    imagem = await new Promise((ok, falha) => {
      const img = new Image();
      img.onload = () => ok(img);
      img.onerror = () => falha(new Error("formato"));
      img.src = URL.createObjectURL(arquivo);
    });
  }
  const escala = Math.min(1, ladoMax / Math.max(imagem.width, imagem.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(imagem.width * escala);
  canvas.height = Math.round(imagem.height * escala);
  canvas.getContext("2d").drawImage(imagem, 0, 0, canvas.width, canvas.height);
  for (const qualidade of [0.82, 0.7, 0.55]) {
    const blob = await new Promise((ok) => canvas.toBlob(ok, "image/jpeg", qualidade));
    if (blob && blob.size <= limiteBytes) return blob;
  }
  throw new Error("grande");
}