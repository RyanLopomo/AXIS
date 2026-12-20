import type { Page } from "@playwright/test";

// ASTOCK deliberately uses the existing navbar, including its mobile menu.
export async function toggleProductTheme(page: Page) {
  const theme = page.getByRole("button", { name: /^Ativar modo (claro|escuro)$/ });
  if (!await theme.isVisible()) await page.getByRole("button", { name: "Abrir menu", exact: true }).click();
  await theme.click();
  const close = page.getByRole("button", { name: "Fechar menu", exact: true });
  if (await close.isVisible()) await close.click();
}

export async function useEnglishInProduct(page: Page) {
  const english = page.getByRole("button", { name: "EN", exact: true });
  if (!await english.isVisible()) await page.getByRole("button", { name: "Abrir menu", exact: true }).click();
  await english.click();
}
