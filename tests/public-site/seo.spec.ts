import { test, expect, type Page } from "@playwright/test";

const structuredTypes = (page: Page) => page.locator('script[type="application/ld+json"]').evaluateAll(items =>
  items.flatMap(item => {
    const data = JSON.parse(item.textContent!);
    return (data["@graph"] ?? [data]).map((entry: { "@type": string }) => entry["@type"]);
  }));

test("home names the service and the city in title, description and main heading", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/sistemas.*Jundiaí/i);
  await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /Jundiaí/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Sites, sistemas e aplicativos em Jundiaí e região");
  expect(await structuredTypes(page)).toEqual(["ProfessionalService", "WebSite"]);
});

test("product pages describe the software and keep animated headings readable", async ({ page }) => {
  for (const path of ["/astock", "/axisclipes"]) {
    await page.goto(path);
    expect(await structuredTypes(page), path).toEqual(["SoftwareApplication", "BreadcrumbList"]);
  }
  await page.goto("/astock");
  await expect(page.getByRole("heading", { name: "Cada tela de perto", exact: true })).toHaveCount(1);
  expect(await page.locator("#ps-screens").textContent()).toBe("Cada tela de perto");
});

test("legal pages have a sharing image and unknown addresses get a 404 in Portuguese", async ({ page }) => {
  for (const path of ["/privacidade", "/termos"]) {
    await page.goto(path);
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute("content", /\/opengraph-image\.png$/);
  }
  const response = await page.goto("/endereco-que-nao-existe");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Página não encontrada");
  await page.getByRole("link", { name: "Ir para a página inicial" }).click();
  await expect(page).toHaveURL(/\/$/);
});
