"use client";

import React, { useState } from "react";
import { useSitePreferences } from "../../context/site-preferences";
import { LazyClawGame } from "./LazyClawGame";

// Só para a página de teste /loja/minigame (desenvolvimento).
export function ClawGamePreview() {
  const { language } = useSitePreferences();
  const [open, setOpen] = useState(true);
  return (
    <section style={{ minHeight: "70vh", display: "grid", placeItems: "center", gap: "1rem", padding: "8rem 1.25rem 4rem" }}>
      <p>Página de teste do minijogo (não aparece em produção).</p>
      <button type="button" className="cg-button cg-button-primary" onClick={() => setOpen(true)} style={{ "--cg-accent": "#22d3ee", "--cg-accent-ink": "#04212a" }}>
        Comprar (teste)
      </button>
      <LazyClawGame open={open} onClose={() => setOpen(false)} onContinue={() => setOpen(false)} language={language} />
    </section>
  );
}
