import { test, expect } from "@playwright/test";
import { toggleProductTheme } from "./product-controls";
import path from "node:path";

const destinations = [
  ["Visão geral", "visao-geral"], ["Funcionalidades", "funcionalidades"],
  ["Como funciona", "como-funciona"], ["Download", "download"],
];
const artifacts = path.resolve(__dirname, "../../../artifacts/axis-contextual-navigation-20261112");

for (const width of [320, 390, 768, 1024, 1366, 1920]) {
  test(`single contextual navbar keeps anchors visible at ${width}px in both themes`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/astock");
    await expect(page.locator("header")).toHaveCount(1);
    await expect(page.locator(".astock-section-nav")).toHaveCount(0);
    expect(await page.locator(".astock-route nav").evaluateAll(nodes => nodes.every(node => node.closest("header")))).toBe(true);
    const header = page.locator("header");
    await expect(page.locator("html")).toHaveCSS("cursor", "auto");
    for (const theme of ["dark", "light"]) {
      if (theme === "light") await toggleProductTheme(page);
      await page.evaluate(() => window.scrollTo(0, 0));
      for (const [label, id] of destinations) {
        const link = header.getByRole("link", { name: label, exact: true });
        if (!await link.isVisible()) await header.getByRole("button", { name: "Abrir menu", exact: true }).click();
        await link.click();
        await expect(page).toHaveURL(new RegExp(`#${id}$`));
        const target = page.locator(`#${id}`);
        await expect(target).toBeFocused();
        await expect.poll(async () => {
          const bar = await header.boundingBox();
          const box = await target.boundingBox();
          return box!.y - (bar!.y + bar!.height);
        }).toBeGreaterThanOrEqual(16);
        if (!await link.isVisible()) await header.getByRole("button", { name: "Abrir menu", exact: true }).click();
        await expect(link).toHaveAttribute("aria-current", "location");
        await expect(link).toHaveCSS("text-decoration-line", "underline");
        const close = header.getByRole("button", { name: "Fechar menu", exact: true });
        if (await close.isVisible()) await close.click();
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      }
      await page.evaluate(() => window.scrollTo(0, 0));
      if ([390, 1920].includes(width)) await page.screenshot({ path: path.join(artifacts, `astock-${width}-${theme}.png`) });
    }
  });
}

test("header height is measured after resizing, menu opening, and enlarged text", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/astock");
  async function checkSpace() {
    await expect.poll(() => page.evaluate(() => {
      const header = document.querySelector("header")!;
      const main = document.querySelector(".axis-product-shell")!;
      return Math.abs(parseFloat(getComputedStyle(main).paddingTop) - (header as HTMLElement).offsetHeight - 24);
    })).toBeLessThan(2);
  }
  await checkSpace();
  await page.getByRole("button", { name: "Abrir menu", exact: true }).click();
  await checkSpace();
  const menu = page.getByRole("navigation", { name: "Navegação mobile" });
  await expect(menu).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(menu).not.toBeVisible();
  await expect(page.getByRole("button", { name: "Abrir menu", exact: true })).toBeFocused();
  await checkSpace();
  await page.evaluate(() => { document.documentElement.style.fontSize = "200%"; });
  await checkSpace();
  await page.setViewportSize({ width: 1366, height: 900 });
  await checkSpace();
  await page.locator("header").evaluate(element => { (element as HTMLElement).style.paddingBottom = "28px"; });
  await checkSpace();
  await page.getByRole("link", { name: "Funcionalidades", exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#funcionalidades")).toBeFocused();
  const bar = await page.locator("header").boundingBox();
  const target = await page.locator("#funcionalidades").boundingBox();
  expect(target!.y).toBeGreaterThan(bar!.y + bar!.height);
});

test("current section follows manual scrolling without another navbar", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto("/astock");
  await page.locator("#como-funciona").scrollIntoViewIfNeeded();
  await page.evaluate(() => {
    const section = document.getElementById("como-funciona")!;
    const header = document.querySelector("header")!;
    window.scrollTo(0, section.getBoundingClientRect().top + scrollY - header.getBoundingClientRect().bottom - 16);
  });
  await expect(page.locator('header a[href="#como-funciona"]')).toHaveAttribute("aria-current", "location");
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(page.locator('header a[href="#visao-geral"]')).toHaveAttribute("aria-current", "location");
});
