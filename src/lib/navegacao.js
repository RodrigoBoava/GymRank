import { CalendarDays, Dumbbell, Flame, Home, Trophy, User } from "lucide-react";

// Menu do computador (topo)
export const LINKS_TOPO = [
  { to: "/treino", nome: "Treino", icone: CalendarDays },
  { to: "/exercicios", nome: "Exercícios", icone: Dumbbell },
  { to: "/ranking", nome: "Ranking", icone: Trophy },
  { to: "/calorias", nome: "Calorias", icone: Flame },
];

// Barra de baixo do celular (5 itens). Logado, o Painel entra no lugar do catálogo de exercícios,
// que continua acessível pela Ficha (ao adicionar exercícios) e pelo menu do computador.
export function linksDaBarra(logado) {
  return logado
    ? [
        { to: "/painel", nome: "Início", icone: Home },
        { to: "/treino", nome: "Treino", icone: CalendarDays },
        { to: "/calorias", nome: "Calorias", icone: Flame },
        { to: "/ranking", nome: "Ranking", icone: Trophy },
        { to: "/ficha", nome: "Ficha", icone: User },
      ]
    : [
        { to: "/treino", nome: "Treino", icone: CalendarDays },
        { to: "/exercicios", nome: "Exercícios", icone: Dumbbell },
        { to: "/ranking", nome: "Ranking", icone: Trophy },
        { to: "/calorias", nome: "Calorias", icone: Flame },
        { to: "/ficha", nome: "Ficha", icone: User },
      ];
}

// Compatibilidade: quem ainda importa LINKS recebe a barra de visitante
export const LINKS = linksDaBarra(false);