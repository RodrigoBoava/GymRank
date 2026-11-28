import { createContext, useContext } from "react";

export const DescansoContext = createContext(null);
// Fora do DescansoProvider devolve null (os botões de descanso simplesmente não aparecem)
export const useDescanso = () => useContext(DescansoContext);

export const formatarTempo = (seg) => {
  const s = Math.max(0, Math.ceil(seg));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};