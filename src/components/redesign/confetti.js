// Confete leve, sem dependências: uma explosão a partir de um elemento (ex.: o botão clicado).
// Desenha em um <canvas> temporário por cima da página e se remove sozinho (~1,6 s).
// Não roda com "reduzir movimento".
const COLORS = ["#22d3ee", "#67e8f9", "#f5f5f7", "#0e7490", "#fbbf24", "#a5f3fc"];

export function burstConfetti(origin) {
  if (typeof window === "undefined") return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const canvas = document.createElement("canvas");
  canvas.className = "rd-confetti";
  canvas.setAttribute("aria-hidden", "true");
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = window.innerWidth * ratio;
  canvas.height = window.innerHeight * ratio;
  document.body.appendChild(canvas);
  const context = canvas.getContext("2d");
  if (!context) {
    canvas.remove();
    return;
  }
  context.scale(ratio, ratio);

  const box = origin?.getBoundingClientRect?.();
  const startX = box ? box.left + box.width / 2 : window.innerWidth / 2;
  const startY = box ? box.top + box.height / 2 : window.innerHeight / 2;

  const pieces = Array.from({ length: 110 }, () => {
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.1;
    const speed = 7 + Math.random() * 9;
    return {
      x: startX,
      y: startY,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      size: 5 + Math.random() * 6,
      ratio: 0.4 + Math.random() * 0.6,
      rotation: Math.random() * Math.PI,
      spin: (Math.random() - 0.5) * 0.35,
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
    };
  });

  const duration = 1600;
  const start = performance.now();
  function frame(now) {
    const elapsed = now - start;
    context.clearRect(0, 0, window.innerWidth, window.innerHeight);
    const fade = Math.max(0, 1 - elapsed / duration);
    for (const piece of pieces) {
      piece.vx *= 0.985;
      piece.vy = piece.vy * 0.985 + 0.32;
      piece.x += piece.vx;
      piece.y += piece.vy;
      piece.rotation += piece.spin;
      context.save();
      context.globalAlpha = fade;
      context.translate(piece.x, piece.y);
      context.rotate(piece.rotation);
      context.scale(1, Math.cos(piece.rotation * 2));
      context.fillStyle = piece.color;
      context.fillRect(-piece.size / 2, -(piece.size * piece.ratio) / 2, piece.size, piece.size * piece.ratio);
      context.restore();
    }
    if (elapsed < duration) requestAnimationFrame(frame);
    else canvas.remove();
  }
  requestAnimationFrame(frame);
}
