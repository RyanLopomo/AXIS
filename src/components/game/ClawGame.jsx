"use client";

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import { X } from "lucide-react";
import { lastOriginElement, openOriginBox, originBox } from "./openOrigin";
import { loadArcadeImages } from "./arcade/assets";
import { capsuleKind } from "./arcade/capsules";
import { CapsuleIcon } from "./arcade/CapsuleIcon";
import { createArcade } from "./arcade/engine";
import { createSound } from "./arcade/sound";

// ============================================================================
// MINIJOGO "PEGUE E GANHE" (popup do botão "Comprar" e do botão "Jogada grátis")
// ----------------------------------------------------------------------------
// Visual e física portados do protótipo AXIS_Arcade_V6 (src/components/game/arcade).
// Regra: o prêmio é sorteado pelo servidor (POST /api/game). O navegador não envia
// nenhum valor; a animação apenas leva a garra até uma cápsula do prêmio sorteado.
// Uma jogada grátis por aparelho. Fechar no meio da animação não perde o prêmio:
// ao reabrir, GET /api/game devolve o prêmio pendente e ele é mostrado direto.
// Estilos: src/claw-game.css. Carregado sob demanda por LazyClawGame.jsx.
// ============================================================================

const REQUEST_TIMEOUT = 15000; // ms até considerar a jogada sem resposta

const TEXT = {
  "pt-BR": {
    cabinet: "Pegue e ganhe",
    titleTop: "Uma jogada.",
    titleBottom: "Um prêmio.",
    intro: "Mova a garra e capture uma cápsula para revelar seu desconto. Toda jogada ganha.",
    prizes: "Prêmios possíveis",
    noPrizes: "Os prêmios aparecem aqui quando o jogo estiver ativo.",
    loading: "Carregando a máquina…",
    machine: "Máquina de garra AXIS",
    canvas: "Máquina interativa com cápsulas robóticas",
    joystick: "Arraste para mover a garra",
    grab: "Pegar prêmio",
    hint: "Arraste o joystick ou use as setas do teclado. Pressione Espaço para pegar.",
    soundOn: "Som: ligado",
    soundOff: "Som: desligado",
    drawing: "Sorteando seu prêmio…",
    dropping: "A garra está descendo…",
    grabbed: "Cápsula capturada!",
    revealing: "Revelando seu prêmio…",
    won: "Você conseguiu!",
    off: (percent) => `${percent}% de desconto`,
    detail: (label, days) => `${label} · válido por ${days} dias depois do resgate.`,
    wonStatus: (percent) => `Você ganhou ${percent}% de desconto.`,
    demo: "Demonstração local: nenhum desconto real é gerado.",
    claim: "Entrar com Google para resgatar",
    save: "Guardar desconto na minha conta",
    saved: "Desconto guardado na sua conta. Ele é aplicado na compra.",
    savedAlready: "Sua conta já tem um prêmio do minijogo.",
    savedExpired: "O prazo para resgatar este prêmio terminou.",
    saveFailed: "Não foi possível guardar o desconto. Tente novamente.",
    claimPending: "Resgate com Google em configuração.",
    already: "Você já usou sua jogada grátis.",
    unavailable: "Jogo indisponível no momento.",
    offline: "Sem conexão com o servidor. Verifique a internet e tente de novo.",
    loadFailed: "Não foi possível carregar a máquina. Verifique a internet e abra o jogo de novo.",
    skip: "Pular e continuar",
    continue: "Continuar para a compra",
    close: "Fechar jogo",
  },
  en: {
    cabinet: "Grab and win",
    titleTop: "One play.",
    titleBottom: "One prize.",
    intro: "Move the claw and grab a capsule to reveal your discount. Every play wins.",
    prizes: "Possible prizes",
    noPrizes: "Prizes show here when the game is active.",
    loading: "Loading the machine…",
    machine: "AXIS claw machine",
    canvas: "Interactive machine with robotic capsules",
    joystick: "Drag to move the claw",
    grab: "Grab prize",
    hint: "Drag the joystick or use the arrow keys. Press Space to grab.",
    soundOn: "Sound: on",
    soundOff: "Sound: off",
    drawing: "Drawing your prize…",
    dropping: "The claw is going down…",
    grabbed: "Capsule grabbed!",
    revealing: "Revealing your prize…",
    won: "You got it!",
    off: (percent) => `${percent}% off`,
    detail: (label, days) => `${label} · valid for ${days} days after you claim it.`,
    wonStatus: (percent) => `You won ${percent}% off.`,
    demo: "Local demonstration: no real discount is created.",
    claim: "Sign in with Google to claim",
    save: "Save discount to my account",
    saved: "Discount saved to your account. It is applied at checkout.",
    savedAlready: "Your account already has a game prize.",
    savedExpired: "The time to claim this prize has ended.",
    saveFailed: "Could not save the discount. Please try again.",
    claimPending: "Google sign-in is being set up.",
    already: "You have already used your free play.",
    unavailable: "Game unavailable right now.",
    offline: "No connection to the server. Check your internet and try again.",
    loadFailed: "Could not load the machine. Check your internet and open the game again.",
    skip: "Skip and continue",
    continue: "Continue to purchase",
    close: "Close game",
  },
};

const json = { "content-type": "application/json" };

async function fetchState() {
  const response = await fetch("/api/game", { credentials: "same-origin", cache: "no-store" });
  if (!response.ok) throw new Error("state");
  return response.json();
}

// continueLabel: texto do botão final (padrão: "Continuar para a compra").
// Estado "longe" da janela: centro sobre o botão de origem e tamanho perto do dele.
// Sem origem, fica um pouco abaixo e menor, no próprio lugar.
function travel(dialog, box, opacity) {
  if (!box) return { x: 0, y: 24, scale: 0.94, opacity: 0 };
  // Mede a janela sem o transform atual (ela pode estar no meio de uma animação).
  const rect = dialog.getBoundingClientRect();
  const current = { x: Number(gsap.getProperty(dialog, "x")) || 0, y: Number(gsap.getProperty(dialog, "y")) || 0, scale: Number(gsap.getProperty(dialog, "scale")) || 1 };
  const width = rect.width / current.scale;
  const height = rect.height / current.scale;
  const scale = Math.min(0.5, Math.max(0.06, Math.max(box.width / width, box.height / height)));
  return {
    x: box.x - (rect.left + rect.width / 2 - current.x),
    y: box.y - (rect.top + rect.height / 2 - current.y),
    scale,
    opacity,
  };
}

// Só posição e tamanho (a opacidade tem tween próprio, mais curto).
function placement(target) {
  const movement = { ...target };
  delete movement.opacity;
  return movement;
}

export function ClawGame({ open, onClose, onContinue, language = "pt-BR", continueLabel }) {
  const text = TEXT[language] || TEXT["pt-BR"];
  const dialogRef = useRef(null);
  const canvasRef = useRef(null);
  const rewardRef = useRef(null);
  const engineRef = useRef(null);
  const soundRef = useRef(null);
  const phaseRef = useRef("loading");
  const busyRef = useRef(false);
  const aliveRef = useRef(true);
  const [state, setState] = useState(null); // resposta de GET /api/game
  const [images, setImages] = useState(null);
  const [phase, setPhase] = useState("loading"); // loading | aim | busy | win | error
  const [message, setMessage] = useState("");
  const [result, setResult] = useState(null);
  const [soundOn, setSoundOn] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const changePhase = useCallback((next) => {
    phaseRef.current = next;
    setPhase(next);
  }, []);

  const showWin = useCallback((outcome) => {
    busyRef.current = false;
    setResult(outcome);
    changePhase("win");
    setMessage(text.wonStatus(outcome.prize.percent));
  }, [changePhase, text]);

  // --------------------------------------------------------------------------
  // ABRIR E FECHAR COM CAMINHO VISÍVEL
  // A janela nasce do botão clicado e cresce até o centro; ao fechar, encolhe de
  // volta para ele. Sem botão de origem (ex.: página de teste), cresce do centro.
  // EDITAR AQUI: durações e curvas.
  // --------------------------------------------------------------------------
  const backdropRef = useRef(null);
  const originRef = useRef(null);
  const closingRef = useRef(false);
  const motionRef = useRef(null);

  useLayoutEffect(() => {
    if (!open) return undefined;
    const dialog = dialogRef.current;
    const backdrop = backdropRef.current;
    if (!dialog || !backdrop) return undefined;
    closingRef.current = false;
    const box = openOriginBox(4000);
    originRef.current = box ? lastOriginElement() : null;
    const timeline = gsap.timeline();
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      timeline.fromTo([backdrop, dialog], { opacity: 0 }, { opacity: 1, duration: 0.15, clearProps: "opacity" });
    } else {
      timeline
        .fromTo(backdrop, { opacity: 0 }, { opacity: 1, duration: 0.7, ease: "sine.out", clearProps: "opacity" }, 0)
        .fromTo(dialog, placement(travel(dialog, box, 0)), { x: 0, y: 0, scale: 1, duration: 0.9, ease: "expo.inOut", clearProps: "transform" }, 0)
        .fromTo(dialog, { opacity: 0 }, { opacity: 1, duration: 0.35, ease: "sine.out", clearProps: "opacity" }, 0);
    }
    motionRef.current = timeline;
    return () => {
      timeline.kill();
      gsap.set([dialog, backdrop], { clearProps: "transform,opacity" });
    };
  }, [open]);

  const animateOut = useCallback((after, toOrigin) => {
    if (closingRef.current) return;
    closingRef.current = true;
    const dialog = dialogRef.current;
    const backdrop = backdropRef.current;
    if (!dialog || !backdrop || window.matchMedia("(prefers-reduced-motion: reduce)").matches) { after(); return; }
    motionRef.current?.kill();
    const box = toOrigin ? originBox(originRef.current) : null;
    const target = box ? travel(dialog, box, 0) : { y: 18, scale: 0.96, opacity: 0 };
    const { opacity, ...movement } = target;
    motionRef.current = gsap.timeline({ onComplete: after })
      .to(dialog, { ...movement, duration: box ? 0.7 : 0.4, ease: box ? "expo.inOut" : "sine.inOut" }, 0)
      .to(dialog, { opacity, duration: box ? 0.3 : 0.4, ease: "sine.in" }, box ? 0.4 : 0)
      .to(backdrop, { opacity: 0, duration: box ? 0.6 : 0.4, ease: "sine.inOut" }, box ? 0.1 : 0);
  }, []);

  useEffect(() => () => motionRef.current?.kill(), []);

  const close = useCallback(() => animateOut(onClose, true), [animateOut, onClose]);
  const leave = useCallback(() => animateOut(onContinue, false), [animateOut, onContinue]);

  // Ao abrir: estado do jogo e imagens ao mesmo tempo.
  useEffect(() => {
    if (!open) return undefined;
    aliveRef.current = true;
    soundRef.current = createSound();
    Promise.allSettled([fetchState(), loadArcadeImages()]).then(([stateResult, imageResult]) => {
      if (!aliveRef.current) return;
      const data = stateResult.status === "fulfilled" ? stateResult.value : null;
      if (data) setState(data);
      if (imageResult.status === "fulfilled") setImages(imageResult.value);
      if (data?.pending?.prize) { showWin(data.pending); return; }
      if (imageResult.status !== "fulfilled") { changePhase("error"); setMessage(text.loadFailed); return; }
      if (!data) { changePhase("error"); setMessage(text.unavailable); return; }
      if (data.played) { changePhase("error"); setMessage(text.already); return; }
      if (!data.enabled || !data.prizes?.length) { changePhase("error"); setMessage(text.unavailable); return; }
      changePhase("aim");
      setMessage(text.hint);
    });
    return () => {
      aliveRef.current = false;
      soundRef.current?.close();
      soundRef.current = null;
    };
  }, [open, changePhase, showWin, text]);

  // Cria a máquina quando as imagens e os prêmios chegam; destrói ao fechar.
  const kinds = Math.max(1, state?.prizes?.length || 0);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!open || !images || !canvas) return undefined;
    const engine = createArcade(canvas, {
      images,
      kinds,
      title: text.cabinet,
      reduce: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
      sound: soundRef.current,
      onGrab: () => { if (aliveRef.current) setMessage(text.grabbed); },
      onRelease: () => { if (aliveRef.current) setMessage(text.revealing); },
    });
    engine.setAiming(phaseRef.current === "aim");
    engineRef.current = engine;
    return () => {
      engine.destroy();
      if (engineRef.current === engine) engineRef.current = null;
    };
  }, [open, images, kinds, text]);

  useEffect(() => {
    if (phase === "aim") engineRef.current?.resume();
    else if (phase !== "busy") engineRef.current?.setAiming(false);
  }, [phase]);

  // Uma jogada. Nada é enviado além da própria requisição; o servidor decide tudo.
  const play = useCallback(async () => {
    const engine = engineRef.current;
    if (phaseRef.current !== "aim" || busyRef.current || !engine) return;
    busyRef.current = true;
    changePhase("busy");
    setMessage(text.drawing);
    engine.setAiming(false);
    engine.press();

    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT);
    let response = null;
    let data = {};
    try {
      response = await fetch("/api/game", { method: "POST", credentials: "same-origin", headers: json, body: "{}", signal: controller.signal });
      data = await response.json().catch(() => ({}));
    } catch {
      response = null;
    } finally {
      window.clearTimeout(timer);
    }
    if (!aliveRef.current) return;

    if (response?.ok && data?.result === "win" && data.prize && Number.isFinite(data.prize.percent)) {
      setMessage(text.dropping);
      await engine.capture(capsuleKind(state?.prizes, data.prize.id), data.prize.color);
      if (aliveRef.current) showWin(data);
      return;
    }

    // Já jogou: a resposta anterior pode ter se perdido. Se houver prêmio pendente, mostra.
    if (response?.status === 409) {
      const fresh = await fetchState().catch(() => null);
      if (!aliveRef.current) return;
      if (fresh) setState(fresh);
      if (fresh?.pending?.prize) { showWin(fresh.pending); return; }
      busyRef.current = false;
      changePhase("error");
      setMessage(data?.error || text.already);
      return;
    }

    busyRef.current = false;
    // Sem resposta (internet caiu ou tempo esgotado): pode tentar de novo.
    if (!response) {
      changePhase("aim");
      setMessage(text.offline);
      return;
    }
    changePhase("error");
    setMessage(data?.error || text.unavailable);
  }, [changePhase, showWin, state, text]);

  // Ações atuais lidas pelo teclado sem refazer o efeito abaixo (refazer devolveria o
  // foco para a página atrás do popup no meio da jogada).
  const actionsRef = useRef({ close, play });
  useEffect(() => { actionsRef.current = { close, play }; }, [close, play]);

  // Avisa o botão flutuante (GameLauncher) que um popup do jogo fechou, para ele
  // reler o estado (já jogou / prêmio pendente) mesmo se o jogo abriu em outro lugar.
  useEffect(() => () => window.dispatchEvent(new Event("axis:game-closed")), []);

  // Teclado no popup: ← → miram, Espaço pega, Esc fecha, Tab fica dentro do popup.
  useEffect(() => {
    if (!open) return undefined;
    const previous = document.activeElement;
    const dialog = dialogRef.current;
    dialog?.focus();
    const typing = (target) => target instanceof HTMLElement && (target.matches("button, a, input, textarea, select") || target.isContentEditable);
    const onKeyDown = (event) => {
      if (event.key === "Escape") { event.preventDefault(); actionsRef.current.close(); return; }
      if ((event.key === "ArrowLeft" || event.key === "ArrowRight") && phaseRef.current === "aim") {
        event.preventDefault();
        engineRef.current?.setDirection(event.key === "ArrowLeft" ? -1 : 1);
        return;
      }
      if (event.code === "Space" && !event.repeat && !typing(event.target) && phaseRef.current === "aim") {
        event.preventDefault();
        actionsRef.current.play();
        return;
      }
      if (event.key !== "Tab" || !dialog) return;
      const items = [...dialog.querySelectorAll("button:not([disabled]), a[href]")];
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && (document.activeElement === first || document.activeElement === dialog)) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    const onKeyUp = (event) => { if (event.key.startsWith("Arrow")) engineRef.current?.setDirection(0); };
    const onBlur = () => engineRef.current?.setDirection(0);
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
      document.body.style.overflow = overflow;
      if (previous instanceof HTMLElement) previous.focus();
    };
  }, [open]);

  // Revelação do prêmio: entra com mola e recebe o foco.
  useEffect(() => {
    if (phase !== "win" || !rewardRef.current) return undefined;
    const node = rewardRef.current;
    node.querySelector("button")?.focus();
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;
    const tween = gsap.fromTo(node, { scale: 0.6, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.7, ease: "back.out(1.7)" });
    const sound = soundRef.current;
    sound?.note(523, 0.16);
    sound?.note(659, 0.16, "sine", 0.1);
    sound?.note(784, 0.3, "sine", 0.2);
    return () => tween.kill();
  }, [phase]);

  // Joystick da máquina: a mão "pega" a alavanca. O cursor some enquanto segura e o
  // arrasto inclina a alavanca (quanto mais longe do ponto inicial, mais rápido a garra anda).
  const JOYSTICK_REACH = 70; // px de arrasto para inclinar tudo
  const grip = (event, on) => {
    const stage = event.currentTarget.closest(".cg-stage");
    if (on) stage?.setAttribute("data-grip", "");
    else stage?.removeAttribute("data-grip");
    engineRef.current?.setHand(on);
  };
  const steer = (event) => {
    const start = Number(event.currentTarget.dataset.startX);
    const tilt = Math.max(-1, Math.min(1, (event.clientX - start) / JOYSTICK_REACH));
    engineRef.current?.setDirection(Math.abs(tilt) < 0.12 ? 0 : tilt); // zona morta no centro
  };
  const release = (event) => {
    engineRef.current?.setDirection(0);
    grip(event, false);
  };
  const joystick = {
    onPointerDown: (event) => {
      if (phaseRef.current !== "aim") return;
      event.preventDefault();
      event.currentTarget.setPointerCapture?.(event.pointerId);
      event.currentTarget.dataset.startX = String(event.clientX);
      grip(event, true);
    },
    onPointerMove: (event) => { if (event.currentTarget.hasPointerCapture?.(event.pointerId)) steer(event); },
    onPointerUp: release,
    onPointerCancel: release,
    onLostPointerCapture: release,
  };

  const toggleSound = () => {
    const next = !soundOn;
    soundRef.current?.setEnabled(next);
    setSoundOn(Boolean(soundRef.current?.enabled));
    if (next) soundRef.current?.note(660);
  };

  // Cliente já conectado: guarda o prêmio direto na conta.
  const savePrize = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const response = await fetch("/api/game/claim", { method: "POST", credentials: "same-origin", headers: json, body: "{}" });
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

  if (!open) return null;

  const prizes = state?.prizes || [];
  const aiming = phase === "aim";
  const prize = result?.prize;
  const wonKind = prize ? capsuleKind(prizes, prize.id) : 0;

  return (
    <div ref={backdropRef} className="cg-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) close(); }}>
      <div ref={dialogRef} className="cg-dialog" role="dialog" aria-modal="true" aria-labelledby="cg-title" aria-describedby="cg-intro" tabIndex={-1}>
        <button type="button" className="cg-close" onClick={close} aria-label={text.close}><X size={20} /></button>

        <div className="cg-arcade">
          <section className="cg-stage" aria-label={text.machine}>
            <canvas ref={canvasRef} className="cg-canvas" role="img" aria-label={text.canvas} />
            <button type="button" className="cg-hit cg-hit-joystick" aria-label={text.joystick} disabled={!aiming} {...joystick} />
            <button type="button" className="cg-hit cg-hit-grab" aria-label={text.grab} disabled={!aiming} onClick={play} />
            {!images && <p className="cg-stage-note">{phase === "error" ? message : text.loading}</p>}

            {phase === "win" && prize && (
              <div className="cg-reward" ref={rewardRef} role="group" aria-labelledby="cg-reward-title">
                <CapsuleIcon image={images?.capsules} kind={wonKind} resolution={180} className="cg-reward-art" />
                <h3 id="cg-reward-title">{text.won}</h3>
                <strong>{text.off(prize.percent)}</strong>
                <p>{text.detail(prize.label, result.validDays)}</p>
                {result.demo && <p className="cg-demo">{text.demo}</p>}
                <div className="cg-reward-actions">
                  {!result.demo && !saved && (
                    state?.customer
                      ? <button type="button" className="cg-button cg-button-primary" onClick={savePrize} disabled={saving}>{text.save}</button>
                      : state?.login
                        ? <button type="button" className="cg-button cg-button-primary" onClick={signIn}>{text.claim}</button>
                        : <span className="cg-note">{text.claimPending}</span>
                  )}
                  <button type="button" className="cg-button" onClick={leave}>{continueLabel || text.continue}</button>
                </div>
              </div>
            )}
          </section>

          <aside className="cg-panel">
            <header className="cg-panel-head">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className="cg-logo" src="/logo-axis-mark.webp" alt="" width="43" height="43" />
              <span className="cg-name">AXIS</span>
              <button type="button" className="cg-sound" aria-pressed={soundOn} onClick={toggleSound}>{soundOn ? text.soundOn : text.soundOff}</button>
            </header>

            <div className="cg-card">
              <h2 id="cg-title" className="cg-title">{text.titleTop}<br />{text.titleBottom}</h2>
              <p id="cg-intro" className="cg-intro">{text.intro}</p>

              <section className="cg-prizes" aria-labelledby="cg-prizes-title">
                <h3 id="cg-prizes-title">{text.prizes}</h3>
                {prizes.length ? (
                  <ul className="cg-grid">
                    {prizes.map((item, index) => (
                      <li key={item.id} className={`cg-chip${prize?.id === item.id ? " is-won" : ""}`}>
                        <CapsuleIcon image={images?.capsules} kind={index} resolution={64} className="cg-chip-art" />
                        <span>{item.percent}%</span>
                      </li>
                    ))}
                  </ul>
                ) : <p className="cg-small">{state ? text.noPrizes : text.loading}</p>}
              </section>

              <div className="cg-controls">
                <button type="button" className="cg-control cg-control-grab" disabled={!aiming} onClick={play}>{text.grab}</button>
              </div>

              <p className="cg-status" role="status" aria-live="polite">{message}</p>
              {state?.demo && <p className="cg-small">{text.demo}</p>}
              {phase !== "win" && (
                phase === "error"
                  ? <button type="button" className="cg-button" onClick={leave}>{continueLabel || text.continue}</button>
                  : <button type="button" className="cg-link" onClick={leave}>{continueLabel || text.skip}</button>
              )}
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
