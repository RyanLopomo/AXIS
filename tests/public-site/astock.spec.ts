import { test, expect } from "@playwright/test";
import { officialDownloadUrl } from "../../src/data/softwareReleases";
import { toggleProductTheme, useEnglishInProduct } from "./product-controls";

// /astock usa a página de venda (src/components/content/ProductSalePage.jsx).

test("ASTOCK metadata, release state, and local assets are valid", async ({ page, request }) => {
  const response = await page.goto("/astock");
  expect(response?.status()).toBe(200);
  await expect(page).toHaveTitle("ASTOCK | Gestão de estoque — Axis");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "https://www.engineraxis.com.br/astock");
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", "https://www.engineraxis.com.br/Astock/web/01-dashboard.webp");
  // Sem versão publicada, o botão principal só leva ao estado do download; nenhum instalador é oferecido.
  await expect(page.locator("#visao-geral").getByRole("link", { name: "Download em preparação", exact: true })).toHaveAttribute("href", "#download");
  await expect(page.locator("a[download], a[href$='.exe'], a[href$='.msi']")).toHaveCount(0);
  await expect(page.locator("#download dl")).toContainText("A divulgar");
  const images = await page.locator(".ps-preview-image, .ps-rail img").evaluateAll(items => items.map(item => item.getAttribute("src")!));
  expect(images.length).toBeGreaterThan(1);
  for (const src of images) expect((await request.get(src)).status(), src).toBe(200);
  for (const href of await page.locator('a[href^="/"]').evaluateAll(items => [...new Set(items.map(item => item.getAttribute("href")!))])) {
    expect((await request.get(href)).status(), href).toBe(200);
  }
});

test("release download requires explicit publication, version, platform, and HTTPS", () => {
  expect(officialDownloadUrl({ status: "preparing", downloadUrl: "https://example.com/installer.exe" })).toBeUndefined();
  for (const url of ["http://example.com/app.exe", "javascript:alert(1)", "/missing.exe", "https://user:password@example.com/app.exe"]) {
    expect(officialDownloadUrl({ status: "published", version: "1", platform: "Windows", downloadUrl: url })).toBeUndefined();
  }
  expect(officialDownloadUrl({ status: "published", version: "", platform: "Windows", downloadUrl: "https://example.com/app.exe" })).toBeUndefined();
  expect(officialDownloadUrl({ status: "published", version: "1", platform: "Windows", downloadUrl: "https://example.com/app.exe" })).toBe("https://example.com/app.exe");
});

test("preview tabs and screen rail work with pointer and keyboard", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto("/astock");
  const tabs = page.getByRole("tablist", { name: "Ver as telas" });
  const main = page.locator(".ps-preview-image");
  await expect(main).toHaveAttribute("alt", /Visão geral/);
  await expect(tabs.getByRole("tab").first()).toHaveAttribute("aria-selected", "true");
  const second = tabs.getByRole("tab", { name: "Cadastro e busca de produtos", exact: true });
  await second.click();
  await expect(second).toHaveAttribute("aria-selected", "true");
  await expect(main).toHaveAttribute("alt", /Cadastro e busca/);
  const third = tabs.getByRole("tab").nth(2);
  await third.focus();
  await page.keyboard.press("Enter");
  await expect(third).toHaveAttribute("aria-selected", "true");
  await expect(main).toHaveAttribute("alt", /Recebimentos/);
  const rail = page.locator(".ps-rail");
  await rail.scrollIntoViewIfNeeded();
  const start = await rail.evaluate(element => element.scrollLeft);
  await page.getByRole("button", { name: "Próxima tela", exact: true }).click();
  await expect.poll(() => rail.evaluate(element => element.scrollLeft)).toBeGreaterThan(start);
  await page.getByRole("button", { name: "Tela anterior", exact: true }).click();
  await expect.poll(() => rail.evaluate(element => element.scrollLeft)).toBeLessThanOrEqual(start + 1);
  expect(errors).toEqual([]);
});

test("portfolio has one ASTOCK card and preserves shared transitions and destinations", async ({ page }) => {
  await page.goto("/");
  const card = page.locator('#portfolio a[href="/astock"]');
  await expect(card).toHaveCount(1);
  await expect(page.locator('#portfolio a[href="/axisclipes"]')).toHaveCount(1);
  await expect(page.locator('#portfolio a[href="https://crisonimoveis.vercel.app"]')).toHaveCount(1);
  await expect(page.locator('#portfolio a[href="https://pizza-fire.vercel.app"]')).toHaveCount(1);
  await expect(page.locator('#portfolio img[style*="astock-cover"]')).toHaveCount(1);
  await card.click();
  await expect(page).toHaveURL(/\/astock$/);
  await expect(page.locator(".ps-preview-image")).toHaveCSS("view-transition-name", "astock-cover");
  await expect(page.locator("html")).toHaveCSS("scroll-behavior", "auto");
});

for (const width of [320, 360, 390, 430, 768, 1024, 1366, 1920, 2560]) {
  test(`ASTOCK fits ${width}px in both themes and translates its screens`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: width > 1366 ? 1440 : 900 });
    await page.goto("/astock");
    const main = page.locator(".ps-preview-image");
    await expect.poll(() => main.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
    for (const theme of ["dark", "light"]) {
      if (theme === "light") await toggleProductTheme(page);
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      const bounds = await main.boundingBox();
      expect(bounds!.x).toBeGreaterThanOrEqual(0);
      expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(width);
      const title = await page.locator("#ps-title").boundingBox();
      expect(title!.y + title!.height).toBeLessThan(bounds!.y);
      if ([390, 1920].includes(width)) {
        for (const image of await page.locator(".ps-rail img, .ps-media-frame img").all()) {
          await image.scrollIntoViewIfNeeded();
          await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
        }
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.screenshot({ path: testInfo.outputPath(`astock-${theme}-${width}.png`), fullPage: true });
      }
    }
    await useEnglishInProduct(page);
    await expect(page.locator("#visao-geral").getByRole("link", { name: "Download in preparation", exact: true })).toBeVisible();
    await expect(page.getByRole("tablist", { name: "See the screens" })).toBeVisible();
    await expect(main).toHaveAttribute("alt", /Stock overview/);
  });
}
