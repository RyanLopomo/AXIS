"use client";

import { useEffect } from "react";
import Lenis from "lenis";
import "lenis/dist/lenis.css";

// ============================================================================
// ROLAMENTO SUAVE (site todo)
// - Roda do mouse, trackpad e toque com inércia suave (Lenis, MIT).
// - A rolagem continua nativa: navbar fixa, "sticky" e ScrollTrigger seguem iguais.
// - "Reduzir movimento" ligado: rolagem 1:1, sem suavização.
// - Quando um popup trava a página (body com overflow hidden: jogo, galerias),
//   o Lenis pausa e o conteúdo do popup rola de forma nativa.
// - Ajuste fino da sensação: valores abaixo.
// ============================================================================
const FEEL = {
  lerp: 0.1, // roda/trackpad: menor = mais suave e mais lento (0 a 1)
  syncTouch: true, // toque também suavizado (celular)
  syncTouchLerp: 0.085, // toque: menor = desliza mais
  touchInertiaExponent: 1.6, // força do "embalo" ao soltar o dedo
};

const pageLocked = () => getComputedStyle(document.body).overflow === "hidden";

export function SmoothScroll() {
  useEffect(() => {
    const lenis = new Lenis({
      ...FEEL,
      allowNestedScroll: true, // listas e carrosséis com rolagem própria rolam sozinhos
      stopInertiaOnNavigate: true, // clicou num link: para o embalo
      respectReducedMotion: true,
      autoRaf: true,
      // Página travada por um popup: não interfere, o popup rola nativo.
      virtualScroll: () => !pageLocked(),
    });

    const sync = () => (pageLocked() ? lenis.stop() : lenis.start());
    const observer = new MutationObserver(sync);
    observer.observe(document.body, { attributes: true, attributeFilter: ["style", "class"] });
    sync();

    return () => {
      observer.disconnect();
      lenis.destroy();
    };
  }, []);

  return null;
}
