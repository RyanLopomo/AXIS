"use client";

import { useEffect } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useSitePreferences } from "../../context/site-preferences";

// ============================================================================
// SCROLL FLOAT (inspirado em React Bits "Scroll Float")
// ----------------------------------------------------------------------------
// Títulos: cada letra sobe esticada e assenta no lugar, acompanhando a rolagem.
// Imagens: a moldura sobe levemente esticada e assenta no lugar, do mesmo jeito.
// O efeito segue a rolagem (scrub): rolar para cima desfaz, rolar para baixo refaz.
// Só roda sem "reduzir movimento". Não mexe no zoom, na guia nem na centralização
// (eles medem posições sem transform; aqui só se anima a letra e a moldura).
// ============================================================================

// EDITAR AQUI: títulos (letras).
const TEXT = {
  selector: '.ed-home section:not(#inicio) [data-reveal="words"]',
  yPercent: 120, // de onde cada letra sai (120 = 1,2x a própria altura abaixo)
  stretch: 2.3, // esticada vertical no início (1 = sem esticar)
  squeeze: 0.7, // aperto horizontal no início (1 = sem apertar)
  stagger: 0.06, // atraso entre letras (maior = letras chegam mais espaçadas)
  ease: "back.inOut(2)",
  start: "top bottom-=5%", // começa quando o topo do título entra na tela
  end: "top 30%", // termina quando o topo do título chega a 30% da altura da tela (faixa maior = entrada mais lenta)
  smooth: 1.2, // atraso suave atrás da rolagem, em segundos (0 = colado na rolagem)
};

// EDITAR AQUI: imagens (molduras).
const IMAGE = {
  selector: ".ed-home section:not(#inicio) :is(.rd-photo, .rd-contact-art, .rd-closing-item)",
  yPercent: 28, // de onde a moldura sai (28 = 28% da altura dela abaixo)
  stretch: 1.4, // esticada vertical no início
  squeeze: 0.88, // aperto horizontal no início
  ease: "power2.out",
  start: "top bottom", // começa quando o topo da imagem entra na tela
  end: "top 30%", // termina quando o topo da imagem chega a 30% da altura da tela (faixa maior = entrada mais lenta)
  smooth: 1.2, // atraso suave atrás da rolagem, em segundos
};

gsap.registerPlugin(ScrollTrigger);

export function ScrollFloat() {
  const { language } = useSitePreferences();

  useEffect(() => {
    const media = gsap.matchMedia();
    // Espera o React terminar de trocar os textos (idioma) antes de dividir em letras.
    const frame = window.requestAnimationFrame(() => {
      media.add("(prefers-reduced-motion: no-preference)", () => {
        document.querySelectorAll(TEXT.selector).forEach((title) => {
          const chars = title.querySelectorAll(".rd-char");
          if (!chars.length) return;
          title.setAttribute("data-float", "");
          gsap.fromTo(
            chars,
            { willChange: "opacity, transform", opacity: 0, yPercent: TEXT.yPercent, scaleY: TEXT.stretch, scaleX: TEXT.squeeze, transformOrigin: "50% 0%" },
            {
              opacity: 1,
              yPercent: 0,
              scaleY: 1,
              scaleX: 1,
              stagger: TEXT.stagger,
              ease: TEXT.ease,
              scrollTrigger: { trigger: title, start: TEXT.start, end: TEXT.end, scrub: TEXT.smooth || true },
            },
          );
        });

        const seen = new Set();
        document.querySelectorAll(IMAGE.selector).forEach((image) => {
          // Uma imagem dentro de outra já animada não anima de novo.
          if ([...seen].some((parent) => parent.contains(image))) return;
          seen.add(image);
          gsap.fromTo(
            image,
            { opacity: 0, yPercent: IMAGE.yPercent, scaleY: IMAGE.stretch, scaleX: IMAGE.squeeze, transformOrigin: "50% 0%" },
            {
              opacity: 1,
              yPercent: 0,
              scaleY: 1,
              scaleX: 1,
              ease: IMAGE.ease,
              scrollTrigger: { trigger: image, start: IMAGE.start, end: IMAGE.end, scrub: IMAGE.smooth || true },
            },
          );
        });

        return () => {
          document.querySelectorAll("[data-float]").forEach((title) => title.removeAttribute("data-float"));
        };
      });
      ScrollTrigger.refresh();
    });

    // A abertura muda a altura do topo da página: recalcula as posições quando ela mede de novo.
    const intro = document.querySelector(".ax-intro");
    const observer = intro ? new ResizeObserver(() => ScrollTrigger.refresh()) : null;
    if (intro) observer.observe(intro);

    return () => {
      window.cancelAnimationFrame(frame);
      observer?.disconnect();
      media.revert();
    };
  }, [language]);

  return null;
}
