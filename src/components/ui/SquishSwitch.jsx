"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { animate, motion, useMotionValue, useReducedMotion, useSpring, useTransform, useVelocity } from "framer-motion";

// ============================================================================
// SWITCH "SQUISH" (idioma e modo claro/escuro da navbar)
// Adaptado do Squish Switch do React Bits (github.com/DavidHDev/react-bits,
// src/content/Micro/SquishSwitch). A bolinha estica na direção do movimento,
// incha ao apertar e pode ser arrastada. Usa framer-motion, já instalado no site.
// Os dois lados do trilho mostram as opções (ex.: PT | EN); a bolinha cobre a
// opção ativa e mostra o mesmo conteúdo, em destaque.
// Estilos: .squish-* em src/index.css.
// ============================================================================

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

// EDITAR AQUI: molas e limites do efeito.
const FLOW_SPRING = { stiffness: 220, damping: 34, mass: 0.7 };
const SWELL_SPRING = { stiffness: 300, damping: 28, mass: 0.7 };
const MOVE_SPRING = { type: "spring", stiffness: 190, damping: 25, mass: 0.9, restDelta: 0.001, restSpeed: 0.01 };
const MAX_STRETCH = 0.4;
const STRETCH_SPEED = 600;
const STRETCH = 0.24;
const PRESS_SCALE = 1.06;
const HOVER_SCALE = 1.03;
const TAP_SLOP = { fine: 4, coarse: 8 };

export function SquishSwitch({ checked, onChange, offContent, onContent, label, width = 72, height = 36, className = "" }) {
  const reduce = useReducedMotion();
  const inset = 3;
  const thumb = height - inset * 2;
  const min = inset;
  const max = width - inset - thumb;
  const mid = (min + max) / 2;

  const [dragging, setDragging] = useState(false);
  const trackRef = useRef(null);
  const grip = useRef(null);
  const onRef = useRef(checked);
  const skipClick = useRef(false);
  const id = useId();

  useEffect(() => { onRef.current = checked; }, [checked]);

  const x = useMotionValue(checked ? max : min);
  const flow = useSpring(useVelocity(x), FLOW_SPRING);
  const swell = useSpring(1, SWELL_SPRING);
  const gain = reduce ? 0 : STRETCH;
  const stretchOf = (velocity) => 1 + Math.min(MAX_STRETCH, Math.abs(velocity) / STRETCH_SPEED) * gain;
  const scaleX = useTransform([flow, swell], ([velocity, size]) => stretchOf(velocity) * size);
  const scaleY = useTransform([flow, swell], ([velocity, size]) => size / stretchOf(velocity));

  const commit = (next) => {
    if (next === onRef.current) return;
    onRef.current = next;
    onChange?.(next);
  };

  // Bolinha vai até o lado escolhido com mola (ou pula, com movimento reduzido).
  useEffect(() => {
    if (dragging) return undefined;
    const target = checked ? max : min;
    if (reduce) { x.jump(target); return undefined; }
    const controls = animate(x, target, MOVE_SPRING);
    return () => controls.stop();
  }, [checked, dragging, min, max, reduce, x]);

  const localX = (clientX) => {
    const element = trackRef.current;
    if (!element) return 0;
    const rect = element.getBoundingClientRect();
    const scale = rect.width / (element.offsetWidth || rect.width) || 1;
    return (clientX - rect.left) / scale;
  };

  const down = (event) => {
    if (grip.current || event.button !== 0) return;
    skipClick.current = false;
    grip.current = {
      id: event.pointerId,
      grab: localX(event.clientX) - x.get(),
      moved: false,
      startX: event.clientX,
      onAtPress: onRef.current,
      slop: event.pointerType === "touch" ? TAP_SLOP.coarse : TAP_SLOP.fine,
    };
    try { event.currentTarget.setPointerCapture(event.pointerId); } catch { /* Sem captura: clique simples continua funcionando. */ }
    if (!reduce) swell.set(PRESS_SCALE);
    setDragging(true);
  };

  const move = (event) => {
    const current = grip.current;
    if (!current || current.id !== event.pointerId) return;
    if (!current.moved && Math.abs(event.clientX - current.startX) > current.slop) current.moved = true;
    if (!current.moved) return;
    const next = clamp(localX(event.clientX) - current.grab, min, max);
    x.set(next);
    commit(next > mid);
  };

  const up = (event, cancelled) => {
    const current = grip.current;
    if (!current || current.id !== event.pointerId) return;
    grip.current = null;
    try { event.currentTarget.releasePointerCapture(event.pointerId); } catch { /* Já liberado. */ }
    // Toque/clique sem arrastar: quem alterna é o evento click (no celular ele chega
    // depois deste pointerup, às vezes em outra tarefa). Arrasto ou cancelamento já
    // decidiram o estado: o click seguinte é ignorado (o próximo pointerdown limpa).
    if (cancelled) commit(current.onAtPress);
    skipClick.current = cancelled || current.moved;
    swell.set(!reduce && trackRef.current?.matches(":hover") ? HOVER_SCALE : 1);
    setDragging(false);
  };

  // Clique, toque ou teclado (Enter/Espaço chegam como clique sem ponteiro).
  const click = () => {
    if (skipClick.current) { skipClick.current = false; return; }
    commit(!onRef.current);
  };

  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className={`squish-switch ${className}`}
      data-on={checked ? "" : undefined}
      data-held={dragging ? "" : undefined}
      style={{ "--ss-w": `${width}px`, "--ss-h": `${height}px`, "--ss-inset": `${inset}px`, "--ss-thumb": `${thumb}px` }}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={(event) => up(event, false)}
      onPointerCancel={(event) => up(event, true)}
      onLostPointerCapture={(event) => up(event, true)}
      onPointerEnter={(event) => { if (event.pointerType === "mouse" && !reduce) swell.set(HOVER_SCALE); }}
      onPointerLeave={() => swell.set(1)}
      onKeyDown={(event) => {
        if (event.key === "Escape" && grip.current) up({ pointerId: grip.current.id, currentTarget: event.currentTarget }, true);
        else if (event.key === "Enter" || event.key === " ") skipClick.current = false;
      }}
      onClick={click}
    >
      <span ref={trackRef} className="squish-switch__track" aria-hidden="true">
        <span className="squish-switch__side" style={{ left: min, width: thumb }}>{offContent}</span>
        <span className="squish-switch__side" style={{ left: max, width: thumb }}>{onContent}</span>
        <motion.span className="squish-switch__thumb" style={{ x, scaleX, scaleY }}>
          {checked ? onContent : offContent}
        </motion.span>
      </span>
    </button>
  );
}
