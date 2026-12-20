import { absoluteSiteUrl } from "../src/config/siteMetadata";

// robots.txt: libera o site público e bloqueia áreas privadas ou de transação
// (administração, API, compra e recuperação de acesso), que não devem ser indexadas.
export default function robots() {
  const sitemap = absoluteSiteUrl("/sitemap.xml");
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/api/", "/compra/", "/recuperar"],
    },
    ...(sitemap ? { sitemap } : {}),
  };
}
