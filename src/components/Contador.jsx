import { useEffect, useRef, useState } from "react";

// Conta de 0 até "ate" quando aparece na tela. Feito só com recursos do navegador
// (IntersectionObserver + requestAnimationFrame), sem carregar o motor de animações.
const suavizar = (t) => 1 - (1 - t) ** 3; // começa rápido e desacelera no fim

export default function Contador({ ate, duracao = 1.4, sufixo = "" }) {
  const ref = useRef(null);
  const [valor, setValor] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let quadro = 0;
    const animar = () => {
      if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
        setValor(ate);
        return;
      }
      const inicio = performance.now();
      const passo = (agora) => {
        const t = Math.min(1, (agora - inicio) / (duracao * 1000));
        setValor(Math.round(suavizar(t) * ate));
        if (t < 1) quadro = requestAnimationFrame(passo);
      };
      quadro = requestAnimationFrame(passo);
    };
    if (!("IntersectionObserver" in window)) {
      animar();
      return () => cancelAnimationFrame(quadro);
    }
    const observador = new IntersectionObserver(
      ([entrada]) => {
        if (entrada.isIntersecting) {
          observador.disconnect();
          animar();
        }
      },
      { rootMargin: "-40px" }
    );
    observador.observe(el);
    return () => {
      observador.disconnect();
      cancelAnimationFrame(quadro);
    };
  }, [ate, duracao]);

  return (
    <span ref={ref}>
      {valor}
      {sufixo}
    </span>
  );
}
