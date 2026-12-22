// ============================================================================
// IMAGENS DA MÁQUINA "PEGUE E GANHE"
// Baixadas só quando o minijogo abre (nunca no carregamento das páginas).
// Arquivos em public/game/, convertidos de PNG para WebP a partir do protótipo V6.
// ============================================================================

const SOURCES = {
  cabinet: "/game/cabinet.webp", // gabinete com vidro, superfície turquesa e painel
  capsules: "/game/capsules.webp", // folha com 6 cápsulas robóticas (3 colunas x 2 linhas)
  claw: "/game/claw.webp", // garra: corpo em cima, duas garras embaixo
  button: "/game/button.webp", // botão vermelho do painel
};

let pending = null;

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.decoding = "async";
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`Falha ao carregar ${src}`));
    image.src = src;
  });
}

// Carrega uma vez e reaproveita. Se falhar (sem internet), a próxima chamada tenta de novo.
export function loadArcadeImages() {
  if (!pending) {
    pending = Promise.all(Object.entries(SOURCES).map(([name, src]) => loadImage(src).then((image) => [name, image])))
      .then((entries) => Object.fromEntries(entries))
      .catch((error) => {
        pending = null;
        throw error;
      });
  }
  return pending;
}
