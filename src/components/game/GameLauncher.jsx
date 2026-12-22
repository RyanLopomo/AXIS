"use client";

import React, { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Gift } from "lucide-react";
import { LazyClawGame } from "./LazyClawGame";

// ============================================================================
// BOTÃO FLUTUANTE "JOGADA GRÁTIS" (todas as páginas públicas)
// Só aparece quando o jogo está ligado no painel e este aparelho ainda não jogou.
// Abre o mesmo popup do botão "Comprar". Estilos: src/claw-game.css (.cg-fab).
// ============================================================================

// Páginas onde o botão não aparece (painel, compra, recuperação e a página de teste).
const HIDDEN = [/^\/admin/, /^\/compra/, /^\/recuperar/, /^\/loja\/minigame/];

const LABEL = { "pt-BR": { open: "Jogada grátis", back: "Voltar ao site" }, en: { open: "Free play", back: "Back to the site" } };

function useDocumentLanguage() {
  const [language, setLanguage] = useState("pt-BR");
  useEffect(() => {
    const root = document.documentElement;
    const read = () => setLanguage(root.lang === "en" ? "en" : "pt-BR");
    const observer = new MutationObserver(read);
    observer.observe(root, { attributes: true, attributeFilter: ["lang"] });
    const frame = window.requestAnimationFrame(read);
    return () => { observer.disconnect(); window.cancelAnimationFrame(frame); };
  }, []);
  return language;
}

export function GameLauncher() {
  const pathname = usePathname() || "/";
  const language = useDocumentLanguage();
  const [available, setAvailable] = useState(false);
  const [lingering, setLingering] = useState(false); // sumiria, mas está com o foco
  const [open, setOpen] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const buttonRef = useRef(null);
  const hidden = HIDDEN.some((pattern) => pattern.test(pathname));

  // Qualquer popup do jogo que fecha (este ou o do botão "Comprar") pede nova leitura.
  useEffect(() => {
    const onClosed = () => setRefresh((count) => count + 1);
    window.addEventListener("axis:game-closed", onClosed);
    return () => window.removeEventListener("axis:game-closed", onClosed);
  }, []);

  useEffect(() => {
    if (hidden || open) return undefined;
    let cancelled = false;
    const apply = (next) => {
      if (cancelled) return;
      // Se o botão está com o foco, só some quando o foco sair (o foco não cai no <body>).
      if (!next && buttonRef.current && document.activeElement === buttonRef.current) setLingering(true);
      setAvailable(next);
    };
    fetch("/api/game", { credentials: "same-origin", cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      // Mostra se ainda pode jogar ou se há prêmio sorteado e não resgatado neste aparelho.
      .then((data) => apply(Boolean(data?.enabled && (!data.played || data.pending))))
      .catch(() => apply(false));
    return () => { cancelled = true; };
  }, [hidden, open, pathname, refresh]);

  if (hidden) return null;
  const text = LABEL[language];

  return (
    <>
      {/* Continua montado com o jogo aberto, para o foco voltar a ele ao fechar. */}
      {(available || lingering) && (
        <button ref={buttonRef} type="button" className="cg-fab" onClick={() => setOpen(true)} onBlur={() => setLingering(false)}>
          <Gift size={20} aria-hidden="true" />
          <span>{text.open}</span>
        </button>
      )}
      <LazyClawGame
        open={open}
        onClose={() => setOpen(false)}
        onContinue={() => setOpen(false)}
        language={language}
        continueLabel={text.back}
      />
    </>
  );
}
