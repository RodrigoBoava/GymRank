// Recarregamento automático depois de um deploy novo.
// Cada deploy gera arquivos com nomes novos; quem estava com o app aberto na versão antiga
// pede arquivos que não existem mais. Nesse caso, recarregar a página busca a versão nova.

const CHAVE = "gymrank:recarregou-em";
const INTERVALO_MS = 30_000; // no máximo um recarregamento automático a cada 30 s (evita ficar em loop)

const MENSAGENS = [
  "Failed to fetch dynamically imported module", // Chrome / Edge
  "error loading dynamically imported module", // Firefox
  "Importing a module script failed", // Safari
  "Unable to preload CSS",
  "is not a valid JavaScript MIME type",
];

export function ehErroDeCarregamento(erro) {
  const texto = String(erro?.message ?? erro ?? "");
  return erro?.name === "ChunkLoadError" || MENSAGENS.some((m) => texto.includes(m));
}

// Recarrega se não recarregou há pouco. Devolve true se recarregou.
export function recarregarUmaVez(armazenamento = globalThis.sessionStorage, agora = Date.now(), recarregar = () => window.location.reload()) {
  let ultimo = 0;
  try { ultimo = Number(armazenamento.getItem(CHAVE)) || 0; } catch { /* sem armazenamento */ }
  if (agora - ultimo < INTERVALO_MS) return false;
  try { armazenamento.setItem(CHAVE, String(agora)); } catch { /* segue mesmo assim */ }
  recarregar();
  return true;
}