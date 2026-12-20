"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import { usePrefersReducedMotion } from "./usePrefersReducedMotion";

// Moldura de foto que troca de imagem sozinha, com transição suave (crossfade).
// `images`: [{ src, alt }]. `delay` desencontra a troca entre molduras vizinhas.
// Com "reduzir movimento" ativado, mostra só a primeira imagem.
export function RotatingPhoto({ images, className = "", sizes, interval = 5000, delay = 0 }) {
  const reducedMotion = usePrefersReducedMotion();
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (reducedMotion || images.length < 2) return undefined;
    let timer;
    const start = window.setTimeout(() => {
      setIndex((current) => (current + 1) % images.length);
      timer = window.setInterval(() => setIndex((current) => (current + 1) % images.length), interval);
    }, interval + delay);
    return () => {
      window.clearTimeout(start);
      window.clearInterval(timer);
    };
  }, [reducedMotion, images.length, interval, delay]);

  return (
    <figure className={`rd-photo rd-rotating ${className}`} data-reveal="image">
      {images.map((image, i) => (
        <Image
          key={image.src}
          src={image.src}
          alt={i === index ? image.alt : ""}
          aria-hidden={i === index ? undefined : true}
          fill
          sizes={sizes}
          className={i === index ? "is-current" : ""}
          style={image.position ? { objectPosition: image.position } : undefined}
        />
      ))}
    </figure>
  );
}
