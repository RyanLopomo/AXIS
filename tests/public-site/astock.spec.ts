import { test, expect } from "@playwright/test";
import { officialDownloadUrl } from "../../src/data/softwareReleases";
import { toggleProductTheme, useEnglishInProduct } from "./product-controls";

test("ASTOCK metadata, release state, and local assets are valid", async ({ page, request }) => {
  const response = await page.goto("/astock");
  expect(response?.status()).toBe(200);
  await expect(page).toHaveTitle("ASTOCK | Gestão de estoque — Axis");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "https://www.engineraxis.com.br/astock");
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", "https://www.engineraxis.com.br/Astock/web/01-dashboard.webp");
  await expect(page.getByRole("button", { name: "Download em preparação" })).toBeDisabled();
  await expect(page.locator("#download a")).toHaveCount(0);
  const images = await page.locator('.software-gallery-thumbnails img').evaluateAll(items => items.map(item => item.getAttribute("src")!));
  for (const src of images) expect((await request.get(src)).status()).toBe(200);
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

test("gallery supports buttons, thumbnails, keyboard, modal focus, Escape and touch", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto("/astock");
  const gallery = page.getByRole("region", { name: "ASTOCK: Capturas de tela" });
  const main = gallery.locator(".software-gallery-stage img");
  await expect(main).toHaveAttribute("alt", /Visão geral/);
  await gallery.getByRole("button", { name: "Próxima imagem", exact: true }).click();
  await expect(main).toHaveAttribute("alt", /Cadastro e busca/);
  await page.keyboard.press("ArrowRight");
  await expect(main).toHaveAttribute("alt", /Recebimentos/);
  await gallery.getByRole("button", { name: "Imagem anterior", exact: true }).click();
  await expect(main).toHaveAttribute("alt", /Cadastro e busca/);
  const stage = gallery.locator(".software-gallery-stage");
  await stage.evaluate(element => {
    // Evento montado à mão: o WebKit não permite criar Touch por script.
    const swipe = (type: string, list: string, clientX: number, clientY: number) => {
      const event = new Event(type, { bubbles: true });
      Object.defineProperty(event, list, { value: [{ identifier: 1, target: element, clientX, clientY }] });
      element.dispatchEvent(event);
    };
    swipe("touchstart", "touches", 220, 100);
    swipe("touchend", "changedTouches", 50, 105);
  });
  await expect(main).toHaveAttribute("alt", /Recebimentos/);
  const expand = gallery.getByRole("button", { name: "Ampliar imagens: ASTOCK", exact: true });
  await expand.click();
  const modal = page.getByRole("dialog");
  await expect(modal).toBeVisible();
  await expect(modal.getByRole("button", { name: "Fechar galeria" })).toBeFocused();
  for (let i = 0; i < 5; i++) {
    await page.keyboard.press("Tab");
    expect(await modal.evaluate(element => element.contains(document.activeElement))).toBe(true);
  }
  await page.keyboard.press("ArrowLeft");
  await expect(modal.locator("img")).toHaveAttribute("alt", /Cadastro e busca/);
  await page.keyboard.press("Escape");
  await expect(modal).not.toBeVisible();
  await expect(expand).toBeFocused();
  await expect.poll(() => page.evaluate(() => document.body.style.overflow)).toBe("");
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
  await expect(page.locator('.astock-monitor .software-gallery-stage img')).toHaveCSS("view-transition-name", "astock-cover");
  await expect(page.locator("html")).toHaveCSS("scroll-behavior", "auto");
});

for (const width of [320, 360, 390, 430, 768, 1024, 1366, 1920, 2560]) {
  test(`ASTOCK fits ${width}px in both themes and translates its gallery`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: width > 1366 ? 1440 : 900 });
    await page.goto("/astock");
    const main = page.locator(".astock-monitor .software-gallery-stage img");
    await expect.poll(() => main.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
    for (const theme of ["dark", "light"]) {
      if (theme === "light") await toggleProductTheme(page);
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      const bounds = await main.boundingBox();
      expect(bounds!.x).toBeGreaterThanOrEqual(0);
      expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(width);
      await expect(main).toHaveCSS("object-fit", "contain");
      const title = await page.locator("#astock-title").boundingBox();
      expect(title!.y + title!.height).toBeLessThan(bounds!.y);
      if ([390, 1920].includes(width)) {
        for (const image of await page.locator("ol img").all()) {
          await image.scrollIntoViewIfNeeded();
          await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
        }
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.screenshot({ path: testInfo.outputPath(`astock-${theme}-${width}.png`), fullPage: true });
      }
    }
    await useEnglishInProduct(page);
    await expect(page.getByRole("button", { name: "Download in preparation" })).toBeDisabled();
    await expect(page.getByRole("button", { name: "Enlarge screenshots: ASTOCK", exact: true })).toBeVisible();
    await expect(main).toHaveAttribute("alt", /Stock overview/);
  });
}
