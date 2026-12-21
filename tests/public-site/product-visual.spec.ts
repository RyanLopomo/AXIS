import { test, expect, type Page } from "@playwright/test";
import path from "node:path";
import { toggleProductTheme } from "./product-controls";

const artifactDirectory = path.resolve(__dirname, "../../../artifacts/axis-visual-20261112");

test("preview tabs switch the capture and the selected state in English too", async ({ page }) => {
  await page.goto("/astock");
  const tabs = page.getByRole("tablist", { name: "Ver as telas" });
  await tabs.getByRole("tab", { name: "Importação de XML de compra", exact: true }).click();
  await expect(tabs.getByRole("tab", { name: "Importação de XML de compra", exact: true })).toHaveAttribute("aria-selected", "true");
  await expect(page.locator(".ps-preview-image")).toHaveAttribute("alt", /Importação de XML/);
  await expect(tabs.locator('[aria-selected="true"]')).toHaveCount(1);
  await expect(page.locator("#funcionalidades")).toContainText("A importação não comprova autenticidade fiscal");
});

test("photographs keep their framing and layout fits landscape, 200% CSS zoom and enlarged text", async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto("/astock");
  const photo = page.locator(".ps-hero-photo");
  await expect.poll(() => photo.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  await expect(photo).toHaveAttribute("src", /office-photo-night/);
  const position = await photo.evaluate(img => getComputedStyle(img).objectPosition);
  await toggleProductTheme(page);
  await expect(photo).toHaveAttribute("src", /office-photo-day/);
  expect(await photo.evaluate(img => getComputedStyle(img).objectPosition)).toBe(position);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(844);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.evaluate(() => { document.documentElement.style.zoom = "2"; });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(1280);
  const panel = await page.locator(".ps-preview-panel").boundingBox();
  expect(panel!.x).toBeGreaterThanOrEqual(0);
  expect(panel!.x + panel!.width).toBeLessThanOrEqual(1280);
  const primary = page.locator("#visao-geral").getByRole("link", { name: "Download em preparação", exact: true });
  await primary.focus();
  await expect(primary).toBeFocused();
  await page.evaluate(() => { document.documentElement.style.zoom = "1"; document.documentElement.style.fontSize = "200%"; });
  await page.setViewportSize({ width: 320, height: 900 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

test("cover and preview work by touch with reduced motion", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" });
  const page = await context.newPage();
  await page.goto("/astock");
  await expect(page.locator(".ps-preview-image")).toBeAttached();
  const tab = page.getByRole("tab", { name: "Cadastro e busca de produtos", exact: true });
  await tab.scrollIntoViewIfNeeded();
  await tab.tap();
  await expect(tab).toHaveAttribute("aria-selected", "true");
  await expect(page.locator(".ps-preview-image")).toHaveAttribute("alt", /Cadastro e busca/);
  await context.close();
});

