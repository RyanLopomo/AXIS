import { institutionalData } from "./institutionalData";

// Texto padrão de busca e compartilhamento da página inicial. Também é o conteúdo
// inicial do banco (scripts/database.ts); o que for publicado no painel tem prioridade.
export const DEFAULT_SEO_TITLE = "AXIS | Sites, sistemas e aplicativos em Jundiaí";
export const DEFAULT_SEO_DESCRIPTION = "Criação de sites, sistemas sob medida, aplicativos e soluções com inteligência artificial em Jundiaí e região. Orçamento grátis, com prazo e valor definidos.";

export function absoluteSiteUrl(path = "") {
  const configuredUrl = process.env.NEXT_PUBLIC_SITE_URL || institutionalData.officialWebsite;
  if (!configuredUrl) return undefined;

  try {
    return new URL(path, configuredUrl).toString();
  } catch {
    return undefined;
  }
}

// Sem imagem própria, a página usa a imagem de compartilhamento padrão do site.
export function pageMetadata({ title, description, path, image }) {
  const url = absoluteSiteUrl(path);
  const shareImage = image || absoluteSiteUrl("/opengraph-image.png");
  const images = shareImage ? { images: [{ url: shareImage }] } : {};
  return {
    title,
    description,
    ...(url ? { alternates: { canonical: url } } : {}),
    openGraph: {
      title,
      description,
      type: "website",
      siteName: "AXIS",
      locale: "pt_BR",
      ...(url ? { url } : {}),
      ...images,
    },
    twitter: { card: "summary_large_image", title, description, ...images },
  };
}
