"use client";

import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { translations } from "../../data/translations";
import { useSitePreferences } from "../../context/site-preferences";

// ============================================================================
// ABERTURA + EXPANSÃO AO ROLAR (inspirado em React Bits "Scroll Expand")
// ----------------------------------------------------------------------------
// 1. Ao abrir o site aparece a abertura do site no ar: logo, "AXIS" e as
//    palavras sendo digitadas, depois "Tudo só depende de você.".
// 2. Ao rolar, uma moldura arredondada nasce no centro e cresce até a tela
//    inteira, mostrando o Hero; a abertura se afasta (aumenta e some).
// 3. Terminada a expansão, a página segue normalmente com todo o resto.
// Com "reduzir movimento" a abertura animada é pulada: o Hero aparece primeiro
// (decidido só por CSS e no efeito, para o HTML do servidor e do navegador ser igual).
// Estilos: src/intro-float.css (bloco "EDITAR AQUI: ABERTURA").
// ============================================================================

// EDITAR AQUI: valores da expansão.
const SCROLL_DISTANCE = 0.7; // quanto rolar (em alturas de tela) até a moldura ocupar a tela toda (menor = mais rápido)
const START_WIDTH = 0.4; // largura inicial da moldura (0.4 = 40% da tela)
const START_HEIGHT = 0.45; // altura inicial da moldura (0.45 = 45% da tela)
const START_RADIUS = 28; // arredondamento inicial, em px
const MEDIA_ZOOM = 1.25; // o Hero começa ampliado (1.25 = 125%) e volta a 100%
const SMOOTHING = 0.14; // suavidade do acompanhamento da rolagem, em segundos (0 = imediato)
const SPLASH_FADE = 0.4; // a abertura termina de sumir em 40% da expansão

const TYPE_DELAY = 1350; // espera antes de começar a digitar (ms)
const TYPE_SPEED = 38; // tempo por letra (ms)
const SECOND_DELAY = 700; // pausa antes de "Tudo só depende de você." (ms)

const clamp = (value) => Math.min(1, Math.max(0, value));
const lerp = (from, to, t) => from + (to - from) * t;
const ease = (t) => t * t * (3 - 2 * t);

function Splash() {
  const { language } = useSitePreferences();
  const words = translations[language].hero.words;
  const closingLine = translations[language].hero.closingLine;
  const [typed, setTyped] = useState("");
  const [phase, setPhase] = useState("waiting");
  const firstPhrase = words.join(" • ");

  // Digita as palavras, depois troca pela frase final (igual ao site no ar).
  useEffect(() => {
    const timers = [];
    const later = (callback, delay) => timers.push(window.setTimeout(callback, delay));
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    later(() => {
      if (reduce) {
        setTyped(firstPhrase);
        setPhase("first");
        later(() => setPhase("second"), SECOND_DELAY);
        return;
      }
      setPhase("typing");
      let index = 0;
      const next = () => {
        index += 1;
        setTyped(firstPhrase.slice(0, index));
        if (index < firstPhrase.length) later(next, TYPE_SPEED);
        else {
          setPhase("first");
          later(() => setPhase("second"), SECOND_DELAY);
        }
      };
      next();
    }, reduce ? 600 : TYPE_DELAY);
    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, [firstPhrase]);

  return (
    <MotionConfig reducedMotion="user">
    <div className="ax-intro-splash-inner">
      <motion.div
        initial={{ opacity: 0, y: 64, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 1, ease: "easeOut" }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- logo pequena e fixa, igual ao site no ar */}
        <img src="/logo-axis.png" alt="" className="ax-intro-logo" width="144" height="144" />
      </motion.div>
      <motion.p
        className="ax-intro-brand"
        initial={{ opacity: 0, y: -44 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.65, duration: 0.9, ease: "easeOut" }}
      >
        AXIS
      </motion.p>
      <div className="ax-intro-phrase">
        <span className="sr-only">{firstPhrase}. {closingLine}</span>
        <AnimatePresence initial={false} mode="wait">
          {phase !== "waiting" && (
            <motion.span
              key={phase === "second" ? "second" : "first"}
              initial={{ opacity: 0, y: 5 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              className="ax-intro-phrase-line"
              aria-hidden="true"
            >
              {phase === "second" ? closingLine : typed}
              {phase === "typing" && <span className="ax-intro-caret">|</span>}
            </motion.span>
          )}
        </AnimatePresence>
      </div>
    </div>
    </MotionConfig>
  );
}

export function IntroExpand({ children }) {
  const trackRef = useRef(null);
  const stageRef = useRef(null);
  const splashRef = useRef(null);
  const frameRef = useRef(null);
  const mediaRef = useRef(null);

  function start() {
    const track = trackRef.current;
    const stage = stageRef.current;
    const splash = splashRef.current;
    const frame = frameRef.current;
    const media = mediaRef.current;
    if (!track || !stage || !splash || !frame || !media) return undefined;

    let current = -1;
    let target = 0;
    let frameId = 0;
    let last = 0;

    function readTarget() {
      const screen = window.innerHeight;
      target = clamp(-track.getBoundingClientRect().top / (screen * SCROLL_DISTANCE));
    }

    function paint(progress) {
      const width = stage.clientWidth;
      const screen = window.innerHeight;
      const stageHeight = stage.offsetHeight;
      const e = ease(progress);

      // Moldura: nasce no centro da tela e cresce até cobrir o Hero inteiro.
      if (e >= 0.999) {
        frame.style.clipPath = "none";
        media.style.transform = "";
      } else {
        const w = lerp(START_WIDTH, 1, e) * width;
        const h = lerp(START_HEIGHT, 1, e) * screen;
        const side = (width - w) / 2;
        const top = (screen - h) / 2;
        const bottom = Math.max(0, stageHeight - screen) * (1 - e) + (screen - h) / 2;
        const radius = lerp(START_RADIUS, 0, e);
        frame.style.clipPath = `inset(${top.toFixed(1)}px ${side.toFixed(1)}px ${bottom.toFixed(1)}px ${side.toFixed(1)}px round ${radius.toFixed(1)}px)`;
        media.style.transformOrigin = `50% ${(screen / 2).toFixed(0)}px`;
        media.style.transform = `scale(${lerp(MEDIA_ZOOM, 1, e).toFixed(4)})`;
      }
      // Parada no topo: a moldura fica escondida e só a abertura aparece.
      frame.style.opacity = String(ease(clamp(progress / 0.12)));
      frame.style.pointerEvents = progress < 0.06 ? "none" : "";

      // Abertura: aumenta, desfoca e some enquanto a moldura cresce.
      const fade = clamp(progress / SPLASH_FADE);
      splash.style.opacity = String(1 - fade);
      splash.style.transform = `scale(${(1 + 0.18 * fade).toFixed(4)})`;
      splash.style.filter = fade > 0.01 ? `blur(${(fade * 8).toFixed(1)}px)` : "";
      splash.style.visibility = fade >= 1 ? "hidden" : "";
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

    wake();
    window.addEventListener("scroll", wake, { passive: true });
    window.addEventListener("resize", wake);
    const observer = new ResizeObserver(wake);
    observer.observe(stage);
    return () => {
      window.removeEventListener("scroll", wake);
      window.removeEventListener("resize", wake);
      observer.disconnect();
      if (frameId) window.cancelAnimationFrame(frameId);
      for (const element of [frame, media, splash]) element.removeAttribute("style");
    };
  }

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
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

  return (
    <div ref={trackRef} className="ax-intro" style={{ "--intro-distance": SCROLL_DISTANCE }}>
      <div ref={stageRef} className="ax-intro-stage">
        <div ref={splashRef} className="ax-intro-splash">
          <Splash />
        </div>
        <div ref={frameRef} className="ax-intro-frame">
          <div ref={mediaRef} className="ax-intro-media">
            {children}
          </div>
        </div>
      </div>
      {/* Espaço de rolagem da expansão (o palco fica preso no topo enquanto ele passa). */}
      <div className="ax-intro-spacer" aria-hidden="true" />
    </div>
  );
}
