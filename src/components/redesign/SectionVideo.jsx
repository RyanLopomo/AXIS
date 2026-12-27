"use client";

import React, { useEffect, useRef, useState } from "react";
import { useSitePreferences } from "../../context/site-preferences";
import { sectionVideos } from "../../data/sectionVideos";
import { usePrefersReducedMotion } from "./usePrefersReducedMotion";

// Vídeo curto e sem som de uma seção (gerado por scripts/section-videos.ts).
// Baixa quando a seção se aproxima, começa sozinho assim que aparece e para fora da
// tela. Com "reduzir movimento", fica parado na capa.
// `localized`: um arquivo por idioma. `decorative`: some para leitores de tela e
// aparece por cima da foto da seção só depois que começa a tocar.
export function SectionVideo({ name, localized = true, decorative = false }) {
  const { language, theme } = useSitePreferences();
  const english = language === "en";
  const file = `/videos/${name}${localized ? (english ? "-en" : "-pt") : ""}-${theme === "light" ? "light" : "dark"}`;
  const label = sectionVideos[name]?.[english ? "en" : "pt-BR"];
  const reducedMotion = usePrefersReducedMotion();
  const videoRef = useRef(null);
  const [near, setNear] = useState(false);
  const [started, setStarted] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return undefined;
    let loader;
    const watch = () => {
      loader = new IntersectionObserver(entries => {
        if (!entries.some(entry => entry.isIntersecting)) return;
        setNear(true);
        loader.disconnect();
      }, { rootMargin: "800px" });
      loader.observe(video);
    };
    // Espera a página carregar, para o vídeo não disputar com o conteúdo principal.
    if (document.readyState === "complete") watch();
    else window.addEventListener("load", watch, { once: true });
    return () => {
      window.removeEventListener("load", watch);
      loader?.disconnect();
    };
  }, []);

  // Refeito quando o idioma ou o tema troca o arquivo, para o novo vídeo também tocar.
  useEffect(() => {
    const video = videoRef.current;
    if (!near || !video) return undefined;
    // Sem som garantido: é a condição dos navegadores para tocar sozinho.
    video.muted = true;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let visible = false;
    const sync = () => {
      if (visible && !document.hidden && !reduced.matches) {
        if (video.paused) video.play().catch(() => {});
      } else video.pause();
    };
    // Vários avisos podem chegar juntos; vale o mais recente, o último da lista.
    const player = new IntersectionObserver(entries => { visible = entries[entries.length - 1].isIntersecting; sync(); }, { threshold: 0.15 });
    player.observe(video);
    // Novas tentativas se o navegador recusou a primeira: quando o vídeo carrega,
    // quando a aba volta e a cada toque na página (modo de economia de energia do iPhone).
    video.addEventListener("canplay", sync);
    document.addEventListener("visibilitychange", sync);
    document.addEventListener("touchend", sync, { passive: true });
    reduced.addEventListener("change", sync);
    return () => {
      player.disconnect();
      video.removeEventListener("canplay", sync);
      document.removeEventListener("visibilitychange", sync);
      document.removeEventListener("touchend", sync);
      reduced.removeEventListener("change", sync);
    };
  }, [near, file]);

  return (
    <video
      ref={videoRef}
      className={`rd-section-video${decorative ? " is-overlay" : ""}${started ? " is-started" : ""}`}
      src={near ? `${file}.mp4` : undefined}
      poster={near && !decorative ? `${file}.webp` : undefined}
      muted
      loop
      playsInline
      preload={reducedMotion ? "none" : "auto"}
      aria-hidden={decorative || undefined}
      aria-label={decorative ? undefined : label}
      onPlaying={() => setStarted(true)}
      onEmptied={() => setStarted(false)}
    />
  );
}
