// ============================================================================
// CÁPSULAS ROBÓTICAS
// A folha capsules.webp tem 6 desenhos. Cada prêmio ativo do servidor recebe um
// desenho pela ordem em que aparece na lista pública (1º prêmio = 1º desenho...).
// Com mais de 6 prêmios os desenhos se repetem. O percentual sempre vem do servidor.
// ============================================================================

// Centro e tamanho de cada desenho na folha (px da imagem original).
const CELLS = [
  { x: 265, y: 266, size: 424 },
  { x: 768, y: 266, size: 424 },
  { x: 1271, y: 266, size: 424 },
  { x: 265, y: 766, size: 438 },
  { x: 768, y: 766, size: 438 },
  { x: 1271, y: 766, size: 438 },
];

export const CAPSULE_KINDS = CELLS.length;

// Desenho usado por um prêmio (pela posição dele na lista do servidor).
export function capsuleKind(prizes, prizeId) {
  const index = (prizes || []).findIndex((prize) => prize.id === prizeId);
  return Math.max(0, index) % CAPSULE_KINDS;
}

// Desenha uma cápsula recortada em círculo, girada pelo ângulo informado.
export function drawCapsule(context, image, kind, x, y, radius, angle = 0) {
  if (!image) return;
  const cell = CELLS[((kind % CAPSULE_KINDS) + CAPSULE_KINDS) % CAPSULE_KINDS];
  context.save();
  context.translate(x, y);
  context.rotate(angle);
  context.beginPath();
  context.arc(0, 0, radius, 0, Math.PI * 2);
  context.clip();
  context.drawImage(image, cell.x - cell.size / 2, cell.y - cell.size / 2, cell.size, cell.size, -radius, -radius, radius * 2, radius * 2);
  context.restore();
}
