import { managedProductMetadata } from "../../src/server/catalog";
import { publicState } from "../../src/server/catalog";
import { notFound } from "next/navigation";
import { ProductSalePage } from "../../src/components/content/ProductSalePage";
import "../../src/product-sale.css";
import "../../src/claw-game.css";
import { SiteContentShell } from "../../src/components/layout/SiteContentShell";
import { ProductExpand } from "../../src/components/redesign/ProductExpand";
import { JsonLd, softwareData } from "../../src/components/JsonLd";
import { pageMetadata, absoluteSiteUrl } from "../../src/config/siteMetadata";

const fallbackMetadata = pageMetadata({
  title: "ASTOCK | Gestão de estoque — Axis",
  description: "Conheça o ASTOCK, software de gestão de estoque desenvolvido para simplificar cadastros, organização, localização e recebimento de produtos.",
  path: "/astock",
  image: absoluteSiteUrl("/Astock/web/01-dashboard.webp"),
});

export async function generateMetadata() { return managedProductMetadata("astock", fallbackMetadata); }

export default async function AstockRoute() {
  const state = await publicState();
  if (state && !state.products.some(product => product.data.slug === "astock")) notFound();
  return <SiteContentShell variant="product"><JsonLd data={softwareData({ name: "ASTOCK", path: "/astock", description: fallbackMetadata.description })} /><ProductExpand slug="astock" /><ProductSalePage /></SiteContentShell>;
}
