// ============================================================================
// GEOMETRIA DA ABERTURA "SCROLL EXPAND" DAS PÁGINAS DE PRODUTO
// Usada por ProductExpand.jsx (moldura inicial) e por expandToRoute.js (a imagem
// do card da home cresce até exatamente esta moldura antes de a página aparecer).
// Os mesmos números estão em src/product-expand.css (--px-w, --px-h, --px-cy):
// ao mudar aqui, mude lá também.
// ============================================================================

// EDITAR AQUI: moldura inicial (frações da tela).
export const PRODUCT_EXPAND = {
  width: 0.62, // largura no computador (0.62 = 62% da tela)
  widthMobile: 0.86, // largura em telas até 699px
  height: 0.56, // altura (fração da altura da tela)
  centerY: 0.58, // centro vertical da moldura (0.5 = meio da tela; maior = mais para baixo)
  radius: 28, // arredondamento inicial, em px
};

// Retângulo da moldura inicial na tela, em px.
export function productExpandStartRect(viewportWidth, viewportHeight) {
  const widthShare = viewportWidth < 700 ? PRODUCT_EXPAND.widthMobile : PRODUCT_EXPAND.width;
  const width = viewportWidth * widthShare;
  const height = viewportHeight * PRODUCT_EXPAND.height;
  return {
    left: (viewportWidth - width) / 2,
    top: viewportHeight * PRODUCT_EXPAND.centerY - height / 2,
    width,
    height,
    radius: PRODUCT_EXPAND.radius,
  };
}
