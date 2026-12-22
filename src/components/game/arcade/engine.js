import { gsap } from "gsap";
import { drawCapsule } from "./capsules";
import { drawGloveOnKnob } from "./glove";

// ============================================================================
// MOTOR DA MÁQUINA "PEGUE E GANHE" (Canvas 2D + GSAP)
// ----------------------------------------------------------------------------
// Desenha o gabinete, as cápsulas com gravidade e colisão, a garra articulada,
// o joystick e o botão PEGAR. Não decide prêmio: capture(kind) recebe o desenho
// do prêmio que o SERVIDOR já sorteou e só anima a garra até uma cápsula dele.
// Portado do protótipo AXIS_Arcade_V6. Coordenadas em uma tela fixa de 720x960,
// escalada para o tamanho real do canvas.
// ============================================================================

export const ARCADE_SIZE = { width: 720, height: 960 };
const W = ARCADE_SIZE.width;
const H = ARCADE_SIZE.height;
const GLASS = { left: 91, right: 630, top: 213, bottom: 645 }; // área interna do vidro
const REST_Y = 235; // altura da garra parada
const START_X = 360;
const CHUTE_X = 178; // onde a garra solta a cápsula
const EDGE = 65; // limite da garra até a parede do vidro

// EDITAR AQUI: física das cápsulas e velocidade da garra.
const PHYSICS = {
  gravity: 1000,
  step: 1 / 120, // passo fixo da simulação (s)
  wallBounce: 0.45,
  floorBounce: 0.19,
  floorFriction: 0.84,
  floorSpin: 0.9,
  air: 0.998,
  spinAir: 0.997,
  impulse: 0.57,
  passes: 4, // iterações de colisão por passo
  restSpeed: 6, // abaixo disso (px/s) a cápsula é considerada parada
};
const CLAW_SPEED = 250; // px/s com a alavanca toda inclinada
const STICK_TILT = 0.38; // inclinação máxima da alavanca (rad)
const CAPSULES = 21;

function roundRect(context, x, y, width, height, radius) {
  context.beginPath();
  if (context.roundRect) { context.roundRect(x, y, width, height, radius); return; }
  // Navegadores antigos (iOS 15): desenha os cantos à mão.
  const r = Math.min(radius, width / 2, height / 2);
  context.moveTo(x + r, y);
  context.arcTo(x + width, y, x + width, y + height, r);
  context.arcTo(x + width, y + height, x, y + height, r);
  context.arcTo(x, y + height, x, y, r);
  context.arcTo(x, y, x + width, y, r);
  context.closePath();
}

const clampClaw = (x) => Math.max(GLASS.left + EDGE, Math.min(GLASS.right - EDGE, x));

/**
 * Cria a máquina dentro de um <canvas>.
 * @param {HTMLCanvasElement} canvas
 * @param {{ images: Record<string, HTMLImageElement>, kinds: number, title: string, reduce: boolean, sound: ReturnType<import("./sound").createSound>, onGrab?: () => void, onRelease?: () => void }} options
 */
export function createArcade(canvas, { images, kinds, title, reduce, sound, onGrab, onRelease }) {
  const context = canvas.getContext("2d");
  const rig = { x: START_X, y: REST_Y, grip: 0, press: 0, stick: 0 };
  const motion = reduce ? 0.045 : 1; // com "reduzir movimento" a animação fica quase instantânea
  let balls = [];
  let sparks = [];
  let direction = 0;
  let aiming = true;
  // Mão do jogador: grip vai de 0 (longe, invisível) a 1 (segurando a bola).
  const hand = { grip: 0 };
  let handTween = null;
  let held = null;
  let timeline = null;
  let frame = 0;
  let last = 0;
  let accumulator = 0;
  let dirty = true;
  let destroyed = false;
  let settleCapture = null; // resolve da captura em andamento

  function resize() {
    // Tamanho de layout (sem transform): a janela abre com escala animada e o
    // getBoundingClientRect mediria o canvas ainda pequeno.
    const box = { width: canvas.clientWidth, height: canvas.clientHeight };
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.max(1, Math.round(box.width * ratio));
    canvas.height = Math.max(1, Math.round(box.height * ratio));
    // Mudar o tamanho apaga o canvas: redesenha na hora (ex.: girar o celular),
    // sem esperar o próximo quadro, que o navegador pode atrasar.
    if (balls.length && !destroyed) draw();
    else dirty = true;
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();

  // Cápsulas decorativas: só desenhos dos prêmios ativos. Posição inicial fixa, sem sorteio.
  function makeBalls() {
    balls = [];
    for (let i = 0; i < CAPSULES; i += 1) {
      const row = Math.floor(i / 7);
      const column = i % 7;
      const radius = 32 + ((i * 13) % 8);
      balls.push({
        x: GLASS.left + 43 + column * 72 + Math.sin(i * 5) * 6,
        y: GLASS.bottom - radius - row * 75 - 18,
        vx: Math.sin(i * 1.7) * 42,
        vy: -((i * 37) % 75),
        r: radius,
        kind: i % Math.max(1, kinds),
        angle: Math.sin(i * 2.3) * 0.25,
        spin: Math.cos(i * 1.1) * 0.32,
        dead: false,
      });
    }
  }

  // Um passo da simulação. Devolve true se alguma cápsula ainda se move.
  function physics(dt) {
    let moving = false;
    for (const b of balls) {
      if (b.dead) continue;
      b.vy += PHYSICS.gravity * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.angle += b.spin * dt;
      const left = GLASS.left + b.r;
      const right = GLASS.right - b.r;
      if (b.x < left) { b.x = left; b.vx = Math.abs(b.vx) * PHYSICS.wallBounce; }
      if (b.x > right) { b.x = right; b.vx = -Math.abs(b.vx) * PHYSICS.wallBounce; }
      if (b.y + b.r > GLASS.bottom) {
        b.y = GLASS.bottom - b.r;
        b.vy = -Math.abs(b.vy) * PHYSICS.floorBounce;
        b.vx *= PHYSICS.floorFriction;
        b.spin *= PHYSICS.floorSpin;
      }
      b.vx *= PHYSICS.air;
      b.spin *= PHYSICS.spinAir;
    }
    for (let pass = 0; pass < PHYSICS.passes; pass += 1) {
      for (let i = 0; i < balls.length; i += 1) {
        for (let j = i + 1; j < balls.length; j += 1) {
          const a = balls[i];
          const b = balls[j];
          if (a.dead || b.dead) continue;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const distance = Math.hypot(dx, dy) || 0.001;
          const min = a.r + b.r;
          if (distance >= min) continue;
          const nx = dx / distance;
          const ny = dy / distance;
          const overlap = (min - distance) * 0.5;
          a.x -= nx * overlap; a.y -= ny * overlap;
          b.x += nx * overlap; b.y += ny * overlap;
          const closing = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
          if (closing < 0) {
            const impulse = -closing * PHYSICS.impulse;
            a.vx -= nx * impulse; a.vy -= ny * impulse;
            b.vx += nx * impulse; b.vy += ny * impulse;
          }
        }
      }
    }
    for (const b of balls) {
      if (!b.dead && Math.hypot(b.vx, b.vy) > PHYSICS.restSpeed) { moving = true; break; }
    }
    return moving;
  }

  function burst(x, y, count, color) {
    if (reduce) return;
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 70 + Math.random() * 190;
      sparks.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: 0.6 + Math.random() * 0.5, max: 1.1, r: 2 + Math.random() * 4, color: i % 3 === 0 ? "#fff" : color });
    }
  }

  function glow(x, y, radius, color) {
    const gradient = context.createRadialGradient(x, y, 0, x, y, radius);
    gradient.addColorStop(0, color);
    gradient.addColorStop(1, "transparent");
    context.fillStyle = gradient;
    context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }

  function drawCabinet() {
    context.drawImage(images.cabinet, 0, 0, W, H);
    context.save();
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.shadowColor = "#00114a";
    context.shadowOffsetY = 4;
    context.shadowBlur = 5;
    context.fillStyle = "#d2faff";
    context.font = "900 24px system-ui, sans-serif";
    context.fillText("AXIS", 360, 94);
    context.font = "900 36px system-ui, sans-serif";
    context.fillStyle = "#fff";
    context.fillText(title, 360, 130);
    context.restore();
  }

  // Garra: corpo fixo e duas garras que giram (grip 0 = aberta, 1 = fechada).
  function drawClaw() {
    const image = images.claw;
    const { x, y } = rig;
    const width = 710;
    const height = 700;
    const cut = 350;
    const scale = 117 / width;
    context.save();
    context.strokeStyle = "#b9c6db";
    context.lineWidth = 7;
    context.beginPath(); context.moveTo(x, GLASS.top); context.lineTo(x, y + 3); context.stroke();
    context.strokeStyle = "#405171";
    context.lineWidth = 2;
    context.beginPath(); context.moveTo(x - 2, GLASS.top); context.lineTo(x - 2, y + 3); context.stroke();
    context.translate(x, y);
    context.shadowColor = "#06122e96";
    context.shadowBlur = 8;
    context.shadowOffsetY = 4;
    if (held) drawCapsule(context, images.capsules, held.kind, 0, 91, held.r, held.angle * 0.3);
    context.shadowBlur = 0;
    context.shadowOffsetY = 0;
    context.drawImage(image, 0, 0, width, cut, (-width * scale) / 2, 0, width * scale, cut * scale);
    context.save();
    context.translate(-31, cut * scale);
    context.rotate(-rig.grip * 0.31);
    context.drawImage(image, 0, cut, cut, height - cut, (-width * scale) / 2 + 31, 0, cut * scale, (height - cut) * scale);
    context.restore();
    context.save();
    context.translate(29, cut * scale);
    context.rotate(rig.grip * 0.31);
    context.drawImage(image, cut, cut, width - cut, height - cut, (-width * scale) / 2 + cut * scale - 29, 0, (width - cut) * scale, (height - cut) * scale);
    context.restore();
    context.restore();
  }

  // Luva segurando a bola do joystick. Acompanha a posição da bola, mas gira só um
  // pouco com a alavanca (a mão não "deita" junto quando o joystick inclina).
  // EDITAR AQUI: animação de pegar e soltar.
  const HAND_TURN = 0.35; // fração do giro da alavanca aplicada à luva
  const HAND = {
    from: { x: -26, y: -34 }, // de onde a luva chega (px da máquina, relativo à bola)
    scaleFrom: 0.82, // tamanho ao chegar/sair
    grab: 0.48, // s para pegar
    release: 0.32, // s para soltar
  };
  function drawHand() {
    const p = hand.grip;
    if (p <= 0.001) return;
    const angle = rig.stick * STICK_TILT;
    const away = 1 - Math.min(1, p);
    context.save();
    context.globalAlpha = Math.min(1, p * 1.8);
    context.translate(200 + Math.sin(angle) * 66 + HAND.from.x * away, 730 - Math.cos(angle) * 66 + HAND.from.y * away);
    context.rotate(angle * HAND_TURN - away * 0.25);
    const scale = HAND.scaleFrom + (1 - HAND.scaleFrom) * p; // passa um pouco de 1 no aperto (mola)
    context.scale(scale, scale);
    drawGloveOnKnob(context, 29);
    context.restore();
  }
  function moveHand(on) {
    handTween?.kill();
    const target = on && aiming ? 1 : 0;
    if (reduce) { hand.grip = target; dirty = true; return; }
    handTween = gsap.to(hand, target
      ? { grip: 1, duration: HAND.grab, ease: "back.out(1.3)" }
      : { grip: 0, duration: HAND.release, ease: "sine.inOut" });
  }

  // Joystick, botão vermelho e a plaquinha PEGAR no painel frontal.
  function drawControls() {
    context.save();
    context.translate(200, 730);
    context.rotate(rig.stick * STICK_TILT);
    const shaft = context.createLinearGradient(-8, 0, 8, 0);
    shaft.addColorStop(0, "#628ea9");
    shaft.addColorStop(0.46, "#ecfbff");
    shaft.addColorStop(1, "#476982");
    context.fillStyle = shaft;
    roundRect(context, -8, -52, 16, 55, 6);
    context.fill();
    context.shadowColor = "#0006";
    context.shadowBlur = 5;
    context.shadowOffsetY = 4;
    const knob = context.createRadialGradient(-11, -77, 3, 0, -67, 32);
    knob.addColorStop(0, "#ffb6a8");
    knob.addColorStop(0.35, "#ff5d57");
    knob.addColorStop(1, "#b71d38");
    context.fillStyle = knob;
    context.beginPath(); context.arc(0, -66, 29, 0, Math.PI * 2); context.fill();
    context.restore();
    drawHand();

    context.drawImage(images.button, 0, 0, 717, 582, 407, 663 + rig.press * 6, 155, 126);

    const px = 408;
    const py = 809;
    const pw = 154;
    const ph = 47;
    context.save();
    context.shadowColor = "rgba(0,12,60,.65)";
    context.shadowOffsetY = 4;
    context.shadowBlur = 5;
    roundRect(context, px, py, pw, ph, 9);
    const plate = context.createLinearGradient(0, py, 0, py + ph);
    plate.addColorStop(0, "#3b91bc");
    plate.addColorStop(0.13, "#163b92");
    plate.addColorStop(0.77, "#09235f");
    plate.addColorStop(1, "#102e82");
    context.fillStyle = plate;
    context.fill();
    context.shadowBlur = 0;
    context.shadowOffsetY = 0;
    context.strokeStyle = "#75d8f7";
    context.lineWidth = 1.7;
    context.stroke();
    context.fillStyle = "#c3edf5";
    for (const cx of [px + 10, px + pw - 10]) { context.beginPath(); context.arc(cx, py + ph / 2, 2.2, 0, Math.PI * 2); context.fill(); }
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.font = "900 23px system-ui, sans-serif";
    context.fillStyle = "#fff";
    context.shadowColor = "#041a4e";
    context.shadowOffsetY = 2;
    context.fillText("PEGAR", px + pw / 2, py + ph / 2 + 1);
    context.restore();
  }

  function draw() {
    context.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    context.clearRect(0, 0, W, H);
    drawCabinet();
    context.save();
    roundRect(context, GLASS.left, GLASS.top, GLASS.right - GLASS.left, GLASS.bottom - GLASS.top + 12, 20);
    context.clip();
    glow(rig.x, GLASS.top + 180, 180, "rgba(62,180,255,.14)");
    if (aiming) {
      context.strokeStyle = "#7beaff35";
      context.lineWidth = 1.8;
      context.setLineDash([5, 10]);
      context.beginPath(); context.moveTo(rig.x, rig.y + 110); context.lineTo(rig.x, GLASS.bottom - 15); context.stroke();
      context.setLineDash([]);
    }
    for (const b of [...balls].sort((a, c) => a.y - c.y)) {
      if (b.dead) continue;
      context.shadowColor = "#06132a70";
      context.shadowBlur = 8;
      context.shadowOffsetY = 5;
      drawCapsule(context, images.capsules, b.kind, b.x, b.y, b.r, b.angle);
      context.shadowBlur = 0;
      context.shadowOffsetY = 0;
    }
    drawClaw();
    for (const p of sparks) {
      context.globalAlpha = Math.min(1, p.life / p.max);
      context.fillStyle = p.color;
      context.beginPath(); context.arc(p.x, p.y, p.r, 0, Math.PI * 2); context.fill();
    }
    context.globalAlpha = 1;
    const glass = context.createLinearGradient(GLASS.left, 0, GLASS.right, 0);
    glass.addColorStop(0, "#d2fbff26");
    glass.addColorStop(0.055, "#a1f5ff08");
    glass.addColorStop(0.16, "transparent");
    glass.addColorStop(0.86, "transparent");
    glass.addColorStop(1, "#d1faff20");
    context.fillStyle = glass;
    context.fillRect(GLASS.left, GLASS.top, GLASS.right - GLASS.left, GLASS.bottom - GLASS.top);
    context.restore();
    drawControls();
  }

  // Laço de quadros. Só redesenha quando algo mudou; para ao destruir.
  function loop(time) {
    if (destroyed) return;
    const dt = Math.min(0.05, (time - last) / 1000 || 0.016);
    last = time;
    let changed = dirty;
    if (!reduce) {
      accumulator += dt;
      while (accumulator >= PHYSICS.step) {
        if (physics(PHYSICS.step)) changed = true;
        accumulator -= PHYSICS.step;
      }
      for (const p of sparks) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 300 * dt; p.life -= dt; }
      if (sparks.length) { sparks = sparks.filter((p) => p.life > 0); changed = true; }
    }
    if (aiming && direction) { rig.x = clampClaw(rig.x + direction * CLAW_SPEED * dt); changed = true; }
    const stickDelta = ((aiming ? direction : 0) - rig.stick) * 0.17;
    if (Math.abs(stickDelta) > 0.0005) { rig.stick += stickDelta; changed = true; }
    if (timeline?.isActive() || handTween?.isActive()) changed = true;
    if (changed) { draw(); dirty = false; }
    frame = window.requestAnimationFrame(loop);
  }

  makeBalls();
  if (reduce) for (let i = 0; i < 600; i += 1) physics(PHYSICS.step); // já começa assentado
  frame = window.requestAnimationFrame(loop);

  return {
    // -1 a 1: com o joystick é analógico (mais inclinado = garra mais rápida).
    setDirection(next) { direction = aiming ? Math.max(-1, Math.min(1, Number(next) || 0)) : 0; },
    setHand(next) { moveHand(Boolean(next)); },
    nudge(step) { if (aiming) { rig.x = clampClaw(rig.x + step * 6); dirty = true; } },
    setAiming(next) { aiming = Boolean(next); if (!aiming) { direction = 0; moveHand(false); } dirty = true; },
    // Aperto do botão vermelho (antes da resposta do servidor).
    press() {
      sound?.note(440, 0.12, "triangle");
      gsap.timeline().to(rig, { press: 1, duration: 0.1 * motion }).to(rig, { press: 0, duration: 0.15 * motion });
    },
    // Anima a captura de uma cápsula do desenho do prêmio sorteado pelo servidor.
    capture(kind, color = "#7aeeff") {
      aiming = false;
      direction = 0;
      const live = balls.filter((b) => !b.dead);
      const score = (b) => Math.abs(b.x - rig.x) + b.y * 0.2;
      const pool = live.filter((b) => b.kind === kind);
      const target = (pool.length ? pool : live).reduce((best, b) => (!best || score(b) < score(best) ? b : best), null);
      if (!target) return Promise.resolve();
      target.kind = kind; // garante que a cápsula levada é a do prêmio do servidor
      return new Promise((resolve) => {
        settleCapture = resolve;
        timeline = gsap.timeline({ defaults: { ease: "power2.inOut" }, onComplete: () => { settleCapture = null; resolve(); } })
          .to(rig, { x: clampClaw(target.x), duration: 0.42 * motion })
          .to(rig, { y: () => Math.max(250, target.y - 92), duration: 0.85 * motion })
          .to(rig, {
            grip: 1,
            duration: 0.27 * motion,
            onComplete() {
              target.dead = true;
              held = target;
              burst(rig.x, rig.y + 90, 14, color);
              sound?.note(740, 0.15, "triangle");
              for (const b of balls) {
                const dx = b.x - target.x;
                const dy = b.y - target.y;
                if (!b.dead && Math.hypot(dx, dy) < 130) { b.vx += dx * 0.9; b.vy -= 65; }
              }
              onGrab?.();
            },
          })
          .to(rig, { y: REST_Y, duration: 0.85 * motion, ease: "back.out(1.1)" })
          .to(rig, { x: CHUTE_X, duration: 0.7 * motion })
          .to(rig, {
            grip: 0,
            duration: 0.28 * motion,
            onComplete() {
              held = null;
              burst(CHUTE_X, 330, 45, color);
              onRelease?.();
            },
          })
          .to({}, { duration: 0.45 * motion });
      });
    },
    // Volta a mirar (ex.: falha de internet antes do sorteio).
    resume() { aiming = true; dirty = true; },
    destroy() {
      destroyed = true;
      // Quem espera a captura não fica pendurado se o motor sumir no meio.
      settleCapture?.();
      settleCapture = null;
      window.cancelAnimationFrame(frame);
      observer.disconnect();
      timeline?.kill();
      handTween?.kill();
      gsap.killTweensOf(rig);
      timeline = null;
      balls = [];
      sparks = [];
      held = null;
    },
  };
}
