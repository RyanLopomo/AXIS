"use client";

import { useEffect, useState } from "react";

// Lê "reduzir movimento" só depois de montar, para o HTML do servidor e o
// primeiro render do cliente serem iguais (evita erro de hidratação).
export function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return reduced;
}
