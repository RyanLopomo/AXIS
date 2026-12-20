// Importa o useLayoutEffect do React para rodar animações depois que o layout estiver montado.
import { useLayoutEffect } from "react";

// Cria um hook personalizado para centralizar as animações principais da AXIS.
export function useAxisAnimations({ aboutSectionRef, aboutTrackRef, aboutStatementRef, horizontalEnabled = true }) {
  // Executa as animações depois que os elementos estiverem disponíveis no DOM.
  useLayoutEffect(() => {
    if (!aboutSectionRef.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let cancelled = false;
    let started = false;
    let cleanup;
    const observer = new IntersectionObserver(entries => {
      if (started || !entries.some(entry => entry.isIntersecting)) return;
      started = true;
      observer.disconnect();
      import("./startAxisAnimations").then(({ startAxisAnimations }) => {
        if (!cancelled) cleanup = startAxisAnimations({ aboutSectionRef, aboutTrackRef, aboutStatementRef, horizontalEnabled });
      }).catch(() => { console.error("axis.animations.unavailable"); });
    }, { threshold: 0.01 });
    observer.observe(aboutSectionRef.current);
    return () => { cancelled = true; observer.disconnect(); cleanup?.(); };
    // Roda novamente apenas se as referências mudarem.
  }, [aboutSectionRef, aboutTrackRef, aboutStatementRef, horizontalEnabled]);
}
