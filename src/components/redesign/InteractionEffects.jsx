"use client";

import { useEffect } from "react";

// Efeitos globais da home, montados uma única vez:
//  1. Ativa a camada de movimento (.rd-motion no <html>) — nunca com "reduzir movimento".
//  2. Revela elementos com [data-reveal] / [data-stagger] quando entram na tela.
//  3. Botões: anel de pulso ao clicar e "esticar" ao soltar (afundar vem do CSS :active).
//  4. Final elástico: ao forçar a rolagem no fim da página, o rodapé estica e volta.
const PRESSABLE = ".rd-button, .rd-press, .rd-apple-button";
const MAX_PULL = 140;

export function InteractionEffects() {
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (reduce.matches) return undefined;
    const root = document.documentElement;
    root.classList.add("rd-motion");

    // --- Revelação por rolagem ---
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add("is-in");
          observer.unobserve(entry.target);
        }
      },
      { rootMargin: "0px 0px -12% 0px", threshold: 0.12 },
    );
    const seen = new WeakSet();
    function track(scope) {
      scope.querySelectorAll?.("[data-reveal], [data-stagger]").forEach((element) => {
        if (seen.has(element)) return;
        seen.add(element);
        if (element.hasAttribute("data-stagger")) {
          Array.from(element.children).forEach((child, index) => child.style.setProperty("--i", String(index)));
        }
        observer.observe(element);
      });
    }
    track(document);
    const mutations = new MutationObserver((records) => {
      for (const record of records) record.addedNodes.forEach((node) => node.nodeType === 1 && track(node.parentElement || node));
    });
    mutations.observe(document.body, { childList: true, subtree: true });

    // --- Pulso e esticar dos botões ---
    function onPointerDown(event) {
      const target = event.target instanceof Element ? event.target.closest(PRESSABLE) : null;
      if (!target) return;
      target.classList.remove("is-released");
      const ring = document.createElement("span");
      ring.className = "rd-pulse-ring";
      ring.setAttribute("aria-hidden", "true");
      target.appendChild(ring);
      window.setTimeout(() => ring.remove(), 600);
    }
    function onPointerUp(event) {
      const target = event.target instanceof Element ? event.target.closest(PRESSABLE) : null;
      if (!target) return;
      target.classList.remove("is-released");
      void target.offsetWidth; // reinicia a animação
      target.classList.add("is-released");
      window.setTimeout(() => target.classList.remove("is-released"), 380);
    }
    document.addEventListener("pointerdown", onPointerDown, { passive: true });
    document.addEventListener("pointerup", onPointerUp, { passive: true });

    // --- Final elástico (roda do mouse / trackpad) ---
    let pull = 0;
    let releaseTimer = 0;
    function elasticBlock() {
      return document.querySelector(".rd-elastic");
    }
    function atBottom() {
      return window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
    }
    function applyPull(block) {
      // Sobe o bloco final e estica um pouco a altura, como um elástico.
      block.style.transform = `translate3d(0, ${(-pull * 0.55).toFixed(1)}px, 0) scaleY(${(1 + pull / 1400).toFixed(4)})`;
    }
    function release() {
      const block = elasticBlock();
      pull = 0;
      if (!block) return;
      block.classList.add("is-returning");
      block.style.transform = "";
      window.setTimeout(() => block.classList.remove("is-returning"), 720);
    }
    function onWheel(event) {
      const block = elasticBlock();
      if (!block || event.deltaY <= 0 || !atBottom()) {
        if (pull && event.deltaY < 0) release();
        return;
      }
      block.classList.remove("is-returning");
      // Resistência crescente: quanto mais puxa, menos estica.
      pull = Math.min(MAX_PULL, pull + event.deltaY * 0.35 * (1 - pull / MAX_PULL));
      applyPull(block);
      window.clearTimeout(releaseTimer);
      releaseTimer = window.setTimeout(release, 140);
    }
    window.addEventListener("wheel", onWheel, { passive: true });

    function onPreferenceChange() {
      if (reduce.matches) root.classList.remove("rd-motion");
    }
    reduce.addEventListener("change", onPreferenceChange);

    return () => {
      root.classList.remove("rd-motion");
      observer.disconnect();
      mutations.disconnect();
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("wheel", onWheel);
      window.clearTimeout(releaseTimer);
      reduce.removeEventListener("change", onPreferenceChange);
    };
  }, []);

  return null;
}
