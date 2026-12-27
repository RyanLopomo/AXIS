"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import { useSitePreferences } from "../context/site-preferences";
import { getRedesignCopy, redesignImages } from "../data/redesignCopy";
import { SectionVideo } from "../components/redesign/SectionVideo";

// Hero editorial: manchete serifada em escala de capa, com a última linha em
// itálico e recuada. Abaixo, texto e chamadas à esquerda. A foto, com legenda,
// preenche o fundo à direita.

const WORD_INTERVAL_MS = 2600;
// Dá duas voltas e para na palavra de repouso: o movimento não fica
// infinito (WCAG 2.2.2) e a manchete termina legível.
const WORD_LOOPS = 2;

function RotatingWord({ words }) {
  const reduceMotion = useReducedMotion();
  const [step, setStep] = useState(0);
  const total = words.length * WORD_LOOPS;

  useEffect(() => {
    if (reduceMotion || words.length < 2 || step >= total) return undefined;
    const timer = window.setTimeout(() => setStep((value) => value + 1), WORD_INTERVAL_MS);
    return () => window.clearTimeout(timer);
  }, [reduceMotion, step, total, words.length]);

  const word = words[step % words.length];

  return (
    <span className="ed-rotator">
      <AnimatePresence mode="wait" initial={false}>
        <motion.em
          key={word}
          initial={{ opacity: 0, y: "0.28em", filter: "blur(10px)" }}
          animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
          exit={{ opacity: 0, y: "-0.22em", filter: "blur(10px)" }}
          transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
        >
          {word}
        </motion.em>
      </AnimatePresence>
    </span>
  );
}

export function Hero() {
  const { language, theme } = useSitePreferences();
  const copy = getRedesignCopy(language).hero;
  const figure = theme === "light" ? redesignImages.heroLight : redesignImages.heroDark;
  const lastLine = copy.lines.length - 1;

  return (
    <section id="inicio" className="rd-hero ed-hero" aria-labelledby="hero-title">
      <div className="rd-container ed-hero-grid">
        <div className="rd-hero-content ed-hero-head">
          {/* O título da página diz o serviço e a cidade; a manchete animada é uma frase de apoio. */}
          <h1 id="hero-title" className="rd-eyebrow ed-rule">{copy.eyebrow}</h1>
          <p className="rd-hero-title">
            <span className="ed-sr">{`${copy.spoken} ${copy.tail} `}</span>
            {copy.lines.map((line, index) => (
              <span key={line} className={index === lastLine ? "ed-indent" : undefined} aria-hidden="true">
                {index === lastLine ? <RotatingWord words={copy.words} /> : line}
              </span>
            ))}
            <span className="rd-hero-tail" aria-hidden="true">{copy.tail}</span>
          </p>
        </div>

        <div className="rd-hero-content ed-hero-foot">
          <p className="rd-hero-text">{copy.text}</p>
          <div className="rd-actions">
            <a href="#contato" className="rd-button rd-button-primary">
              {copy.primary} <ArrowUpRight size={18} aria-hidden="true" />
            </a>
            <a href="#portfolio" className="rd-button rd-button-glass">
              {copy.secondary}
            </a>
          </div>
        </div>
      </div>

      {/* No desktop a foto vira fundo da seção (ver editorial.css); no celular e no tablet
          fica atrás dos botões e desce até a base, sem moldura. */}
      <figure className="ed-figure ed-hero-figure">
        <div className="ed-figure-frame">
          <Image src={figure} alt="" fill priority sizes="(max-width: 899px) 170vw, 74vw" />
          <SectionVideo name="inicio" localized={false} decorative />
        </div>
        <figcaption>{copy.caption}</figcaption>
      </figure>
    </section>
  );
}
