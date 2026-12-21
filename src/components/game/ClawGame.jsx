"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Gift, X } from "lucide-react";

// ============================================================================
// MINIJOGO DA GARRA (popup aberto pelo botão "Comprar")
// ----------------------------------------------------------------------------
// O jogador move a garra (setas na tela, teclado ← →) e solta (botão ou Espaço).
// O prêmio é decidido pelo servidor (/api/game); aqui só se anima o resultado.
// Uma jogada grátis por pessoa. Com "reduzir movimento", tudo acontece sem animação.
// Estilos: src/claw-game.css
// ============================================================================

// EDITAR AQUI: tempos da animação (ms) e velocidade da garra.
const TIMING = {
  move: 0.06, // quanto a garra anda por quadro ao segurar a seta (% da largura)
  drop: 1100,
  close: 350,
  lift: 1000,
  carry: 900,
  release: 600,
};

// Área útil da garra dentro do vidro (% da largura).
const CLAW_MIN = 12;
const CLAW_MAX = 88;
const CHUTE_X = 12; // saída do prêmio (canto esquerdo)
const BALL = 13; // diâmetro da bolinha (% da largura do vidro)
const GLASS_HEIGHT = 112; // altura do vidro em % da largura
const CLAW_REST = 6; // altura da garra parada (% da largura, a partir do topo)

const COLORS = ["#22d3ee", "#a78bfa", "#f59e0b", "#34d399", "#f472b6", "#60a5fa"];

const TEXT = {
  "pt-BR": {
    title: "Jogada grátis",
    subtitle: "Pegue uma bolinha e ganhe um desconto na compra.",
    prizes: "Prêmios possíveis",
    noPrizes: "Os prêmios aparecem aqui quando o jogo estiver ativo.",
    left: "Mover garra para a esquerda",
    right: "Mover garra para a direita",
    drop: "Soltar",
    dropLabel: "Soltar a garra",
    hint: "Use ← → para mirar e Espaço para soltar.",
    skip: "Pular e continuar",
    close: "Fechar jogo",
    playing: "A garra está descendo…",
    win: (label) => `Você ganhou: ${label}!`,
    winBody: (percent, days) => `${percent}% de desconto nesta compra, válido por ${days} dias depois do resgate.`,
    demo: "Demonstração local: nenhum desconto real é gerado.",
    claim: "Entrar com Google para resgatar",
    save: "Guardar desconto na minha conta",
    saved: "Desconto guardado na sua conta. Ele é aplicado na compra.",
    savedAlready: "Sua conta já tem um prêmio do minijogo.",
    savedExpired: "O prazo para resgatar este prêmio terminou.",
    saveFailed: "Não foi possível guardar o desconto. Tente novamente.",
    claimPending: "Resgate com Google em configuração.",
    miss: "Não foi desta vez.",
    missBody: "A bolinha escapou. Obrigado por jogar!",
    already: "Você já usou sua jogada grátis.",
    unavailable: "Jogo indisponível no momento.",
    continue: "Continuar para a compra",
    loading: "Carregando o jogo…",
  },
  en: {
    title: "Free play",
    subtitle: "Grab a ball and win a discount on your purchase.",
    prizes: "Possible prizes",
    noPrizes: "Prizes show here when the game is active.",
    left: "Move claw left",
    right: "Move claw right",
    drop: "Drop",
    dropLabel: "Drop the claw",
    hint: "Use ← → to aim and Space to drop.",
    skip: "Skip and continue",
    close: "Close game",
    playing: "The claw is going down…",
    win: (label) => `You won: ${label}!`,
    winBody: (percent, days) => `${percent}% off this purchase, valid for ${days} days after you claim it.`,
    demo: "Local demonstration: no real discount is created.",
    claim: "Sign in with Google to claim",
    save: "Save discount to my account",
    saved: "Discount saved to your account. It is applied at checkout.",
    savedAlready: "Your account already has a game prize.",
    savedExpired: "The time to claim this prize has ended.",
    saveFailed: "Could not save the discount. Please try again.",
    claimPending: "Google sign-in is being set up.",
    miss: "Not this time.",
    missBody: "The ball slipped away. Thanks for playing!",
    already: "You have already used your free play.",
    unavailable: "Game unavailable right now.",
    continue: "Continue to purchase",
    loading: "Loading the game…",
  },
};

// Pilha fixa de bolinhas (sem sorteio no navegador: só decoração).
function buildPile() {
  const balls = [];
  const rows = [9, 8, 7, 5];
  rows.forEach((count, row) => {
    for (let column = 0; column < count; column += 1) {
      const x = 30 + column * (BALL - 1) + (row % 2) * (BALL / 2) + ((column * 7 + row * 3) % 3) - 1;
      if (x > 100 - BALL / 2 - 1) continue;
      const y = GLASS_HEIGHT - BALL / 2 - 2 - row * (BALL * 0.82) - ((column + row) % 2) * 1.5;
      balls.push({ id: `${row}-${column}`, x, y, color: COLORS[(row * 5 + column * 3) % COLORS.length] });
    }
  });
  return balls;
}

const wait = (ms) => new Promise((resolve) => window.setTimeout(resolve, ms));

// Anima um valor numérico (sem dependências) com easing suave.
function tween(from, to, duration, onUpdate, reduce) {
  if (reduce || duration <= 0) { onUpdate(to); return Promise.resolve(); }
  return new Promise((resolve) => {
    const start = performance.now();
    const step = (now) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      onUpdate(from + (to - from) * eased);
      if (t < 1) window.requestAnimationFrame(step); else resolve();
    };
    window.requestAnimationFrame(step);
  });
}

export function ClawGame({ open, onClose, onContinue, language = "pt-BR" }) {
  const text = TEXT[language] || TEXT["pt-BR"];
  const dialogRef = useRef(null);
  const glassRef = useRef(null);
  const [state, setState] = useState(null); // resposta de GET /api/game
  const [phase, setPhase] = useState("aim"); // aim | busy | win | miss | error
  const [message, setMessage] = useState("");
  const [result, setResult] = useState(null);
  const [clawX, setClawX] = useState(50);
  const [clawY, setClawY] = useState(CLAW_REST);
  const [closed, setClosed] = useState(false);
  const [held, setHeld] = useState(null); // bolinha presa na garra
  const [falling, setFalling] = useState(null); // bolinha caindo (escapou ou saiu)
  const [pile, setPile] = useState(buildPile);
  const [direction, setDirection] = useState(0);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const clawXRef = useRef(50);
  const reduceRef = useRef(false);

  useEffect(() => { clawXRef.current = clawX; }, [clawX]);

  // Carrega o estado ao abrir.
  useEffect(() => {
    if (!open) return undefined;
    reduceRef.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let cancelled = false;
    fetch("/api/game", { credentials: "same-origin", cache: "no-store" })
      .then((response) => response.json())
      .then((data) => {
        if (cancelled) return;
        setState(data);
        if (data.played) { setPhase("error"); setMessage(text.already); }
        else if (!data.enabled) { setPhase("error"); setMessage(text.unavailable); }
      })
      .catch(() => { if (!cancelled) { setPhase("error"); setMessage(text.unavailable); } });
    return () => { cancelled = true; };
  }, [open, text.already, text.unavailable]);

  // Foco no popup, Esc fecha (fora da jogada) e o Tab fica dentro do popup.
  useEffect(() => {
    if (!open) return undefined;
    const previous = document.activeElement;
    const dialog = dialogRef.current;
    dialog?.querySelector("[data-autofocus]")?.focus();
    const onKey = (event) => {
      if (event.key === "Escape" && phase !== "busy") { event.preventDefault(); onClose(); return; }
      if (event.key !== "Tab" || !dialog) return;
      const items = [...dialog.querySelectorAll("button:not([disabled]), a[href]")];
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      if (previous instanceof HTMLElement) previous.focus();
    };
  }, [open, phase, onClose]);

  // Movimento contínuo enquanto a seta é segurada.
  useEffect(() => {
    if (!direction || phase !== "aim") return undefined;
    let frame = 0;
    let last = performance.now();
    const step = (now) => {
      const delta = Math.min(48, now - last);
      last = now;
      setClawX((x) => Math.min(CLAW_MAX, Math.max(CLAW_MIN, x + direction * TIMING.move * delta)));
      frame = window.requestAnimationFrame(step);
    };
    frame = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(frame);
  }, [direction, phase]);

  const nudge = useCallback((dir) => {
    setClawX((x) => Math.min(CLAW_MAX, Math.max(CLAW_MIN, x + dir * 6)));
  }, []);

  const drop = useCallback(async () => {
    if (phase !== "aim" || !state?.enabled) return;
    setPhase("busy");
    setMessage(text.playing);
    setDirection(0);
    const reduce = reduceRef.current;
    const x = clawXRef.current;
    // O pedido ao servidor corre enquanto a garra desce.
    const request = fetch("/api/game", { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" }, body: "{}" })
      .then(async (response) => ({ ok: response.ok, data: await response.json().catch(() => ({})) }))
      .catch(() => ({ ok: false, data: {} }));

    // Bolinha mais alta embaixo da garra.
    const below = pile.filter((ball) => Math.abs(ball.x - x) < BALL * 0.9);
    const target = below.length ? below.reduce((top, ball) => (ball.y < top.y ? ball : top)) : null;
    const bottom = target ? target.y - BALL * 0.55 : GLASS_HEIGHT - BALL * 1.4;

    await tween(CLAW_REST, bottom, TIMING.drop, setClawY, reduce);
    setClosed(true);
    await wait(reduce ? 0 : TIMING.close);
    const { ok, data } = await request;

    if (!ok || !data.result) {
      setClosed(false);
      await tween(bottom, CLAW_REST, TIMING.lift, setClawY, reduce);
      setPhase("error");
      setMessage(data.error || text.unavailable);
      return;
    }

    const grabbed = target || { id: "loose", x, y: bottom + BALL * 0.55, color: COLORS[0] };
    const prizeColor = data.result === "win" ? data.prize.color : grabbed.color;
    setPile((balls) => balls.filter((ball) => ball.id !== grabbed.id));
    setHeld({ ...grabbed, color: prizeColor });

    if (data.result === "miss") {
      // Sobe um pouco e a bolinha escapa.
      const slip = bottom - (bottom - CLAW_REST) * 0.45;
      await tween(bottom, slip, TIMING.lift * 0.5, setClawY, reduce);
      setHeld(null);
      setFalling({ ...grabbed, from: slip + BALL * 0.55, to: grabbed.y, x });
      setClosed(false);
      await wait(reduce ? 0 : TIMING.release);
      setFalling(null);
      setPile((balls) => [...balls, grabbed]);
      await tween(slip, CLAW_REST, TIMING.lift * 0.5, setClawY, reduce);
      setResult(data);
      setPhase("miss");
      setMessage(`${text.miss} ${text.missBody}`);
      return;
    }

    // Prêmio: sobe, leva até a saída e solta.
    await tween(bottom, CLAW_REST, TIMING.lift, setClawY, reduce);
    await tween(x, CHUTE_X, TIMING.carry, setClawX, reduce);
    setClosed(false);
    setHeld(null);
    setFalling({ ...grabbed, color: prizeColor, from: CLAW_REST + BALL * 0.55, to: GLASS_HEIGHT + BALL, x: CHUTE_X });
    await wait(reduce ? 0 : TIMING.release);
    setFalling(null);
    setResult(data);
    setPhase("win");
    setMessage(`${text.win(data.prize.label)} ${text.winBody(data.prize.percent, data.validDays)}`);
  }, [phase, state, pile, text]);

  // Teclado: ← → miram, Espaço/Enter soltam (quando o foco está no jogo).
  const onMachineKey = (event) => {
    if (phase !== "aim") return;
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      nudge(event.key === "ArrowLeft" ? -1 : 1);
    } else if (event.key === " " || event.key === "Enter") {
      event.preventDefault();
      drop();
    }
  };

  const hold = (dir) => ({
    onPointerDown: (event) => { event.currentTarget.setPointerCapture?.(event.pointerId); setDirection(dir); },
    onPointerUp: () => setDirection(0),
    onPointerCancel: () => setDirection(0),
    onClick: (event) => { if (event.detail === 0) nudge(dir); }, // teclado (Enter/Espaço no botão)
  });

  // Cliente já conectado: guarda o prêmio direto na conta.
  const savePrize = async () => {
    setSaving(true);
    try {
      const response = await fetch("/api/game/claim", { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" }, body: "{}" });
      const data = await response.json().catch(() => ({}));
      const outcome = response.ok ? data.outcome : null;
      setSaved(outcome === "claimed");
      setMessage(outcome === "claimed" ? text.saved : outcome === "already" ? text.savedAlready : outcome === "expired" ? text.savedExpired : (data.error || text.saveFailed));
    } catch {
      setMessage(text.saveFailed);
    } finally {
      setSaving(false);
    }
  };

  // Sem conta conectada: vai ao Google e volta para esta mesma página.
  const signIn = () => {
    window.location.assign(`/api/auth/google/start?next=${encodeURIComponent(window.location.pathname)}`);
  };

  const prizes = state?.prizes || [];
  const finished = phase === "win" || phase === "miss" || phase === "error";
  const style = useMemo(() => ({ "--claw-x": clawX, "--claw-y": clawY }), [clawX, clawY]);

  if (!open) return null;

  return (
    <div className="cg-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && phase !== "busy") onClose(); }}>
      <div ref={dialogRef} className="cg-dialog" role="dialog" aria-modal="true" aria-labelledby="cg-title" aria-describedby="cg-subtitle">
        <header className="cg-head">
          <div>
            <h2 id="cg-title" className="cg-title"><Gift size={20} aria-hidden="true" /> {text.title}</h2>
            <p id="cg-subtitle" className="cg-subtitle">{text.subtitle}</p>
          </div>
          <button type="button" className="cg-icon" onClick={onClose} aria-label={text.close} disabled={phase === "busy"}><X size={20} /></button>
        </header>

        <div className="cg-body">
          <aside className="cg-prizes" aria-labelledby="cg-prizes-title">
            <h3 id="cg-prizes-title">{text.prizes}</h3>
            {prizes.length ? (
              <ul>
                {prizes.map((prize) => (
                  <li key={prize.id}>
                    <span className="cg-mini-ball" style={{ "--ball": prize.color }} aria-hidden="true" />
                    <span>{prize.label}</span>
                    <strong>{prize.percent}%</strong>
                  </li>
                ))}
              </ul>
            ) : <p>{state ? text.noPrizes : text.loading}</p>}
            {state?.demo && <p className="cg-demo">{text.demo}</p>}
          </aside>

          <div className="cg-machine" style={style}>
            <div className="cg-cap" aria-hidden="true">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/logo-axis-mark.webp" alt="" width="40" height="40" />
              <span>AXIS</span>
            </div>
            <div
              ref={glassRef}
              className="cg-glass"
              tabIndex={phase === "aim" ? 0 : -1}
              role="application"
              aria-label={`${text.dropLabel}. ${text.hint}`}
              onKeyDown={onMachineKey}
              data-autofocus=""
            >
              <div className="cg-rail" aria-hidden="true" />
              <div className={`cg-claw${closed ? " is-closed" : ""}`} aria-hidden="true">
                <div className="cg-cable" />
                <div className="cg-head-piece" />
                <div className="cg-arm cg-arm-left" />
                <div className="cg-arm cg-arm-right" />
                {held && <span className="cg-ball cg-ball-held" style={{ "--ball": held.color }} />}
              </div>
              {pile.map((ball) => (
                <span key={ball.id} className="cg-ball" style={{ "--ball": ball.color, "--x": ball.x, "--y": ball.y }} aria-hidden="true" />
              ))}
              {falling && (
                <span
                  className="cg-ball cg-ball-falling"
                  style={{ "--ball": falling.color, "--x": falling.x, "--from": falling.from, "--to": falling.to }}
                  aria-hidden="true"
                />
              )}
              <div className="cg-chute" aria-hidden="true" />
            </div>
            <div className="cg-base">
              <div className="cg-stick" data-direction={direction} aria-hidden="true"><span /></div>
              <div className="cg-arrows">
                <button type="button" className="cg-round" aria-label={text.left} disabled={phase !== "aim"} {...hold(-1)}><ArrowLeft size={20} /></button>
                <button type="button" className="cg-round" aria-label={text.right} disabled={phase !== "aim"} {...hold(1)}><ArrowRight size={20} /></button>
              </div>
              <button type="button" className="cg-drop" onClick={drop} disabled={phase !== "aim" || !state?.enabled} aria-label={text.dropLabel}>
                {text.drop}
              </button>
            </div>
          </div>
        </div>

        {phase === "win" && result?.prize && (
          <div className="cg-prize" aria-hidden="true">
            <span className="cg-prize-ball" style={{ "--ball": result.prize.color }}>{result.prize.percent}%</span>
          </div>
        )}
        <p className="cg-status" role="status" aria-live="polite">{message || (phase === "aim" ? text.hint : "")}</p>

        <footer className="cg-foot">
          {phase === "win" && !result?.demo && !saved && (
            state?.customer
              ? <button type="button" className="cg-button cg-button-primary" onClick={savePrize} disabled={saving}>{text.save}</button>
              : state?.login
                ? <button type="button" className="cg-button cg-button-primary" onClick={signIn}>{text.claim}</button>
                : <span className="cg-note">{text.claimPending}</span>
          )}
          {finished
            ? <button type="button" className="cg-button" onClick={onContinue}>{text.continue}</button>
            : <button type="button" className="cg-link" onClick={onContinue} disabled={phase === "busy"}>{text.skip}</button>}
        </footer>
      </div>
    </div>
  );
}
