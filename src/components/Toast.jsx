import { createContext, useContext } from "react";

// Contexto e hook dos avisos na tela. O componente que mostra os avisos fica em ToastProvider.jsx.
export const ToastContexto = createContext({ avisar: () => {} });
export const useToast = () => useContext(ToastContexto);
