"use client";

import { useEffect, useId } from "react";

// Liquid Glass (Apple, WWDC25): o vidro dobra a luz do conteúdo atrás dele
// (lente) em vez de só desfocar. A refração usa um filtro SVG de
// deslocamento em backdrop-filter, que só os navegadores Chromium aplicam.
// Nos demais, e com transparência reduzida, fica o vidro fosco do CSS.

const SVG_NS = "http://www.w3.org/2000/svg";

function supportsRefraction() {
  if (typeof window === "undefined") return false;
  if (window.matchMedia("(prefers-reduced-transparency: reduce)").matches) return false;
  // Celulares e tablets usam só o desfoque: a refração pesa na rolagem e atrapalha a leitura.
  if (window.matchMedia("(pointer: coarse)").matches) return false;
  const brands = navigator.userAgentData?.brands;
  return Array.isArray(brands) && brands.some((entry) => /Chromium/i.test(entry.brand));
}

// Mapa de deslocamento: cinza neutro no centro (sem distorção) e rampas de
// vermelho (eixo x) e azul (eixo y) só perto da borda, como a curva de uma lente.
function displacementMap(width, height, radius) {
  const edge = Math.max(6, Math.min(height * 0.34, 22));
  const blur = edge * 0.55;
  const inner = Math.max(0, radius - edge);
  const svg = `<svg xmlns="${SVG_NS}" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`
    + `<defs><linearGradient id="r" x1="0" x2="1"><stop offset="0" stop-color="#000"/><stop offset="1" stop-color="#f00"/></linearGradient>`
    + `<linearGradient id="b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000"/><stop offset="1" stop-color="#00f"/></linearGradient>`
    + `<filter id="s"><feGaussianBlur stdDeviation="${blur}"/></filter></defs>`
    + `<rect width="${width}" height="${height}" fill="#000"/>`
    + `<rect width="${width}" height="${height}" rx="${radius}" fill="url(#r)"/>`
    + `<rect width="${width}" height="${height}" rx="${radius}" fill="url(#b)" style="mix-blend-mode:difference"/>`
    + `<rect x="${edge}" y="${edge}" width="${Math.max(0, width - edge * 2)}" height="${Math.max(0, height - edge * 2)}" rx="${inner}" fill="#808080" filter="url(#s)"/>`
    + `</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function channel(filter, ratio, matrix, result) {
  const displace = document.createElementNS(SVG_NS, "feDisplacementMap");
  displace.setAttribute("in", "SourceGraphic");
  displace.setAttribute("in2", "map");
  displace.dataset.ratio = String(ratio);
  displace.setAttribute("xChannelSelector", "R");
  displace.setAttribute("yChannelSelector", "B");
  displace.setAttribute("result", `${result}-raw`);
  const isolate = document.createElementNS(SVG_NS, "feColorMatrix");
  isolate.setAttribute("in", `${result}-raw`);
  isolate.setAttribute("type", "matrix");
  isolate.setAttribute("values", matrix);
  isolate.setAttribute("result", result);
  filter.append(displace, isolate);
}

export function useLiquidGlass(ref, active = true) {
  const rawId = useId();
  const filterId = `liquid-glass-${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`;

  useEffect(() => {
    const element = ref.current;
    if (!active || !element) return undefined;

    // Brilho especular segue o ponteiro (resposta ao toque/movimento).
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    function onPointerMove(event) {
      const box = element.getBoundingClientRect();
      element.style.setProperty("--lg-x", `${((event.clientX - box.left) / box.width) * 100}%`);
      element.style.setProperty("--lg-y", `${((event.clientY - box.top) / box.height) * 100}%`);
    }
    function onPointerLeave() {
      element.style.removeProperty("--lg-x");
      element.style.removeProperty("--lg-y");
    }
    if (!reduceMotion) {
      element.addEventListener("pointermove", onPointerMove, { passive: true });
      element.addEventListener("pointerleave", onPointerLeave);
    }

    let svg = null;
    let observer = null;
    let cleanupResize = null;
    if (supportsRefraction()) {
      svg = document.createElementNS(SVG_NS, "svg");
      svg.setAttribute("aria-hidden", "true");
      svg.setAttribute("width", "0");
      svg.setAttribute("height", "0");
      svg.style.position = "absolute";
      svg.style.pointerEvents = "none";
      const filter = document.createElementNS(SVG_NS, "filter");
      filter.setAttribute("id", filterId);
      filter.setAttribute("x", "0");
      filter.setAttribute("y", "0");
      filter.setAttribute("width", "100%");
      filter.setAttribute("height", "100%");
      filter.setAttribute("color-interpolation-filters", "sRGB");
      const image = document.createElementNS(SVG_NS, "feImage");
      image.setAttribute("x", "0");
      image.setAttribute("y", "0");
      image.setAttribute("preserveAspectRatio", "none");
      image.setAttribute("result", "map");
      filter.append(image);
      // Escala negativa puxa a imagem de dentro para a borda (sem bordas
      // vazias). Cada canal desloca um pouco diferente: leve dispersão de cor.
      channel(filter, 1.025, "1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0", "red");
      channel(filter, 1, "0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0", "green");
      channel(filter, 0.975, "0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0", "blue");
      const mergeRG = document.createElementNS(SVG_NS, "feBlend");
      mergeRG.setAttribute("in", "red");
      mergeRG.setAttribute("in2", "green");
      mergeRG.setAttribute("mode", "screen");
      mergeRG.setAttribute("result", "rg");
      const mergeRGB = document.createElementNS(SVG_NS, "feBlend");
      mergeRGB.setAttribute("in", "rg");
      mergeRGB.setAttribute("in2", "blue");
      mergeRGB.setAttribute("mode", "screen");
      filter.append(mergeRG, mergeRGB);
      svg.append(filter);
      document.body.append(svg);

      // Em backdrop-filter o Chrome mede o filtro em pixels do aparelho:
      // mapa e deslocamento acompanham devicePixelRatio (inclui zoom).
      const displacers = filter.querySelectorAll("feDisplacementMap");
      let lastSize = "";
      const update = () => {
        const width = Math.round(element.offsetWidth);
        const height = Math.round(element.offsetHeight);
        const ratio = window.devicePixelRatio || 1;
        const size = `${width}x${height}@${ratio}`;
        if (!width || !height || size === lastSize) return;
        lastSize = size;
        const radius = Math.min(parseFloat(getComputedStyle(element).borderTopLeftRadius) || 0, height / 2);
        image.setAttribute("width", String(width * ratio));
        image.setAttribute("height", String(height * ratio));
        displacers.forEach((node) => node.setAttribute("scale", String(-34 * ratio * Number(node.dataset.ratio))));
        image.setAttribute("href", displacementMap(width, height, radius));
        element.classList.add("is-refracting");
        element.style.setProperty("--lg-filter", `url(#${filterId})`);
      };
      observer = new ResizeObserver(update);
      observer.observe(element);
      window.addEventListener("resize", update);
      update();
      cleanupResize = () => window.removeEventListener("resize", update);
    }

    return () => {
      element.removeEventListener("pointermove", onPointerMove);
      element.removeEventListener("pointerleave", onPointerLeave);
      observer?.disconnect();
      cleanupResize?.();
      svg?.remove();
      element.classList.remove("is-refracting");
      element.style.removeProperty("--lg-filter");
    };
  }, [ref, active, filterId]);
}
