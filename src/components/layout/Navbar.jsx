import React from "react";
import { navigationItems } from "../../data/navigation";
import { DynamicNavigation } from "../../lightswind/dynamic-navigation";

export function Navbar({ items = navigationItems, homePath = "", brandHref, trackSections = false, offsetTarget }) {
  return <DynamicNavigation items={items} logo="/logo-axis-mark.webp" homePath={homePath} brandHref={brandHref} trackSections={trackSections} offsetTarget={offsetTarget} />;
}
