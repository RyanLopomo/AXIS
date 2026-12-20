import App from "../src/App";
import { absoluteSiteUrl } from "../src/config/siteMetadata";
import { institutionalData } from "../src/config/institutionalData";
import { translations } from "../src/data/translations";

// Endereço canônico só na home: as outras páginas definem o próprio.
export function generateMetadata() {
  const url = absoluteSiteUrl("/");
  return url ? { alternates: { canonical: url } } : {};
}

// Dados estruturados (schema.org) para buscadores e buscas com IA. Só usa
// dados que o site já publica: nome, contato, cidade e serviços.
function structuredData() {
  const url = absoluteSiteUrl("/");
  const services = translations["pt-BR"].services.items;
  const organization = {
    "@type": "ProfessionalService",
    "@id": url ? `${url}#organization` : undefined,
    name: "AXIS",
    url,
    logo: absoluteSiteUrl("/axis-icon.png"),
    image: absoluteSiteUrl("/opengraph-image.png"),
    description: "Desenvolvimento de sites, sistemas, aplicativos e soluções com inteligência artificial para empresas em crescimento.",
    email: institutionalData.privacyEmail,
    telephone: `+${institutionalData.commercialWhatsAppNumber}`,
    address: { "@type": "PostalAddress", addressLocality: "Jundiaí", addressRegion: "SP", addressCountry: "BR" },
    areaServed: { "@type": "Country", name: "Brasil" },
    hasOfferCatalog: {
      "@type": "OfferCatalog",
      name: "Serviços",
      itemListElement: services.map((service) => ({
        "@type": "Offer",
        itemOffered: { "@type": "Service", name: service.title, description: service.text },
      })),
    },
  };
  const website = {
    "@type": "WebSite",
    "@id": url ? `${url}#website` : undefined,
    name: "AXIS",
    url,
    inLanguage: ["pt-BR", "en"],
    publisher: url ? { "@id": `${url}#organization` } : undefined,
  };
  return { "@context": "https://schema.org", "@graph": [organization, website] };
}

export default function Home() {
  return (
    <>
      <script
        type="application/ld+json"
        // Escapa "<" para impedir fechamento do <script> (recomendação do guia JSON-LD do Next).
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData()).replace(/</g, "\\u003c") }}
      />
      <App />
    </>
  );
}
