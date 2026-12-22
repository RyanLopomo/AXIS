// ============================================================================
// DE ONDE O MINIJOGO ABRIU
// Guarda a posição do último botão/link clicado (mouse, toque ou teclado), para a
// janela do jogo nascer dali e voltar para lá ao fechar. Assim o olho acompanha
// o caminho do clique até a janela.
// ============================================================================

let last = null;
let installed = false;

function remember(event) {
  const target = event.target instanceof Element ? event.target.closest("button, a, [role='button']") : null;
  if (!target) return;
  const box = target.getBoundingClientRect();
  if (!box.width || !box.height) return;
  last = { element: target, time: performance.now() };
}

// Instalado uma vez, no navegador, quando o código do jogo é carregado.
export function installOriginTracker() {
  if (installed || typeof document === "undefined") return;
  installed = true;
  document.addEventListener("click", remember, true);
}

// Caixa do elemento que abriu o jogo (lida de novo na hora, porque a página pode ter
// rolado). Só vale se o clique foi há pouco; senão o jogo nasce do centro da tela.
export function openOriginBox(maxAge = 1500) {
  if (!last || performance.now() - last.time > maxAge) return null;
  return originBox(last.element);
}

export function originBox(element) {
  if (!element?.isConnected) return null;
  const box = element.getBoundingClientRect();
  if (!box.width || !box.height) return null;
  return { x: box.left + box.width / 2, y: box.top + box.height / 2, width: box.width, height: box.height };
}

export function lastOriginElement() {
  return last?.element || null;
}
