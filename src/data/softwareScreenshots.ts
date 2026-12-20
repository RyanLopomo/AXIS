export type LocalizedText = { "pt-BR": string; en: string };
export type SoftwareScreenshot = {
  src: string;
  width: number;
  height: number;
  title: LocalizedText;
  alt: LocalizedText;
};

// Source: public/Astock/web, supplied by the owner (catalog dated 09/11/2026).
// Native Tauri captures with an isolated SQLite demonstration database.
const astockCapture = (file: string, pt: string, en: string): SoftwareScreenshot => ({
  src: `/Astock/web/${file}.webp`, width: 1200, height: 900,
  title: { "pt-BR": pt, en },
  alt: { "pt-BR": `ASTOCK: ${pt}, interface em homologação com dados de demonstração`, en: `ASTOCK: ${en}, validation interface with demonstration data` },
});

export const softwareScreenshots: Record<"astock" | "axisclipes", SoftwareScreenshot[]> = {
  astock: [
    astockCapture("01-dashboard", "Visão geral do estoque", "Stock overview"),
    astockCapture("03-produtos", "Cadastro e busca de produtos", "Product catalog and search"),
    astockCapture("18-conferencia-mercadorias", "Recebimentos de mercadorias", "Goods receipts"),
    astockCapture("25-importacao-xml", "Importação de XML de compra", "Purchase XML import"),
    astockCapture("27-lotes-validades", "Lotes e validades", "Batches and expiry dates"),
    astockCapture("41-inventario-contagem", "Inventário físico", "Physical inventory"),
    astockCapture("31-movimentacoes", "Histórico de movimentações", "Stock movement history"),
  ],
  // Add only supplied, verified application screenshots here, never presentation mockups.
  axisclipes: [],
};
