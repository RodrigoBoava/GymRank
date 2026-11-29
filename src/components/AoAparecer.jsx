import { useEffect, useRef, useState } from "react";

// Só monta o conteúdo quando ele chega perto da tela (economiza trabalho na abertura da página).
// Enquanto isso, mostra um espaço reservado da mesma altura, para nada "pular".
export default function AoAparecer({ children, altura = "h-52", margem = "200px" }) {
  const ref = useRef(null);
  const [visivel, setVisivel] = useState(() => typeof IntersectionObserver === "undefined");

  useEffect(() => {
    if (visivel || !ref.current) return;
    const obs = new IntersectionObserver((entradas) => {
      if (entradas.some((e) => e.isIntersecting)) { setVisivel(true); obs.disconnect(); }
    }, { rootMargin: margem });
    obs.observe(ref.current);
    return () => obs.disconnect();
  }, [visivel, margem]);

  if (visivel) return children;
  return <div ref={ref} className={`${altura} w-full rounded-xl bg-white/5`} aria-hidden="true" />;
}
