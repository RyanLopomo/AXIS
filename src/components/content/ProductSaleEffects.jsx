"use client";

import { useEffect } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

// ============================================================================
// EFEITOS DA PÁGINA DE VENDA (src/components/content/ProductSalePage.jsx)
// ----------------------------------------------------------------------------
// Mesma linguagem da página inicial (scroll float) somada a movimentos de página
// de produto: capa que entra ao abrir, foto com profundidade ao rolar, painel de
// prévia que se abre, cartões e telas que sobem em sequência.
// Só roda sem "reduzir movimento": com ele, a página fica estática e completa.
// Animações que seguem a rolagem (scrub) se desfazem ao rolar para cima.
// ============================================================================

// EDITAR AQUI: entrada da capa (ao abrir a página).
const HERO_IN = {
  photoZoom: 1.12, // a foto começa ampliada e assenta em 1
  photoDuration: 2.2, // segundos
  lineRise: 110, // de onde cada linha do título sobe (% da altura da linha)
  lineStagger: 0.12,
  actionsDelay: 0.45, // botões chegam depois do título
};

// EDITAR AQUI: capa ao rolar (profundidade).
const HERO_SCROLL = {
  photoShift: 18, // a foto desce mais devagar que a página (% da altura dela)
  contentShift: -60, // título e botões sobem mais rápido (px)
  contentFade: 0.15, // opacidade final do conteúdo da capa
};

// EDITAR AQUI: painel de prévia que se abre ao entrar na tela.
const PREVIEW = {
  startScale: 0.88,
  startRadius: 48, // px; termina no raio do CSS
  start: "top bottom",
  end: "top 35%",
};

// EDITAR AQUI: títulos (letras), igual à página inicial.
const TEXT = {
  yPercent: 120,
  stretch: 2.3,
  squeeze: 0.7,
  stagger: 0.04,
  ease: "back.inOut(2)",
  // clamp(): no fim da página, onde não dá para rolar até "top 40%", o efeito termina
  // junto com a rolagem em vez de ficar parado no meio (letras esticadas).
  start: "clamp(top bottom-=5%)",
  end: "clamp(top 40%)",
  smooth: 1.2,
};

// EDITAR AQUI: cartões e telas que sobem em sequência.
const CARDS = {
  rise: 70, // px
  stretch: 1.12,
  stagger: 0.1,
  duration: 0.9,
  start: "top 88%",
};

// EDITAR AQUI: final elástico (igual à página inicial). Ao forçar a rolagem no fim
// da página, o fechamento e o rodapé sobem esticando e voltam como elástico.
const ELASTIC = {
  maxPull: 140, // puxão máximo (px de rolagem acumulada)
  rise: 0.55, // quanto o bloco sobe por px de puxão
  stretch: 1400, // menor = estica mais
  wheelForce: 0.35, // força da roda do mouse / trackpad
  touchForce: 0.6, // força do dedo no celular
  releaseDelay: 140, // ms sem rolar para soltar
};

gsap.registerPlugin(ScrollTrigger);

function useElasticEnd() {
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    let pull = 0;
    let releaseTimer = 0;
    let touchY = null;
    let touchBase = 0;
    const blocks = () => [...document.querySelectorAll(".ps-closing, footer")];
    const atBottom = () => window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
    function apply() {
      const transform = `translate3d(0, ${(-pull * ELASTIC.rise).toFixed(1)}px, 0) scaleY(${(1 + pull / ELASTIC.stretch).toFixed(4)})`;
      blocks().forEach((block) => { block.classList.add("ps-elastic"); block.classList.remove("is-returning"); block.style.transform = transform; });
    }
    function release() {
      pull = 0;
      blocks().forEach((block) => {
        block.classList.add("is-returning");
        block.style.transform = "";
        window.setTimeout(() => block.classList.remove("is-returning"), 720);
      });
    }
    function grow(amount) {
      // Resistência crescente: quanto mais puxa, menos estica.
      pull = Math.min(ELASTIC.maxPull, pull + amount * (1 - pull / ELASTIC.maxPull));
      apply();
    }
    function onWheel(event) {
      if (reduce.matches) return;
      if (event.deltaY <= 0 || !atBottom()) {
        if (pull && event.deltaY < 0) release();
        return;
      }
      grow(event.deltaY * ELASTIC.wheelForce);
      window.clearTimeout(releaseTimer);
      releaseTimer = window.setTimeout(release, ELASTIC.releaseDelay);
    }
    function onTouchStart(event) { touchY = event.touches[0].clientY; touchBase = 0; }
    function onTouchMove(event) {
      if (reduce.matches || touchY === null) return;
      const y = event.touches[0].clientY;
      if (!atBottom()) { touchY = y; return; }
      const delta = (touchY - y) - touchBase; // dedo subindo = puxar para baixo da página
      touchBase = touchY - y;
      if (delta > 0) grow(delta * ELASTIC.touchForce);
    }
    function onTouchEnd() { touchY = null; if (pull) release(); }
    window.addEventListener("wheel", onWheel, { passive: true });
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: true });
    window.addEventListener("touchend", onTouchEnd, { passive: true });
    window.addEventListener("touchcancel", onTouchEnd, { passive: true });
    return () => {
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchend", onTouchEnd);
      window.removeEventListener("touchcancel", onTouchEnd);
      window.clearTimeout(releaseTimer);
      blocks().forEach((block) => { block.style.transform = ""; block.classList.remove("ps-elastic", "is-returning"); });
    };
  }, []);
}

export function ProductSaleEffects({ language }) {
  useElasticEnd();
  useEffect(() => {
    const media = gsap.matchMedia();
    const frame = window.requestAnimationFrame(() => {
      media.add("(prefers-reduced-motion: no-preference)", () => {
        const page = document.querySelector(".ps-page");
        if (!page) return undefined;

        // Capa: entrada ao abrir.
        const photo = page.querySelector(".ps-hero-photo");
        const lines = page.querySelectorAll(".ps-hero-title > span");
        const actions = page.querySelectorAll(".ps-hero-buttons > *, .ps-hero-note");
        const intro = gsap.timeline({ defaults: { ease: "expo.out" } });
        if (photo) intro.fromTo(photo, { scale: HERO_IN.photoZoom }, { scale: 1, duration: HERO_IN.photoDuration, ease: "power2.out" }, 0);
        intro.fromTo(lines, { yPercent: HERO_IN.lineRise, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 1.2, stagger: HERO_IN.lineStagger }, 0.1);
        intro.fromTo(actions, { y: 24, opacity: 0 }, { y: 0, opacity: 1, duration: 0.9, stagger: 0.07 }, HERO_IN.actionsDelay);

        // Capa: profundidade ao rolar.
        const hero = page.querySelector(".ps-hero");
        const photoLayer = page.querySelector(".ps-hero-photo-layer");
        const heroRow = page.querySelector(".ps-hero-row");
        if (hero && photoLayer) {
          gsap.to(photoLayer, { yPercent: HERO_SCROLL.photoShift, ease: "none", scrollTrigger: { trigger: hero, start: "top top", end: "bottom top", scrub: true } });
        }
        if (hero && heroRow) {
          gsap.to(heroRow, { y: HERO_SCROLL.contentShift, opacity: HERO_SCROLL.contentFade, ease: "none", scrollTrigger: { trigger: hero, start: "center top+=35%", end: "bottom top", scrub: true } });
        }

        // Painel de prévia que se abre.
        const panel = page.querySelector(".ps-preview-panel");
        if (panel) {
          gsap.fromTo(panel,
            { scale: PREVIEW.startScale, borderRadius: PREVIEW.startRadius, transformOrigin: "50% 0%" },
            { scale: 1, borderRadius: getComputedStyle(panel).borderRadius, ease: "none", scrollTrigger: { trigger: panel, start: PREVIEW.start, end: PREVIEW.end, scrub: 0.8 } });
        }

        // Títulos: letras flutuando, como na página inicial.
        page.querySelectorAll(".ps-two-tone").forEach((title) => {
          const chars = title.querySelectorAll(".ps-char");
          if (!chars.length) return;
          gsap.fromTo(chars,
            { opacity: 0, yPercent: TEXT.yPercent, scaleY: TEXT.stretch, scaleX: TEXT.squeeze, transformOrigin: "50% 0%" },
            { opacity: 1, yPercent: 0, scaleY: 1, scaleX: 1, stagger: TEXT.stagger, ease: TEXT.ease, scrollTrigger: { trigger: title, start: TEXT.start, end: TEXT.end, scrub: TEXT.smooth } });
        });

        // Cartões, telas, passos, download e perguntas: sobem em sequência ao entrar.
        const groups = [".ps-cards", ".ps-rail", ".ps-download", ".ps-faq", ".ps-closing"];
        groups.forEach((selector) => {
          page.querySelectorAll(selector).forEach((group) => {
            const items = group.matches(".ps-closing") ? group.querySelectorAll(":scope > p, :scope > a") : group.children;
            if (!items.length) return;
            gsap.fromTo(items,
              { y: CARDS.rise, opacity: 0, scaleY: CARDS.stretch, transformOrigin: "50% 0%" },
              { y: 0, opacity: 1, scaleY: 1, duration: CARDS.duration, stagger: CARDS.stagger, ease: "power3.out", scrollTrigger: { trigger: group, start: CARDS.start, once: true } });
          });
        });

        // Imagens dos cartões: leve aproximação enquanto passam pela tela.
        page.querySelectorAll(".ps-media-frame img, .ps-rail-item img").forEach((image) => {
          gsap.fromTo(image, { scale: 1.08 }, { scale: 1, ease: "none", scrollTrigger: { trigger: image, start: "top bottom", end: "bottom top", scrub: true } });
        });

        return undefined;
      });
      ScrollTrigger.refresh();
    });

    // Imagens que terminam de carregar mudam alturas: recalcula as posições.
    const refresh = () => ScrollTrigger.refresh();
    window.addEventListener("load", refresh);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("load", refresh);
      media.revert();
    };
  }, [language]);

  return null;
}
