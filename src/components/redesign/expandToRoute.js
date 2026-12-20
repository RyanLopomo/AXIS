// Transição com elemento compartilhado: a imagem do card cresce do lugar onde está
// até ocupar a tela, a rota muda por baixo e a imagem se dissolve revelando a página nova.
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

  const grow = overlay.animate(
    [
      { top: `${box.top}px`, left: `${box.left}px`, width: `${box.width}px`, height: `${box.height}px`, borderRadius: radius },
      { top: "0px", left: "0px", width: `${window.innerWidth}px`, height: `${window.innerHeight}px`, borderRadius: "0px" },
    ],
    { duration: 420, easing: "cubic-bezier(0.16, 1, 0.3, 1)", fill: "forwards" },
  );

  // Começa a navegação junto com a animação para a página nova ficar pronta mais cedo.
  navigate(href);
  const startedAt = performance.now();
  function waitForRoute() {
    const arrived = window.location.pathname === href;
    if ((arrived && performance.now() - startedAt > 420) || performance.now() - startedAt > 4000) {
      grow.finished.finally(() => {
        const fade = overlay.animate(
          [{ opacity: 1, filter: "blur(0px)" }, { opacity: 0, filter: "blur(16px)" }],
          { duration: 380, easing: "ease-out", fill: "forwards" },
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
