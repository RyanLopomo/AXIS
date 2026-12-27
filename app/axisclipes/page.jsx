import { managedProductMetadata } from "../../src/server/catalog";
import { publicState } from "../../src/server/catalog";
import { notFound } from "next/navigation";
import { AxisClipesPage } from "../../src/components/content/AxisClipesPage";
import { SiteContentShell } from "../../src/components/layout/SiteContentShell";
import { ProductExpand } from "../../src/components/redesign/ProductExpand";
import { JsonLd, softwareData } from "../../src/components/JsonLd";
import { pageMetadata, absoluteSiteUrl } from "../../src/config/siteMetadata";

const fallbackMetadata = pageMetadata({
  title: "AXIS CLIPES | Criação inteligente de clipes",
  description: "Conheça o AXIS CLIPES, ferramenta em desenvolvimento para criação de clipes com assistência de IA. Lançamento planejado para Windows e Brasil.",
  path: "/axisclipes",
  image: absoluteSiteUrl("/Dark/01_dark.png"),
});

export async function generateMetadata() { return managedProductMetadata("axisclipes", fallbackMetadata); }

export default async function AxisClipesRoute() {
  const state = await publicState();
  if (state && !state.products.some(product => product.data.slug === "axisclipes")) notFound();
  return <SiteContentShell><JsonLd data={softwareData({ name: "AXIS CLIPES", path: "/axisclipes", description: fallbackMetadata.description, applicationCategory: "MultimediaApplication", operatingSystem: "Windows" })} /><ProductExpand slug="axisclipes" /><AxisClipesPage /></SiteContentShell>;
}
