"use client";

import React, { useEffect, useRef } from "react";
import { drawCapsule } from "./capsules";

// Cápsula desenhada em um canvas pequeno (lista de prêmios e revelação).
// resolution: tamanho máximo em px CSS; o tamanho visível vem do CSS.
export function CapsuleIcon({ image, kind, resolution = 64, className }) {
  const ref = useRef(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || !image) return;
    const size = Math.round(resolution * Math.min(2, window.devicePixelRatio || 1));
    canvas.width = size;
    canvas.height = size;
    const context = canvas.getContext("2d");
    context.clearRect(0, 0, size, size);
    drawCapsule(context, image, kind, size / 2, size / 2, size / 2 - 2);
  }, [image, kind, resolution]);

  return <canvas ref={ref} className={className} aria-hidden="true" />;
}
