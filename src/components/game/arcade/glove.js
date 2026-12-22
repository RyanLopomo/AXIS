// ============================================================================
// LUVA 3D QUE SEGURA O JOYSTICK (redesenhada a partir da referência aprovada)
// Desenhada em coordenadas de uma imagem 1250x1250 e escalada para a bola.
// Cores puxadas da máquina: sombras azuis, punho ciano e brilho ciano na borda,
// para a luva parecer parte do mesmo desenho do gabinete.
// ============================================================================

// Centro do "C" da luva (onde fica a bola) e o raio dessa abertura.
const GLOVE_GRIP = { x: 420, y: 520, radius: 125 };

// EDITAR AQUI: tamanho da luva em relação à bola (maior = luva menor).
const GLOVE_SCALE = 230;

// EDITAR AQUI: cores da luva.
const COLORS = {
  light: "#f6faff",
  mid: "#cfdcf5",
  deep: "#6f8fd0",
  fold: "rgba(70,100,185,.38)",
  inner: "rgba(55,85,170,.55)",
  rim: "rgba(124,244,255,.75)",
  stitch: "#a9c2ec",
  stitchLight: "#d3e1f8",
  cuffTop: "#7cf4ff",
  cuffBottom: "#1693c6",
  cuffDeepTop: "#4fdcf5",
  cuffDeepBottom: "#0e6f9f",
  hole: ["#0a2f5c", "#2a87bd"],
  shadow: "rgba(2,12,48,.55)",
};

function gloveBody(c) {
  c.beginPath();
  c.moveTo(250, 330); // ponta do indicador
  c.bezierCurveTo(250, 255, 330, 215, 420, 205);
  c.bezierCurveTo(470, 165, 560, 135, 650, 138);
  c.bezierCurveTo(740, 140, 820, 200, 870, 300);
  c.bezierCurveTo(930, 420, 975, 600, 1010, 760);
  c.bezierCurveTo(1025, 830, 1035, 870, 1040, 900);
  c.lineTo(640, 1000);
  c.bezierCurveTo(560, 900, 470, 830, 360, 790);
  c.bezierCurveTo(270, 760, 205, 720, 205, 660);
  c.bezierCurveTo(205, 600, 265, 585, 330, 600);
  c.bezierCurveTo(400, 615, 450, 640, 500, 640);
  c.bezierCurveTo(560, 640, 585, 580, 575, 520);
  c.bezierCurveTo(565, 455, 520, 425, 470, 420);
  c.bezierCurveTo(430, 430, 420, 405, 395, 400);
  c.bezierCurveTo(350, 400, 320, 420, 290, 410);
  c.bezierCurveTo(260, 400, 250, 370, 250, 330);
  c.closePath();
}

export function drawGlove3D(c) {
  c.save();
  c.lineJoin = "round";
  c.lineCap = "round";
  // Corpo com volume: luz no alto à esquerda, sombra azul embaixo à direita.
  gloveBody(c);
  const body = c.createLinearGradient(330, 180, 900, 950);
  body.addColorStop(0, COLORS.light);
  body.addColorStop(0.5, COLORS.mid);
  body.addColorStop(1, COLORS.deep);
  c.fillStyle = body;
  c.shadowColor = COLORS.shadow;
  c.shadowBlur = 36;
  c.shadowOffsetY = 30;
  c.fill();
  c.shadowColor = "transparent";

  c.save();
  gloveBody(c);
  c.clip();
  // Brilho suave no dorso e no polegar.
  let glow = c.createRadialGradient(560, 260, 10, 560, 260, 260);
  glow.addColorStop(0, "rgba(255,255,255,.95)");
  glow.addColorStop(1, "rgba(255,255,255,0)");
  c.fillStyle = glow; c.fillRect(250, 100, 700, 500);
  glow = c.createRadialGradient(300, 660, 5, 300, 660, 120);
  glow.addColorStop(0, "rgba(255,255,255,.9)");
  glow.addColorStop(1, "rgba(255,255,255,0)");
  c.fillStyle = glow; c.fillRect(180, 540, 260, 240);
  // Sombra interna do "C", onde a bola encosta.
  const inner = c.createRadialGradient(GLOVE_GRIP.x, GLOVE_GRIP.y, 90, GLOVE_GRIP.x, GLOVE_GRIP.y, 210);
  inner.addColorStop(0, COLORS.inner);
  inner.addColorStop(1, "rgba(55,85,170,0)");
  c.fillStyle = inner; c.fillRect(200, 300, 450, 450);
  // Dobras dos dedos e do polegar.
  c.strokeStyle = COLORS.fold;
  c.lineWidth = 9;
  c.beginPath(); c.moveTo(330, 405); c.bezierCurveTo(380, 330, 450, 300, 520, 300); c.stroke();
  c.lineWidth = 7;
  c.beginPath(); c.moveTo(500, 215); c.bezierCurveTo(560, 240, 620, 300, 660, 380); c.stroke();
  c.beginPath(); c.moveTo(640, 175); c.bezierCurveTo(700, 220, 740, 300, 770, 400); c.stroke();
  c.lineWidth = 8;
  c.beginPath(); c.moveTo(420, 640); c.bezierCurveTo(470, 690, 520, 760, 560, 860); c.stroke();
  // Reflexo ciano da máquina na borda direita.
  gloveBody(c);
  const rim = c.createLinearGradient(700, 0, 1040, 0);
  rim.addColorStop(0, "rgba(124,244,255,0)");
  rim.addColorStop(1, COLORS.rim);
  c.strokeStyle = rim;
  c.lineWidth = 34;
  c.stroke();
  c.restore();

  // Três costuras nas costas da mão.
  const slots = [[745, 545, 760, 700], [830, 535, 860, 700], [905, 530, 940, 690]];
  for (const [x0, y0, x1, y1] of slots) {
    c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1);
    c.strokeStyle = COLORS.stitch; c.lineWidth = 34; c.stroke();
    c.strokeStyle = COLORS.stitchLight; c.lineWidth = 22; c.stroke();
    c.beginPath(); c.moveTo(x0 + 3, y0 + 6); c.lineTo(x1 + 3, y1 - 4);
    c.strokeStyle = "rgba(255,255,255,.8)"; c.lineWidth = 5; c.stroke();
  }

  // Punho ciano com dobra dupla e abertura.
  const band = (cx, cy, rx, ry, rot, top, bottom) => {
    c.save(); c.translate(cx, cy); c.rotate(rot);
    c.beginPath(); c.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    const g = c.createLinearGradient(0, -ry, 0, ry);
    g.addColorStop(0, top); g.addColorStop(1, bottom);
    c.fillStyle = g;
    c.shadowColor = "rgba(2,20,70,.4)"; c.shadowBlur = 16; c.shadowOffsetY = 8;
    c.fill();
    c.restore();
  };
  band(850, 935, 215, 70, -0.2, COLORS.cuffTop, COLORS.cuffBottom);
  band(870, 1000, 230, 78, -0.2, COLORS.cuffDeepTop, COLORS.cuffDeepBottom);
  c.save(); c.translate(880, 1030); c.rotate(-0.2);
  c.beginPath(); c.ellipse(0, 0, 175, 48, 0, 0, Math.PI * 2);
  const hole = c.createLinearGradient(0, -48, 0, 48);
  hole.addColorStop(0, COLORS.hole[0]); hole.addColorStop(1, COLORS.hole[1]);
  c.fillStyle = hole; c.fill();
  c.restore();
  c.restore();
}

// Desenha a luva segurando uma bola de raio r centrada na origem.
export function drawGloveOnKnob(c, r) {
  const s = r / GLOVE_SCALE;
  c.save();
  c.scale(-s, s); // espelhada na horizontal: o punho fica à esquerda e os dedos abraçam a bola pela direita
  c.translate(-GLOVE_GRIP.x, -GLOVE_GRIP.y);
  drawGlove3D(c);
  c.restore();
}
