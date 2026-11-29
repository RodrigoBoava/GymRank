// Dados pessoais guardados no aparelho (cache para abrir mais rápido).
// Apagados ao sair da conta, para não ficarem num celular ou computador compartilhado.
const PREFIXOS_PESSOAIS = ["gymrank:agua:", "gymrank:renovacao:"];

export function limparDadosLocais(armazenamento = globalThis.localStorage) {
  try {
    const chaves = [];
    for (let i = 0; i < armazenamento.length; i++) {
      const k = armazenamento.key(i);
      if (k && PREFIXOS_PESSOAIS.some((p) => k.startsWith(p))) chaves.push(k);
    }
    chaves.forEach((k) => armazenamento.removeItem(k));
    return chaves.length;
  } catch {
    return 0; // navegador sem armazenamento: nada a limpar
  }
}