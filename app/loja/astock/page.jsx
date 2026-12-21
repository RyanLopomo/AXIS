import { permanentRedirect } from "next/navigation";

// A página de venda em teste virou a oficial: /astock.
export default function AstockSaleRoute() {
  permanentRedirect("/astock");
}