import { createContext, useContext } from "react";

// Contexto e hook do login. O componente que controla a sessão fica em AuthProvider.jsx.
export const AuthContext = createContext(null);

export function useAuth() {
  return useContext(AuthContext);
}
