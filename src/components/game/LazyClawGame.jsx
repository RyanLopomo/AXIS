"use client";

import dynamic from "next/dynamic";
import { installOriginTracker } from "./openOrigin";

// O código do minijogo (motor, GSAP e imagens) só é baixado quando o popup abre.
const ClawGame = dynamic(() => import("./ClawGame").then((module) => module.ClawGame), { ssr: false });

// Lembra o botão clicado, para a janela do jogo nascer dele (ver openOrigin.js).
installOriginTracker();

export function LazyClawGame(props) {
  return props.open ? <ClawGame {...props} /> : null;
}
