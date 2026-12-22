import "../src/index.css";
import "../src/product-showcase.css";
import { PublicSiteProvider } from "../src/context/public-site";
import { publicState } from "../src/server/catalog";
import "../src/commerce.css";
import "../src/claw-game.css";
import { GameLauncher } from "../src/components/game/GameLauncher";
import { SmoothScroll } from "../src/components/SmoothScroll";
import { absoluteSiteUrl } from "../src/config/siteMetadata";

export const dynamic = "force-dynamic";

// Texto padrão de busca e compartilhamento. Título e descrição publicados no
// painel administrativo continuam tendo prioridade.
const DEFAULT_TITLE = "AXIS | Sites, sistemas e aplicativos sob medida";
const DEFAULT_DESCRIPTION = "A AXIS desenvolve sites, sistemas, aplicativos e soluções com inteligência artificial para empresas em crescimento, com proposta de escopo, prazo e valor definidos.";

export async function generateMetadata() {
  const state = await publicState();
  const title = state?.settings.content?.seoTitle || DEFAULT_TITLE;
  const description = state?.settings.content?.seoDescription || DEFAULT_DESCRIPTION;
  const siteUrl = absoluteSiteUrl("/");
  return {
    ...(siteUrl ? { metadataBase: new URL(siteUrl) } : {}),
    title,
    description,
    applicationName: "AXIS",
    icons: { icon: "/axis-icon.png" },
    // A imagem vem de app/opengraph-image.png (convenção do Next).
    openGraph: { type: "website", siteName: "AXIS", locale: "pt_BR", title, description },
    twitter: { card: "summary_large_image", title, description },
    verification: { google: "YOMp1uB8GBdP7FeG1ZwsRL5uix8AO6DCLkoKr-K6I9g" },
  };
}

export default async function RootLayout({ children }) {
  const state = await publicState();
  return (
    <html lang="pt-BR">
      <body>
        <PublicSiteProvider state={state}>{children}</PublicSiteProvider>
        <GameLauncher />
        <SmoothScroll />
      </body>
    </html>
  );
}
