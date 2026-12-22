"use client";

import React, { useEffect, useRef } from "react";
import Image from "next/image";
import { portfolioItems } from "../../data/portfolio";
import { useSitePreferences } from "../../context/site-preferences";
import { publicImageSource } from "../../config/mediaVariants";
import { productExpandStartRect } from "./productExpandGeometry";
import "../../product-expand.css";

// ============================================================================
// ABERTURA "SCROLL EXPAND" DAS PÁGINAS DE PRODUTO (/astock e /axisclipes)
// ----------------------------------------------------------------------------
// A página abre com o nome do produto e a imagem do card numa moldura
// arredondada. Ao rolar, a moldura cresce até a tela inteira e o título se
// afasta; depois a página segue normalmente. Vindo da home, a imagem do card
// cresce até esta mesma moldura (expandToRoute.js), então a entrada é contínua.
// Com "reduzir movimento" a abertura não aparece (só CSS, sem diferença no HTML).
// Tamanho da moldura inicial: productExpandGeometry.js. Estilos: src/product-expand.css.
// ============================================================================

// EDITAR AQUI: valores da expansão.
const SCROLL_DISTANCE = 0.9; // quanto rolar (em alturas de tela) até a moldura ocupar a tela toda
const SMOOTHING = 0.16; // suavidade do acompanhamento da rolagem, em segundos (0 = imediato)
const TITLE_FADE = 0.45; // o título termina de sumir em 45% da expansão

const TEXT = {
  "pt-BR": { hint: "Role para explorar" },
  en: { hint: "Scroll to explore" },
};

const clamp = (value) => Math.min(1, Math.max(0, value));
const lerp = (from, to, t) => from + (to - from) * t;
const ease = (t) => t * t * (3 - 2 * t);

function productImage(item, theme) {
  const original = item?.imagesByTheme?.[theme === "dark" ? "dark" : "bright"]?.[0]?.src || item?.image;
  return original ? publicImageSource(original) : "";
}

export function ProductExpand({ slug }) {
  const { language, theme } = useSitePreferences();
  const item = portfolioItems.find((entry) => entry.href === `/${slug}`);
  const image = productImage(item, theme);
  const trackRef = useRef(null);
  const stageRef = useRef(null);
  const titleRef = useRef(null);
  const hintRef = useRef(null);
  const frameRef = useRef(null);
  const mediaRef = useRef(null);

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");

    function start() {
      const track = trackRef.current;
      const stage = stageRef.current;
      const title = titleRef.current;
      const hint = hintRef.current;
      const frame = frameRef.current;
      const media = mediaRef.current;
      if (!track || !stage || !title || !hint || !frame || !media) return undefined;

      let current = -1;
      let target = 0;
      let frameId = 0;
      let last = 0;

      function readTarget() {
        target = clamp(-track.getBoundingClientRect().top / (window.innerHeight * SCROLL_DISTANCE));
      }

      function paint(progress) {
        const width = stage.clientWidth;
        const height = stage.clientHeight;
        const from = productExpandStartRect(width, height);
        const e = ease(progress);
        // Moldura: recorte (clip-path) que cresce. A imagem, do tamanho da tela, é
        // movida e encolhida (transform) para mostrar o mesmo enquadramento que teria
        // "cobrindo" a moldura presa pelo topo, como no card da home: a imagem vinda do
        // card encaixa sem salto, e nada força recálculo de layout durante a rolagem.
        const w = lerp(from.width, width, e);
        const h = lerp(from.height, height, e);
        const left = lerp(from.left, 0, e);
        const top = lerp(from.top, 0, e);
        const radius = lerp(from.radius, 0, e);
        frame.style.clipPath = `inset(${top.toFixed(1)}px ${(width - left - w).toFixed(1)}px ${(height - top - h).toFixed(1)}px ${left.toFixed(1)}px round ${radius.toFixed(1)}px)`;
        const picture = media.querySelector("img");
        if (picture?.naturalWidth && picture.naturalHeight) {
          const full = Math.max(width / picture.naturalWidth, height / picture.naturalHeight);
          const boxed = Math.max(w / picture.naturalWidth, h / picture.naturalHeight);
          media.style.transform = `translate(${(left + w / 2 - width / 2).toFixed(1)}px, ${top.toFixed(1)}px) scale(${(boxed / full).toFixed(4)})`;
        }
        const fade = clamp(progress / TITLE_FADE);
        title.style.opacity = String(1 - fade);
        title.style.transform = `translateY(${(-fade * 48).toFixed(1)}px) scale(${(1 - 0.06 * fade).toFixed(4)})`;
        title.style.filter = fade > 0.01 ? `blur(${(fade * 6).toFixed(1)}px)` : "";
        hint.style.opacity = String(1 - clamp(progress / 0.15));
      }

      function tick(now) {
        frameId = 0;
        const delta = last ? Math.min(64, now - last) : 16;
        last = now;
        const k = SMOOTHING > 0 ? 1 - Math.exp(-delta / (1000 * SMOOTHING)) : 1;
        current = current < 0 ? target : current + (target - current) * k;
        if (Math.abs(target - current) < 0.0005) current = target;
        paint(current);
        if (current !== target) frameId = window.requestAnimationFrame(tick);
        else last = 0;
      }

      function wake() {
        readTarget();
        if (!frameId) frameId = window.requestAnimationFrame(tick);
      }

      // Repinta quando a imagem carrega (o enquadramento depende do tamanho dela).
      const picture = media.querySelector("img");
      const repaint = () => { current = -1; wake(); };
      wake();
      picture?.addEventListener("load", repaint);
      window.addEventListener("scroll", wake, { passive: true });
      window.addEventListener("resize", wake);
      return () => {
        picture?.removeEventListener("load", repaint);
        window.removeEventListener("scroll", wake);
        window.removeEventListener("resize", wake);
        if (frameId) window.cancelAnimationFrame(frameId);
        for (const element of [title, hint, frame, media]) element.removeAttribute("style");
      };
    }

    let teardown = reduce.matches ? null : start();
    function onChange() {
      teardown?.();
      teardown = reduce.matches ? null : start();
    }
    reduce.addEventListener("change", onChange);
    return () => {
      reduce.removeEventListener("change", onChange);
      teardown?.();
    };
  }, []);

  if (!item || !image) return null;
  const category = item.category?.[language] || item.category?.["pt-BR"] || "";
  const text = TEXT[language] || TEXT["pt-BR"];

  return (
    <div ref={trackRef} className="px-expand" style={{ "--px-distance": SCROLL_DISTANCE }} aria-hidden="true">
      <div ref={stageRef} className="px-expand-stage">
        <div ref={titleRef} className="px-expand-title">
          {category && <span className="px-expand-category">{category}</span>}
          <span className="px-expand-name">{item.title}</span>
        </div>
        <div ref={frameRef} className="px-expand-frame">
          <div ref={mediaRef} className="px-expand-media">
            <Image src={image} alt="" fill preload sizes="100vw" unoptimized={image.startsWith("https:") || image.startsWith("/api/media/")} />
          </div>
        </div>
        <span ref={hintRef} className="px-expand-hint">{text.hint}</span>
      </div>
      {/* Espaço de rolagem da expansão (o palco fica preso no topo enquanto ele passa). */}
      <div className="px-expand-spacer" />
    </div>
  );
}
