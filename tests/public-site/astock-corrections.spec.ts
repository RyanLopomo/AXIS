import { test, expect, type Locator, type Page } from "@playwright/test";
import path from "node:path";
import { toggleProductTheme, useEnglishInProduct } from "./product-controls";

const artifactDirectory = path.resolve(__dirname, "../../../artifacts/axis-astock-corrections-20261112");

async function cursorUnderPointer(page: Page, target: Locator) {
  await target.hover();
  const bounds = await target.boundingBox();
  const point = { x: bounds!.x + bounds!.width / 2, y: bounds!.y + bounds!.height / 2 };
  await page.mouse.move(point.x, point.y);
  const result = await page.evaluate(({ x, y }) => {
    const element = document.elementFromPoint(x, y);
    return { cursor: element ? getComputedStyle(element).cursor : null, tag: element?.tagName };
  }, point);
  expect(await target.evaluate((element, { x, y }) => element.contains(document.elementFromPoint(x, y)), point)).toBe(true);
  return result;
}

test("ASTOCK reuses the original Liquid Glass style with contextual destinations", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  async function glassStyles() {
    return page.locator("header .axis-nav-glass").first().evaluate(element => {
      const style = getComputedStyle(element);
      return { background: style.backgroundImage, backgroundColor: style.backgroundColor, blur: style.backdropFilter.replace(/url\([^)]*\)/, "url(filtro)"), border: style.borderTopColor, radius: style.borderTopLeftRadius, shadow: style.boxShadow, color: style.color };
    });
  }
  await page.goto("/");
  const originalDark = await glassStyles();
  await page.goto("/astock");
  expect(await glassStyles()).toEqual(originalDark);
  const header = page.locator(".astock-route > header");
  await expect(header).toHaveCount(1);
  const logo = header.getByAltText("AXIS", { exact: true });
  await expect(logo).toBeVisible();
  await expect(logo).toHaveAttribute("src", /logo-axis-mark\.webp/);
  await expect.poll(() => logo.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  expect((await page.request.get("/logo-axis.png")).status()).toBe(200);
  await expect(header.getByRole("link", { name: "AXIS Home" })).toHaveAttribute("href", "/");
  const links = header.getByRole("navigation", { name: "Navegação principal", exact: true });
  for (const [label, href] of [["Visão geral", "#visao-geral"], ["Funcionalidades", "#funcionalidades"], ["Como funciona", "#como-funciona"], ["Download", "#download"]]) {
    await expect(links.getByRole("link", { name: label, exact: true })).toHaveAttribute("href", href);
  }
  await toggleProductTheme(page);
  const productLight = await glassStyles();
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  expect(await glassStyles()).toEqual(productLight);
  // The original homepage keeps its custom cursor behavior.
  await expect(page.locator(".axis-custom-cursor")).toHaveCount(1);
  await expect(page.locator("#portfolio a").first()).toHaveCSS("cursor", "none");
});

test("native cursor follows real pointer hits on background, text, navbar, images, buttons, canvas and fields", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto("/astock");
  await expect(page.locator(".axis-custom-cursor")).toHaveCount(0);
  await expect(page.locator("html")).toHaveCSS("cursor", "auto");
  await expect(page.locator("body")).toHaveCSS("cursor", "auto");
  await expect(page.locator(".astock-route")).toHaveCSS("cursor", "auto");
  expect((await cursorUnderPointer(page, page.locator("#ps-title span").last())).cursor).toBe("text");
  expect((await cursorUnderPointer(page, page.locator('header a[aria-label="AXIS Home"]'))).cursor).toBe("pointer");
  const image = page.locator(".ps-preview-image");
  await image.scrollIntoViewIfNeeded();
  await expect.poll(() => image.evaluate((element: HTMLImageElement) => element.naturalWidth)).toBeGreaterThan(0);
  expect((await cursorUnderPointer(page, image)).cursor).toBe("auto");
  expect((await cursorUnderPointer(page, page.getByRole("tab").nth(1))).cursor).toBe("pointer");
  const next = page.getByRole("button", { name: "Próxima tela", exact: true });
  await next.scrollIntoViewIfNeeded();
  expect((await cursorUnderPointer(page, next)).cursor).toBe("pointer");
  // Test-only elements verify native contextual cursors without adding product UI.
  await page.locator(".astock-route").evaluate(root => {
    const canvas = document.createElement("canvas"); canvas.id = "cursor-test-canvas"; canvas.width = 120; canvas.height = 60;
    const field = document.createElement("textarea"); field.id = "cursor-test-field"; field.setAttribute("aria-label", "Campo de teste");
    root.append(canvas, field);
  });
  expect((await cursorUnderPointer(page, page.locator("#cursor-test-canvas"))).cursor).toBe("auto");
  expect((await cursorUnderPointer(page, page.locator("#cursor-test-field"))).cursor).toBe("text");
  await page.locator("#cursor-test-canvas, #cursor-test-field").evaluateAll(elements => elements.forEach(element => element.remove()));
});

for (const width of [320, 390, 768, 1024, 1366, 1920]) {
  test(`navbar, cover and preview remain separated at ${width}px in both themes`, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 1920 ? 1080 : 1000 });
    await page.goto("/astock");
    const glass = page.locator("header .axis-nav-glass").first();
    for (const theme of ["dark", "light"]) {
      if (theme === "light") await toggleProductTheme(page);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      const nav = await glass.boundingBox();
      const title = await page.locator("#ps-title").boundingBox();
      expect(title!.y).toBeGreaterThan(nav!.y + nav!.height);
      const actions = await page.locator(".ps-hero-buttons").boundingBox();
      expect(actions!.x).toBeGreaterThanOrEqual(0);
      expect(actions!.x + actions!.width).toBeLessThanOrEqual(width);
      const panel = await page.locator(".ps-preview-panel").boundingBox();
      expect(panel!.x).toBeGreaterThanOrEqual(0);
      expect(panel!.x + panel!.width).toBeLessThanOrEqual(width);
      await expect(page.locator(".ps-preview-image")).toHaveCSS("object-fit", "contain");
      if ([390, 1920].includes(width)) await page.screenshot({ path: path.join(artifactDirectory, `astock-${width}-${theme}.png`) });
    }
    await useEnglishInProduct(page);
    await expect(page.locator("#visao-geral").getByRole("link", { name: "Download in preparation", exact: true })).toBeVisible();
  });
}

test("existing mobile menu opens, translates, changes theme and navigates on the first tap", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" });
  const page = await context.newPage();
  await page.goto("/astock");
  await page.getByRole("button", { name: "Abrir menu", exact: true }).tap();
  await expect(page.getByRole("navigation", { name: "Navegação mobile" }).getByRole("link")).toHaveCount(4);
  await page.getByRole("button", { name: "Ativar modo claro", exact: true }).tap();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.getByRole("button", { name: "EN", exact: true }).tap();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await page.getByRole("button", { name: "Abrir menu", exact: true }).tap();
  await page.getByRole("navigation", { name: "Navegação mobile" }).getByRole("link", { name: "Features", exact: true }).tap();
  await expect(page).toHaveURL(/\/astock#funcionalidades$/);
  await expect(page.locator("#funcionalidades")).toBeFocused();
  await context.close();
});
