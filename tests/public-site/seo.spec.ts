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

test("the website service page is plain text, public and linked from the footer", async ({ page, request }) => {
  const path = "/criacao-de-sites-em-jundiai";
  expect(await (await request.get("/sitemap.xml")).text()).toContain(path);
  await page.goto("/privacidade");
  await expect(page.locator(".ed-footer").getByRole("link", { name: "Criação de sites em Jundiaí" })).toHaveAttribute("href", path);
  await page.goto(path);
  await expect(page).toHaveTitle(/Criação de sites em Jundiaí/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Criação de sites em Jundiaí");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", new RegExp(`${path}$`));
  await expect(page.locator('meta[name="robots"][content*="noindex"]')).toHaveCount(0);
  await expect(page.locator("main :is(img, video, canvas, svg)")).toHaveCount(0);
  expect(await structuredTypes(page)).toEqual(["Service", "BreadcrumbList"]);
  // O texto que o buscador lê no HTML é o mesmo que a pessoa vê.
  const html = await (await request.get(path)).text();
  for (const paragraph of await page.locator("main :is(p, li, h2, h3)").all()) await expect(paragraph).toBeVisible();
  expect(html).toContain("web designer em Jundiaí");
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
