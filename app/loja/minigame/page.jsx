import { notFound } from "next/navigation";
import { SiteContentShell } from "../../../src/components/layout/SiteContentShell";
import { ClawGamePreview } from "../../../src/components/game/ClawGamePreview";
import "../../../src/claw-game.css";

// Página só de desenvolvimento para testar o minijogo sem produto pago.
export const metadata = { title: "Minijogo (teste) — Axis", robots: { index: false, follow: false } };

export default function ClawGameTestRoute() {
  if (process.env.NODE_ENV === "production") notFound();
  return <SiteContentShell variant="product"><ClawGamePreview /></SiteContentShell>;
}
