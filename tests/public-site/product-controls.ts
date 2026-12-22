import type { Page } from "@playwright/test";

// ASTOCK deliberately uses the existing navbar, including its mobile menu.
// Language and theme are "squish" switches (role="switch") in the navbar.
export async function toggleProductTheme(page: Page) {
  const theme = page.getByRole("switch", { name: /^(Modo claro|Light mode)$/ });
  if (!await theme.isVisible()) await page.getByRole("button", { name: "Abrir menu", exact: true }).click();
  await theme.click();
  const close = page.getByRole("button", { name: "Fechar menu", exact: true });
  if (await close.isVisible()) await close.click();
}

export async function useEnglishInProduct(page: Page) {
  const english = page.getByRole("switch", { name: /Mudar para inglês|Switch to Portuguese/ });
  if (!await english.isVisible()) await page.getByRole("button", { name: "Abrir menu", exact: true }).click();
  if (await english.getAttribute("aria-checked") !== "true") await english.click();
}
