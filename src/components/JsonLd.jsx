import { absoluteSiteUrl } from "../config/siteMetadata";

// Dados estruturados (schema.org) no HTML. Escapa "<" para impedir o fechamento
// do <script> (recomendação do guia JSON-LD do Next).
export function JsonLd({ data }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}

// Trilha "AXIS > página" para as páginas internas.
export function breadcrumbData(name, path) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "AXIS", item: absoluteSiteUrl("/") },
      { "@type": "ListItem", position: 2, name, item: absoluteSiteUrl(path) },
    ],
  };
}

// Página de aplicativo próprio. Preço e avaliações ficam de fora enquanto não existirem.
export function softwareData({ name, path, ...details }) {
  const home = absoluteSiteUrl("/");
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "SoftwareApplication",
        name,
        url: absoluteSiteUrl(path),
        applicationCategory: "BusinessApplication",
        publisher: home ? { "@id": `${home}#organization` } : undefined,
        ...details,
      },
      breadcrumbData(name, path),
    ],
  };
}
