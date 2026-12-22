// Transição com elemento compartilhado: a imagem do card cresce do lugar onde está
// até a moldura da abertura "scroll expand" da página do produto (ProductExpand.jsx),
// a rota muda por baixo e a imagem se dissolve sobre a mesma imagem da página nova.
import { productExpandStartRect } from "./productExpandGeometry";

// Posição na tela da moldura inicial dentro do palco da página do produto.
function frameRectOf(stage) {
  const box = stage.getBoundingClientRect();
  const frame = productExpandStartRect(stage.clientWidth, stage.clientHeight);
  return {
    top: `${box.top + frame.top}px`,
    left: `${box.left + frame.left}px`,
    width: `${frame.width}px`,
    height: `${frame.height}px`,
    borderRadius: `${frame.radius}px`,
  };
}

// Retorna false quando não deve animar (movimento reduzido, tecla modificadora etc.),
// e o chamador deixa o link seguir normalmente.
export function expandToRoute(event, card, href, navigate) {
  if (typeof window === "undefined") return false;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return false;
  if (!href?.startsWith("/") || !card?.animate) return false;

  event.preventDefault();
  const box = card.getBoundingClientRect();
  const radius = window.getComputedStyle(card).borderRadius;
  const overlay = document.createElement("div");
  overlay.className = "rd-expand";
  overlay.setAttribute("aria-hidden", "true");
  Object.assign(overlay.style, {
    top: `${box.top}px`,
    left: `${box.left}px`,
    width: `${box.width}px`,
    height: `${box.height}px`,
    borderRadius: radius,
  });
  const image = card.querySelector("img");
  if (image) {
    const copy = document.createElement("img");
    copy.src = image.currentSrc || image.src;
    copy.alt = "";
    overlay.appendChild(copy);
  }
  document.body.appendChild(overlay);

  const end = productExpandStartRect(document.documentElement.clientWidth, window.innerHeight);
  const grow = overlay.animate(
    [
      { top: `${box.top}px`, left: `${box.left}px`, width: `${box.width}px`, height: `${box.height}px`, borderRadius: radius },
      { top: `${end.top}px`, left: `${end.left}px`, width: `${end.width}px`, height: `${end.height}px`, borderRadius: `${end.radius}px` },
    ],
    { duration: 700, easing: "cubic-bezier(0.65, 0, 0.35, 1)", fill: "forwards" },
  );

  // Começa a navegação junto com a animação para a página nova ficar pronta mais cedo.
  navigate(href);
  const startedAt = performance.now();
  let movedToTop = false;
  function waitForRoute() {
    const arrived = window.location.pathname === href;
    // O Next só volta ao topo quando o primeiro elemento da página nova está fora da
    // tela; nas páginas de produto ele é a navbar fixa (sempre visível), então a página
    // abriria na altura em que a home estava. Sobe ao topo na chegada, ainda coberta
    // pela imagem, sem rolagem suave (o html usa scroll-behavior: smooth).
    if (arrived && !movedToTop) {
      movedToTop = true;
      window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    }
    // Espera a imagem da página nova carregar, para a troca não piscar.
    const pageImage = document.querySelector(".px-expand-frame img");
    const ready = !pageImage || pageImage.complete || performance.now() - startedAt > 2500;
    if ((arrived && ready && performance.now() - startedAt > 700) || performance.now() - startedAt > 4000) {
      grow.finished.finally(() => {
        // A moldura real pode estar um pouco deslocada (ex.: cabeçalho acima dela no
        // Axis Clipes): a imagem desliza até ela antes de se dissolver.
        const stage = document.querySelector(".px-expand-stage");
        const settle = stage ? overlay.animate(
          [frameRectOf(stage)], // começa de onde o crescimento parou
          { duration: 260, easing: "cubic-bezier(0.33, 1, 0.68, 1)", fill: "forwards" },
        ) : null;
        const fade = overlay.animate(
          [{ opacity: 1 }, { opacity: 0 }],
          { duration: 320, delay: settle ? 180 : 0, easing: "ease-out", fill: "forwards" },
        );
        fade.finished.finally(() => overlay.remove());
      });
      return;
    }
    requestAnimationFrame(waitForRoute);
  }
  requestAnimationFrame(waitForRoute);
  return true;
}
