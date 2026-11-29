import { Loader2 } from "lucide-react";

// Carregamento de página inteira. Ocupa a altura da tela para o rodapé não aparecer no meio
// e depois "pular" para baixo quando o conteúdo chega (o Google mede isso como CLS).
export default function CarregandoTela({ texto = "Carregando" }) {
  return (
    <div className="grid min-h-svh place-items-center" role="status">
      <Loader2 className="size-8 animate-spin text-brand-500" aria-hidden="true" />
      <span className="sr-only">{texto}</span>
    </div>
  );
}
