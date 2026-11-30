import { NOME_APP } from "./marca.js";

// Título da aba do navegador (e do histórico) de cada página
const TITULOS = {
  "/": `${NOME_APP} | Treine, compare e suba no ranking`,
  "/painel": "Meu painel",
  "/treino": "Treino de hoje",
  "/ficha": "Minha ficha",
  "/calorias": "Calorias e hidratação",
  "/ranking": "Ranking",
  "/exercicios": "Catálogo de exercícios",
  "/perfil": "Meus dados",
  "/sugestao-treino": "Sugestão de treino",
  "/boas-vindas": "Boas-vindas",
  "/login": "Entrar",
  "/cadastro": "Criar conta",
  "/esqueci-senha": "Esqueci minha senha",
  "/nova-senha": "Nova senha",
  "/privacidade": "Política de privacidade",
};

export function tituloDaPagina(pathname) {
  const t = TITULOS[pathname] ?? "Página não encontrada";
  return pathname === "/" ? t : `${t} | ${NOME_APP}`;
}
