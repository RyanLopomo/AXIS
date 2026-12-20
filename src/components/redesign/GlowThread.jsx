"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { useMotionValue, useMotionValueEvent, useScroll, useSpring } from "framer-motion";
import { usePrefersReducedMotion } from "./usePrefersReducedMotion";

// >>> EDITAR AQUI: SCROLL TORTO E LINHA GUIA <<<
// MAX_SHIFT          força do deslize lateral (0.06 = 6% da tela; 0 desliga)
// EDGE               distância mínima até a borda da tela, em px (limita o deslize)
// useSpring(...)     velocidade: stiffness maior = mais rápido; damping maior = menos balanço
// shiftAt()          para que lado e quando desliza (trocar o sinal de set.side inverte o lado)
// buildPath()        desenho da linha: reta no vão foto/texto, curva entre as seções
// Posição dos conjuntos: src/editorial.css, procure "EDITAR AQUI".
//
// Fio luminoso em curva que atravessa as seções.
// A ponta acesa (arredondada) fica sempre na altura do meio da tela: o progresso é
// medido do topo da seção ao meio da tela e convertido na altura correspondente no traçado.
// O trecho aceso é redesenhado a cada rolagem como uma linha que termina exatamente
// nessa altura. (Um tracejado com pathLength não serve aqui: o SVG é esticado de forma
// desigual e o traço com espessura fixa desalinha a ponta nas curvas.)
// Enquanto a ponta passa na altura de uma foto da seção, a foto ganha brilho (.is-lit).
// No desktop o fio é a guia da leitura: passa no vão entre a foto e o texto de cada conjunto.
// Os conjuntos ficam alternados (um à esquerda, outro à direita) e o bloco inteiro (.rd-story)
// desliza para o lado do conjunto que está no meio da tela: a rolagem fica vertical e "torta".
// Deve ficar dentro de um elemento com `position: relative`.
// `path` (opcional): traçado de reserva (celular), em um viewBox de 1000 x 2000, descendo de y=0 até y=2000.
const DEFAULT_PATH = "M 760 0 C 760 180, 400 220, 400 420 S 640 640, 620 820 S 380 1020, 400 1220 S 640 1440, 620 1620 S 520 1880, 560 2000";
const SAMPLES = 800;
// Deslocamento lateral máximo, em fração da largura da tela, e margem mínima até a borda.
const MAX_SHIFT = 1.5;
const EDGE = 24;
// >>> EDITAR AQUI: SEÇÕES QUE CENTRALIZAM NA ROLAGEM <<<
// Ficam na lateral da página e, ao chegar no meio da tela, deslizam até o centro.
// CENTER_SECTIONS  quais seções (pelo id) fazem isso
// CENTER_LEAD      quando chega ao centro: a seção já está centralizada quando o topo dela
//                  entra nesta fração da tela, contando de baixo (0.35 = 35% da tela)
// CENTER_TRAVEL    duração da viagem lateral, em fração da altura da tela (0.6 = 60%; maior = mais suave)
const CENTER_SECTIONS = "#servicos, #contato";
const CENTER_LEAD = 0.35;
const CENTER_TRAVEL = 0.6;
// Abaixo desta largura (celular) o conteúdo não desliza.
const MIN_WIDTH = 900;

// ==================== [ZOOM] INÍCIO DO BLOCO DO ZOOM ====================
// Tudo marcado com [ZOOM] neste arquivo faz parte do zoom das seções.
// Para achar: busque "[ZOOM]" (Ctrl+F). Os 3 valores para testar estão logo abaixo.
// >>> EDITAR AQUI: ZOOM DA SEÇÃO NO MEIO DA TELA <<<
// ZOOM        quanto o conjunto foto + texto cresce no meio da tela (0.25 = 25%; 0 desliga)
// ZOOM_RANGE  a que distância do meio o zoom começa, em fração da altura da tela
//             (0.6 = começa a crescer quando o centro da seção está a 60% da tela do meio)
// Vale só a partir de MIN_WIDTH e fica desligado com "reduzir movimento".
const ZOOM = 0.20; // [ZOOM] tamanho extra no meio da tela (0.25 = +25%)
const ZOOM_RANGE = 0.2; // [ZOOM] distância do meio em que começa a crescer

// ZOOM_SMOOTH quão rápido a escala alcança o valor certo a cada quadro
//             (0.08 = bem suave e lento; 0.2 = mais rápido; 1 = sem suavização)
const ZOOM_SMOOTH = 0.2; // [ZOOM] suavidade da transição (menor = mais macio)

// [ZOOM] Escala desejada de um conjunto pela distância do seu centro até o meio da tela.
function zoomTarget(set) {
  const box = set.getBoundingClientRect(); // [ZOOM] posição do conjunto na tela agora
  const distance = Math.abs(box.top + box.height / 2 - window.innerHeight / 2); // [ZOOM] distância do centro dele ao meio da tela, em px
  const t = Math.max(0, 1 - distance / (window.innerHeight * ZOOM_RANGE)); // [ZOOM] 0 = longe do meio, 1 = exatamente no meio
  const wanted = zoomCurve(t); // [ZOOM] tamanho pela curva abaixo (1 = normal)
  // [ZOOM] Limite: nunca passa da borda da tela (cresce só até onde cabe, a partir do lado fixo).
  const right = set.offsetParent ? set.offsetParent.clientWidth - set.offsetLeft - set.offsetWidth : set.offsetLeft;
  const room = set.offsetLeft <= right ? window.innerWidth - EDGE - box.left : box.right - EDGE;
  return Math.max(1, Math.min(wanted, room / set.offsetWidth, zoomHeightLimit(set)));
}

// [ZOOM] Curva do zoom: t = 0 longe do meio, t = 1 no meio. Usada também pela linha.
function zoomCurve(t) {
  return 1 + ZOOM * t * t * (3 - 1 * t); // [ZOOM] curva suave (começa e termina devagar)
}

// [ZOOM] Limite de altura: o conjunto ampliado cabe em ZOOM_MAX_HEIGHT da tela.
// Seções altas (como Serviços) quase não crescem; assim nada fica gigante.
const ZOOM_MAX_HEIGHT = 0.85; // [ZOOM] fração da altura da tela (0.85 = 85%)
function zoomHeightLimit(set) {
  // [ZOOM] Também não passa por baixo do menu do topo (o conjunto ampliado fica centrado na tela).
  const menu = document.querySelector("header")?.getBoundingClientRect().bottom || 0;
  const free = Math.min(window.innerHeight * ZOOM_MAX_HEIGHT, window.innerHeight - 2 * (menu + 12));
  return Math.max(1, free / Math.max(1, set.offsetHeight));
}

// [ZOOM] Anima a escala de cada conjunto até o valor desejado, quadro a quadro, sem saltos.
// Para sozinho quando todos chegam ao destino; a rolagem chama de novo.
function createZoom(story) {
  const current = new WeakMap(); // [ZOOM] escala atual de cada conjunto (para continuar de onde parou)
  let frame = 0; // [ZOOM] quadro de animação agendado (0 = parado)
  let enabled = false; // [ZOOM] ligado ou desligado (celular / reduzir movimento)
  let last = 0; // [ZOOM] horário do quadro anterior
  // [ZOOM] quais elementos crescem: Sobre, Proposta e Serviços. O Contato (04) fica fixo, sem zoom.
  const sets = () => story.querySelectorAll(".rd-split-grid");
  const tick = (now) => {
    frame = 0;
    // [ZOOM] Corrige pela duração do quadro: mesma suavidade em telas de 60 e 120 Hz.
    const step = 1 - Math.pow(1 - ZOOM_SMOOTH, Math.min(4, (now - (last || now - 16.7)) / 16.7));
    last = now;
    let moving = false; // [ZOOM] algum conjunto ainda está a caminho do valor certo?
    sets().forEach((set) => {
      const target = zoomTarget(set); // [ZOOM] escala onde ele deve chegar
      const from = current.get(set) ?? 1; // [ZOOM] escala em que ele está agora
      const value = Math.abs(target - from) < 0.0005 ? target : from + (target - from) * step; // [ZOOM] anda um pedaço do caminho (suavização)
      if (value !== target) moving = true;
      current.set(set, value);
      // [ZOOM] Cresce a partir do lado de fora (o mais perto da borda), para não sair da tela.
      // Para crescer a partir do centro, troque a linha do transform-origin por: "50% 50%".
      const right = set.offsetParent ? set.offsetParent.clientWidth - set.offsetLeft - set.offsetWidth : set.offsetLeft;
      set.style.setProperty("transform-origin", `${set.offsetLeft <= right ? "0%" : "100%"} 50%`); // [ZOOM] ponto fixo do crescimento
      set.style.setProperty("transform", `scale(${value.toFixed(4)})`); // [ZOOM] aplica o tamanho na tela
      set.style.setProperty("will-change", "transform"); // [ZOOM] avisa o navegador para animar liso
    });
    if (moving) frame = requestAnimationFrame(tick); // [ZOOM] continua no próximo quadro
    else last = 0; // [ZOOM] todos chegaram: para a animação
  };
  return {
    // [ZOOM] Chamado a cada rolagem e ao redimensionar a janela.
    update(on) {
      enabled = on && ZOOM !== 0;
      if (!enabled) {
        // [ZOOM] Desligado: para a animação e volta todos ao tamanho normal.
        cancelAnimationFrame(frame);
        frame = 0;
        last = 0;
        sets().forEach((set) => {
          current.delete(set);
          ["transform", "transform-origin", "will-change"].forEach((name) => set.style.removeProperty(name));
        });
        return;
      }
      if (!frame) frame = requestAnimationFrame(tick); // [ZOOM] começa a animar se estava parado
    },
  };
}
// ==================== [ZOOM] FIM DO BLOCO DO ZOOM ====================

const round = (value) => Math.round(value * 10) / 10;

// Mede os conjuntos foto + texto em duas colunas: vão entre as colunas, altura e lado.
// Usa offsets de layout, que não mudam com o deslocamento lateral.
function measureSets(story) {
  if (window.innerWidth < MIN_WIDTH) return [];
  return [...story.querySelectorAll(".rd-split-grid, .rd-contact")].flatMap((grid) => {
    const columns = [...grid.children].filter((child) => child.offsetWidth > 0).sort((a, b) => a.offsetLeft - b.offsetLeft);
    if (columns.length !== 2) return [];
    const [first, second] = columns;
    const firstEnd = first.offsetLeft + first.offsetWidth;
    if (second.offsetLeft < firstEnd) return [];
    let left = 0;
    let top = 0;
    for (let node = grid; node && node !== story; node = node.offsetParent) {
      left += node.offsetLeft;
      top += node.offsetTop;
    }
    // Os filhos medem a partir do mesmo ancestral posicionado que a grade.
    const base = first.offsetParent === grid ? left : left - grid.offsetLeft;
    const right = story.clientWidth - left - grid.offsetWidth;
    // A linha segue o vão do conjunto já ampliado (é no meio da tela que ele é lido).
    // Contato (04): sem zoom.
    const fixed = grid.matches(".rd-contact");
    // Serviços e Contato: deslocamento que leva o conjunto ao centro da tela.
    const center = grid.closest(CENTER_SECTIONS) ? story.clientWidth / 2 - (left + grid.offsetWidth / 2) : null;
    // Onde o conjunto fica quando está no meio da tela (já com o deslize lateral).
    const shiftThere = center ?? (left <= right ? -1 : 1) * Math.max(0, Math.min(window.innerWidth * MAX_SHIFT, Math.min(left, right) - EDGE));
    const leftThere = left + shiftThere;
    // [ZOOM] Mesmo limite de largura do zoom: só cresce até a borda da tela.
    const room = left <= right ? story.clientWidth - EDGE - leftThere : leftThere + grid.offsetWidth - EDGE;
    const scale = fixed ? 1 : Math.max(1, Math.min(zoomCurve(1), zoomHeightLimit(grid), room / grid.offsetWidth)); // [ZOOM] a linha usa o tamanho máximo do zoom para achar o vão
    const origin = left <= right ? left : left + grid.offsetWidth;
    const middle = top + grid.offsetHeight / 2;
    return [{
      x: origin + (base + (firstEnd + second.offsetLeft) / 2 - origin) * scale,
      top: middle - (grid.offsetHeight / 2) * scale,
      bottom: middle + (grid.offsetHeight / 2) * scale,
      side: left <= right ? -1 : 1,
      center,
      left,
      width: grid.offsetWidth,
      margin: Math.min(left, right),
    }];
  });
}

// CURVE  abertura das curvas da linha (0.5 = curva cheia e suave; menor = mais fechada,
//        perto do vão; maior que 0.6 tende a sair do vão e passar sobre o texto)
const CURVE = 0.5;

// Traçado contínuo, sem trechos retos: passa de pé pelo vão no meio de cada conjunto
// e faz uma curva em S até o vão do próximo.
function buildPath(sets, width, height) {
  const px = (x) => Math.round((x / width) * 10000) / 10;
  const py = (y) => Math.round((y / height) * 20000) / 10;
  const points = [{ x: 620, y: 0 }, ...sets.map((set) => ({ x: px(set.x), y: py((set.top + set.bottom) / 2) })), { x: 500, y: 2000 }];
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 1; i < points.length; i += 1) {
    const from = points[i - 1];
    const to = points[i];
    const pull = Math.round((to.y - from.y) * CURVE * 10) / 10;
    d += ` C ${from.x} ${from.y + pull}, ${to.x} ${to.y - pull}, ${to.x} ${to.y}`;
  }
  return d;
}

// Deslocamento desejado na altura `y`: total no centro de cada conjunto, para o lado dele,
// com passagem suave de um para o outro e zero nas pontas.
function shiftAt(sets, y, height) {
  // `y` é a altura do meio da tela dentro do bloco. Cada conjunto vira um trecho [from, to]
  // em que o deslize fica parado no valor dele; entre os trechos o bloco viaja de lado.
  const screen = window.innerHeight;
  const spans = sets.map((set) => {
    // Serviços e Contato: já estão no centro quando entram na tela e ficam lá até saírem.
    if (set.center !== null) {
      return { from: set.top - screen * (0.5 - CENTER_LEAD), to: set.bottom + screen * (0.5 - CENTER_LEAD), value: set.center, top: set.top, bottom: set.bottom };
    }
    const limit = Math.max(0, Math.min(window.innerWidth * MAX_SHIFT, set.margin - EDGE));
    const middle = (set.top + set.bottom) / 2;
    return { from: middle, to: middle, value: set.side * limit, top: set.top, bottom: set.bottom };
  });
  // Trechos vizinhos que se encostam: a viagem acontece no espaço entre os dois conjuntos.
  const travel = screen * CENTER_TRAVEL;
  for (let i = 1; i < spans.length; i += 1) {
    const before = spans[i - 1];
    const after = spans[i];
    if (before.to + travel <= after.from) continue;
    const gap = (before.bottom + after.top) / 2;
    before.to = Math.max(before.from, Math.min(before.to, gap - travel / 2));
    after.from = Math.min(after.to, Math.max(after.from, gap + travel / 2));
  }
  // Sem deslize nas pontas do bloco, a não ser que um conjunto centralizado já esteja lá
  // (Serviços abre o bloco e Contato fecha: eles ficam centralizados até a ponta).
  const stops = [];
  if (!spans.length || spans[0].from > 0) stops.push({ y: 0, value: 0 });
  for (const span of spans) stops.push({ y: Math.max(0, span.from), value: span.value }, { y: Math.min(height, span.to), value: span.value });
  if (!spans.length || spans[spans.length - 1].to < height) stops.push({ y: height, value: 0 });
  stops.sort((a, b) => a.y - b.y);
  const next = stops.findIndex((stop) => stop.y >= y);
  if (next === -1) return stops[stops.length - 1].value;
  if (next === 0) return stops[0].value;
  const from = stops[next - 1];
  const to = stops[next];
  const t = (y - from.y) / Math.max(1, to.y - from.y);
  // Curva bem suave (começa e termina devagar, sem tranco no meio).
  return from.value + (to.value - from.value) * t * t * t * (t * (t * 6 - 15) + 10);
}

// Durante a passagem de um conjunto para outro, limita o deslize para que nenhum
// conjunto visível saia da tela (ex.: Contato aparecendo enquanto Serviços ainda está deslocado).
function keepOnScreen(sets, value, thread) {
  if (!thread) return value;
  const storyTop = thread.getBoundingClientRect().top;
  const width = document.documentElement.clientWidth;
  let min = -Infinity;
  let max = Infinity;
  // O conjunto que mais aparece na tela manda; os outros só limitam se forem compatíveis.
  const visible = sets
    .map((set) => ({ set, shown: Math.min(window.innerHeight, storyTop + set.bottom) - Math.max(0, storyTop + set.top) }))
    // Só conta quem já ocupa ao menos 30% da tela: uma ponta entrando não tira o atual do centro.
    .filter((item) => item.shown > window.innerHeight * 0.3)
    .sort((a, b) => b.shown - a.shown);
  for (const { set } of visible) {
    const low = Math.max(min, EDGE - set.left);
    const high = Math.min(max, width - EDGE - (set.left + set.width));
    if (low > high) continue;
    min = low;
    max = high;
  }
  return Math.min(max, Math.max(min, value));
}

export function GlowThread({ path: fallbackPath = DEFAULT_PATH }) {
  const ref = useRef(null);
  const pathRef = useRef(null);
  const haloRef = useRef(null);
  const coreRef = useRef(null);
  const reducedMotion = usePrefersReducedMotion();
  const tableRef = useRef(null);
  const setsRef = useRef([]);
  const [guidePath, setGuidePath] = useState(null);
  const PATH = guidePath || fallbackPath;
  const shiftTarget = useMotionValue(0);
  // Mola macia: o deslize lateral acompanha a rolagem sem trancos.
  const shift = useSpring(shiftTarget, { stiffness: 45, damping: 22, mass: 1 });
  const glowId = `rd-thread-glow-${useId().replace(/:/g, "")}`;
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start center", "end center"] });

  // Desenha o trecho aceso até a altura da ponta.
  function update(progress) {
    const table = tableRef.current;
    if (!table) return;

    let lit = PATH;
    if (!reducedMotion) {
      const y = progress * 2000;
      let points = "";
      if (y > table[0].y) {
        points = `M ${round(table[0].x)} ${round(table[0].y)}`;
        for (let i = 1; i < table.length; i += 1) {
          const point = table[i];
          if (point.y >= y) {
            const previous = table[i - 1];
            const t = (y - previous.y) / Math.max(1e-6, point.y - previous.y);
            const tipX = previous.x + (point.x - previous.x) * t;
            points += ` L ${round(tipX)} ${round(y)}`;
            break;
          }
          points += ` L ${round(point.x)} ${round(point.y)}`;
        }
      }
      lit = points;
    }
    haloRef.current?.setAttribute("d", lit);
    coreRef.current?.setAttribute("d", lit);

    const height = ref.current?.offsetHeight || 0;
    shiftTarget.set(reducedMotion || !setsRef.current.length ? 0 : keepOnScreen(setsRef.current, shiftAt(setsRef.current, progress * height, height), ref.current));
  }

  // Refaz a guia quando o tamanho do bloco muda (janela, idioma ou etapa do formulário).
  useEffect(() => {
    const story = ref.current?.parentElement;
    if (!story) return undefined;
    const observer = new ResizeObserver(() => {
      setsRef.current = measureSets(story);
      setGuidePath(setsRef.current.length ? buildPath(setsRef.current, story.clientWidth, story.offsetHeight) : null);
    });
    observer.observe(story);
    return () => observer.disconnect();
  }, []);

  // Aplica o deslocamento suavizado ao bloco inteiro e limpa ao desmontar.
  useMotionValueEvent(shift, "change", (springValue) => {
    const style = ref.current?.parentElement?.style;
    if (!style) return;
    // O limite de tela já vale para o alvo; aplicá-lo aqui de novo cortava a mola e dava um salto.
    const value = springValue;
    if (Math.abs(value) < 0.5) style.removeProperty("transform");
    else style.setProperty("transform", `translate3d(${value.toFixed(1)}px, 0, 0)`);
  });
  useEffect(() => {
    const style = ref.current?.parentElement?.style;
    return () => style?.removeProperty("transform");
  }, []);

  // Tabela do traçado (posição a cada trecho do fio), usada para desenhar a parte acesa.
  useEffect(() => {
    const path = pathRef.current;
    if (!path) return;
    const total = path.getTotalLength();
    tableRef.current = Array.from({ length: SAMPLES + 1 }, (_, i) => {
      const point = path.getPointAtLength((total * i) / SAMPLES);
      return { x: point.x, y: point.y };
    });
    update(scrollYProgress.get());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [PATH, reducedMotion]);

  useMotionValueEvent(scrollYProgress, "change", update);
  // [ZOOM] Liga o zoom: aplica na rolagem e ao trocar o tamanho da janela ou "reduzir movimento".
  const zoomRef = useRef(null);
  useEffect(() => {
    const story = ref.current?.parentElement;
    if (!story) return undefined;
    const zoom = createZoom(story);
    zoomRef.current = zoom;
    const run = () => zoom.update(!reducedMotion && window.innerWidth >= MIN_WIDTH); // [ZOOM] só a partir de MIN_WIDTH (900px)
    run();
    window.addEventListener("resize", run);
    return () => {
      window.removeEventListener("resize", run);
      zoom.update(false);
      zoomRef.current = null;
    };
  }, [reducedMotion]);
  useMotionValueEvent(scrollYProgress, "change", () => {
    zoomRef.current?.update(!reducedMotion && window.innerWidth >= MIN_WIDTH); // [ZOOM] recalcula a cada rolagem
  });

  // Brilho nas fotos: acende a foto cuja faixa vertical contém o meio da tela.
  useMotionValueEvent(scrollYProgress, "change", () => {
    if (reducedMotion || !ref.current) return;
    const center = window.innerHeight / 2;
    const story = ref.current.parentElement;
    story?.querySelectorAll(".rd-photo").forEach((photo) => {
      const box = photo.getBoundingClientRect();
      photo.classList.toggle("is-lit", box.top <= center && box.bottom >= center);
    });
  });

  return (
    <div ref={ref} className="rd-thread" aria-hidden="true">
      <svg viewBox="0 0 1000 2000" preserveAspectRatio="none">
        <defs>
          <filter id={glowId} x="-50%" y="-10%" width="200%" height="120%">
            <feGaussianBlur stdDeviation="14" />
          </filter>
        </defs>
        <path ref={pathRef} d={PATH} className="rd-thread-track" />
        <path ref={haloRef} d="" className="rd-thread-halo" filter={`url(#${glowId})`} />
        <path ref={coreRef} d="" className="rd-thread-core" />
      </svg>
    </div>
  );
}
