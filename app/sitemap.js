import { absoluteSiteUrl } from "../src/config/siteMetadata";
import { publicState } from "../src/server/catalog";

// Gerado a cada pedido: lê os produtos publicados sem acessar o banco no build.
export const dynamic = "force-dynamic";

// Produtos com página própria; a rota genérica /produtos/<slug> deles não entra,
// para não listar o mesmo conteúdo em dois endereços.
const DEDICATED_PRODUCT_ROUTES = { astock: "/astock", axisclipes: "/axisclipes" };

const STATIC_ROUTES = [
  { path: "/", changeFrequency: "monthly", priority: 1 },
  { path: "/criacao-de-sites-em-jundiai", changeFrequency: "monthly", priority: 0.9 },
  { path: "/astock", changeFrequency: "monthly", priority: 0.8 },
  { path: "/axisclipes", changeFrequency: "monthly", priority: 0.8 },
  { path: "/privacidade", changeFrequency: "yearly", priority: 0.3 },
  { path: "/termos", changeFrequency: "yearly", priority: 0.3 },
];

export default async function sitemap() {
  let products = [];
  try {
    products = (await publicState())?.products ?? [];
  } catch {
    // Banco indisponível: o sitemap continua com as páginas fixas.
    products = [];
  }

  const productRoutes = products
    .map((row) => row.data?.slug)
    .filter((slug) => typeof slug === "string" && slug && !DEDICATED_PRODUCT_ROUTES[slug])
    .map((slug) => ({ path: `/produtos/${encodeURIComponent(slug)}`, changeFrequency: "monthly", priority: 0.6 }));

  return [...STATIC_ROUTES, ...productRoutes]
    .map(({ path, ...entry }) => ({ url: absoluteSiteUrl(path), ...entry }))
    .filter((entry) => entry.url);
}
