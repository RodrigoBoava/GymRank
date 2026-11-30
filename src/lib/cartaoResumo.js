// Card do resumo do treino em imagem (1080 x 1920, formato de story do Instagram/WhatsApp).
// Desenhado no próprio aparelho com <canvas>: nada é enviado para servidor.
import logoUrl from "../assets/gymrank-logo.webp";
import { formatarKg } from "./cargas.js";
import { formatarVolume } from "./volume.js";

const L = 1080;
const A = 1920;
const COR = { fundo: "#07080b", cartao: "#11151d", borda: "#232a36", laranja: "#ff6a13", azul: "#4aa3ff", verde: "#34d399", texto: "#ffffff", cinza: "#8590a8" };
const DISPLAY = '"Barlow Condensed", "Arial Narrow", sans-serif';
const TEXTO = '"Inter Variable", system-ui, sans-serif';

const FMT_DATA = new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long" });

function carregarImagem(src) {
  return new Promise((ok, falha) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = falha;
    img.src = src;
  });
}

function retangulo(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Corta o texto com "…" para caber na largura
function caber(ctx, texto, largura) {
  if (ctx.measureText(texto).width <= largura) return texto;
  let t = texto;
  while (t.length > 1 && ctx.measureText(`${t}…`).width > largura) t = t.slice(0, -1);
  return `${t.trimEnd()}…`;
}

/** Números que vão no card, a partir do resumo do treino */
export function dadosDoCartao({ resumo, fichaNome, data, gasto, pontos }) {
  const numeros = [
    { rotulo: "CALORIAS", valor: gasto?.total > 0 ? `~${gasto.total}` : "–", sufixo: gasto?.total > 0 ? "kcal" : "", cor: COR.laranja },
    { rotulo: "VOLUME", valor: resumo.volume ? formatarVolume(resumo.volume) : "–", sufixo: "", cor: COR.azul },
    { rotulo: "SÉRIES", valor: String(resumo.series), sufixo: "", cor: COR.texto },
    { rotulo: "RECORDES", valor: String(resumo.recordes), sufixo: "", cor: resumo.recordes ? COR.verde : COR.cinza },
  ];
  const detalhes = [
    `${resumo.feitos} de ${resumo.total} exercícios`,
    gasto?.minutos > 0 ? `~${gasto.minutos} min de treino` : null,
    resumo.cardioMin > 0 ? `${resumo.cardioMin} min de cardio` : null,
    pontos > 0 ? `+${pontos} pontos no ranking` : null,
  ].filter(Boolean);
  const exercicios = resumo.exercicios.filter((e) => e.feito).map((e) => ({
    nome: e.exercicio,
    info: e.cardioMin ? `${e.cardioMin} min` : `${e.series} × até ${formatarKg(e.maiorCarga)}`,
    recorde: e.recorde,
  }));
  const dataLonga = FMT_DATA.format(new Date(`${data}T12:00:00`));
  return {
    titulo: (fichaNome || "Treino").toUpperCase(),
    subtitulo: resumo.completo ? "CONCLUÍDO" : `${resumo.feitos}/${resumo.total}`,
    data: dataLonga.charAt(0).toUpperCase() + dataLonga.slice(1),
    numeros, detalhes, exercicios,
  };
}

/** Desenha o card e devolve um arquivo PNG */
export async function gerarCartao(dados) {
  await Promise.all([
    document.fonts?.load(`800 120px ${DISPLAY}`),
    document.fonts?.load(`700 60px ${DISPLAY}`),
    document.fonts?.load(`500 36px ${TEXTO}`),
  ].map((p) => p?.catch(() => {})));
  const logo = await carregarImagem(logoUrl).catch(() => null);

  const canvas = document.createElement("canvas");
  canvas.width = L;
  canvas.height = A;
  const ctx = canvas.getContext("2d");

  // Fundo com brilho laranja e azul
  ctx.fillStyle = COR.fundo;
  ctx.fillRect(0, 0, L, A);
  for (const [x, y, r, cor] of [[L * 0.85, 180, 700, "rgba(255,106,19,0.30)"], [L * 0.1, A - 200, 800, "rgba(74,163,255,0.18)"]]) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, cor);
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, L, A);
  }

  const M = 80; // margem
  let y = 130;

  // Logo
  if (logo) {
    const h = 150;
    const w = (logo.width / logo.height) * h;
    ctx.drawImage(logo, M, y, w, h);
  } else {
    ctx.fillStyle = COR.texto;
    ctx.font = `800 80px ${DISPLAY}`;
    ctx.fillText("GYMRANK", M, y + 75);
  }
  y += 240;

  // Data, ficha e status
  ctx.fillStyle = COR.cinza;
  ctx.font = `500 38px ${TEXTO}`;
  ctx.fillText(dados.data, M, y);
  y += 150;
  ctx.fillStyle = COR.texto;
  ctx.font = `800 150px ${DISPLAY}`;
  ctx.fillText(caber(ctx, dados.titulo, L - 2 * M), M, y);
  y += 140;
  ctx.fillStyle = COR.laranja;
  ctx.fillText(dados.subtitulo, M, y);
  y += 70;

  // Quatro números em grade 2 x 2
  const gap = 24;
  const wCaixa = (L - 2 * M - gap) / 2;
  const hCaixa = 210;
  dados.numeros.forEach((n, i) => {
    const x = M + (i % 2) * (wCaixa + gap);
    const yy = y + Math.floor(i / 2) * (hCaixa + gap);
    ctx.fillStyle = COR.cartao;
    retangulo(ctx, x, yy, wCaixa, hCaixa, 36);
    ctx.fill();
    ctx.strokeStyle = COR.borda;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = COR.cinza;
    ctx.font = `600 32px ${TEXTO}`;
    ctx.fillText(n.rotulo, x + 40, yy + 70);
    ctx.fillStyle = n.cor;
    ctx.font = `800 110px ${DISPLAY}`;
    const valor = caber(ctx, n.valor, wCaixa - 80 - (n.sufixo ? 110 : 0));
    ctx.fillText(valor, x + 40, yy + 185);
    if (n.sufixo) {
      const wv = ctx.measureText(valor).width;
      ctx.fillStyle = COR.cinza;
      ctx.font = `700 46px ${DISPLAY}`;
      ctx.fillText(n.sufixo, x + 40 + wv + 12, yy + 185);
    }
  });
  y += 2 * hCaixa + gap + 80;

  // Detalhes: quebra em mais de uma linha quando não cabem
  ctx.fillStyle = COR.texto;
  ctx.font = `600 36px ${TEXTO}`;
  let linha = "";
  for (const d of dados.detalhes) {
    const tentativa = linha ? `${linha}  ·  ${d}` : d;
    if (linha && ctx.measureText(tentativa).width > L - 2 * M) {
      ctx.fillText(linha, M, y);
      y += 52;
      linha = d;
    } else linha = tentativa;
  }
  if (linha) ctx.fillText(caber(ctx, linha, L - 2 * M), M, y);
  y += 60;

  // Lista de exercícios: quantos couberem até o rodapé
  const hLinha = 80;
  const limite = A - 180;
  const cabem = Math.floor((limite - y - 30) / hLinha);
  const lista = dados.exercicios.length <= cabem ? dados.exercicios : dados.exercicios.slice(0, Math.max(0, Math.floor((limite - y - 100) / hLinha)));
  const sobra = dados.exercicios.length - lista.length;
  const hLista = lista.length * hLinha + (sobra > 0 ? 70 : 0) + 30;
  if (lista.length) {
    ctx.fillStyle = COR.cartao;
    retangulo(ctx, M, y, L - 2 * M, hLista, 36);
    ctx.fill();
    ctx.strokeStyle = COR.borda;
    ctx.stroke();
    let yl = y + 15;
    lista.forEach((e, i) => {
      if (i > 0) {
        ctx.fillStyle = COR.borda;
        ctx.fillRect(M + 40, yl, L - 2 * M - 80, 2);
      }
      ctx.font = `600 36px ${TEXTO}`;
      const info = e.info;
      const wInfo = ctx.measureText(info).width;
      ctx.fillStyle = e.recorde ? COR.verde : COR.texto;
      const marca = e.recorde ? "★ " : "";
      ctx.fillText(caber(ctx, marca + e.nome, L - 2 * M - 120 - wInfo), M + 40, yl + 54);
      ctx.fillStyle = COR.cinza;
      ctx.fillText(info, L - M - 40 - wInfo, yl + 54);
      yl += hLinha;
    });
    if (sobra > 0) {
      ctx.fillStyle = COR.cinza;
      ctx.font = `500 32px ${TEXTO}`;
      ctx.fillText(`+ ${sobra} ${sobra === 1 ? "exercício" : "exercícios"}`, M + 40, yl + 45);
    }
  }

  // Rodapé
  ctx.fillStyle = COR.cinza;
  ctx.font = `500 34px ${TEXTO}`;
  const site = "gym-rank-one.vercel.app";
  ctx.fillText(site, (L - ctx.measureText(site).width) / 2, A - 110);

  const blob = await new Promise((ok) => canvas.toBlob(ok, "image/png"));
  if (!blob) throw new Error("Não foi possível gerar a imagem.");
  return new File([blob], "gymrank-treino.png", { type: "image/png" });
}

/** Compartilha a imagem (Instagram, WhatsApp...) ou baixa, se o aparelho não deixar compartilhar arquivos */
export async function compartilharCartao(arquivo, texto) {
  if (navigator.canShare?.({ files: [arquivo] })) {
    await navigator.share({ files: [arquivo], text: texto });
    return "compartilhado";
  }
  const url = URL.createObjectURL(arquivo);
  const a = document.createElement("a");
  a.href = url;
  a.download = arquivo.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  return "baixado";
}
