import { test, expect } from "@playwright/test";

const paths = ["/", "/axisclipes", "/privacidade", "/termos"];

test("public routes and baseline response headers are present", async ({ request }) => {
  for (const path of paths) {
    const response = await request.get(path);
    expect(response.status(), path).toBe(200);
    const headers = response.headers();
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["x-frame-options"]).toBe("DENY");
    expect(headers["referrer-policy"]).toBe("no-referrer");
    expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
    expect(headers["x-powered-by"]).toBeUndefined();
  }
  expect((await request.get("/docs/auditoria/TERMOS_DE_USO_RASCUNHO.md")).status()).toBe(404);
});

test("public documents describe the site without publishing app audit or commercial proposals", async ({ page }) => {
  for (const path of ["/privacidade", "/termos", "/axisclipes"]) {
    const errors: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    // Espera a rede terminar: trocar de página com uma chamada em curso faz o WebKit
    // registrar o corte como erro de página.
    await page.goto(path, { waitUntil: "networkidle" });
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.locator("body")).not.toContainText(/MINUTA PARA REVISÃO|relatório recebido|campos pendentes|REQUIRES_REVIEW|OLLAMA_URL|30 dias de inatividade/i);
    const links = await page.locator('a[href^="mailto:"]').evaluateAll(items => items.map(item => item.getAttribute("href")));
    expect(links.length).toBeGreaterThan(0);
    expect(links.every(href => href === "mailto:engineeraxisltda@gmail.com")).toBeTruthy();
    expect(errors).toEqual([]);
  }
  await page.goto("/privacidade");
  await expect(page.locator("article")).toContainText("Google Fonts");
  await expect(page.locator("article")).toContainText("Vercel");
  await expect(page.locator("article")).toContainText("localStorage");
});

test("language, theme, and document navigation preserve user choices", async ({ page }) => {
  await page.goto("/privacidade");
  await page.getByRole("button", { name: "Switch language to English" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Website privacy");
  await page.getByRole("button", { name: "Toggle color theme" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Website privacy");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.locator("article").getByRole("link", { name: "Website terms", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Website terms");
});

test("briefing is only handed to WhatsApp after an explicit submit and is not sent to a site endpoint", async ({ page }) => {
  const submissions: string[] = [];
  page.on("request", request => {
    if (request.method() !== "GET") submissions.push(request.url());
  });
  await page.addInitScript(() => {
    const state = window as unknown as { briefingPopups: unknown[][] };
    state.briefingPopups = [];
    window.open = (...args) => { state.briefingPopups.push(args); return null; };
  });
  await page.goto("/");
  // Etapa 1: um toque escolhe o que criar e já avança.
  // Etapa 2: só o nome é obrigatório; os desafios são opcionais.
  const submit = page.getByRole("button", { name: "Receber meu orçamento grátis" });
  // Repete o toque até a página ficar interativa.
  await expect(async () => {
    if (!await submit.isVisible()) await page.getByRole("button", { name: /^Um sistema/ }).click({ timeout: 2000 });
    await expect(submit).toBeVisible({ timeout: 1500 });
  }).toPass();
  await submit.click();
  await expect(page.getByText("Informe seu nome.")).toBeVisible();
  await page.getByRole("button", { name: "Falta de tempo" }).click();
  await page.getByRole("button", { name: "Muito trabalho manual" }).click();
  await expect(page.getByRole("button", { name: "Falta de tempo" })).toHaveAttribute("aria-pressed", "true");
  await page.locator("#briefing-name").fill("Teste <script> & revisão");
  await expect(page.locator("#briefing-privacy")).toContainText("compartilha o texto preenchido");
  expect(await page.evaluate(() => (window as unknown as { briefingPopups: unknown[][] }).briefingPopups)).toHaveLength(0);
  await page.locator("#briefing-name").press("Enter");
  const popups = await page.evaluate(() => (window as unknown as { briefingPopups: string[][] }).briefingPopups);
  expect(popups).toHaveLength(1);
  const destination = new URL(popups[0][0]);
  expect(destination.origin).toBe("https://wa.me");
  expect(destination.pathname).toBe("/5511969034443");
  const sent = destination.searchParams.get("text") || "";
  expect(sent).toContain("Teste <script> & revisão");
  expect(sent).toContain("Falta de tempo, Muito trabalho manual");
  expect(sent).toContain("Preciso de: Um sistema");
  expect(popups[0][2]).toBe("noopener,noreferrer");
  expect(page.url()).not.toContain("Teste");
  // Etapa 3: recompensa com o convite para o jogo.
  await expect(page.getByText("Você ganhou uma jogada valendo desconto real.")).toBeVisible();
  expect(submissions).toEqual([]);
  await expect(page.locator('a[href="mailto:engineeraxisltda@gmail.com"]').first()).toBeAttached();
  await expect(page.locator('a[href="https://instagram.com/axis"], a[href="https://linkedin.com/company/axis"], a[href="mailto:contato@axis.dev"]')).toHaveCount(0);
});

test("website remains usable when local storage is blocked", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.addInitScript(() => {
    Storage.prototype.getItem = () => { throw new DOMException("Storage blocked", "SecurityError"); };
    Storage.prototype.setItem = () => { throw new DOMException("Storage blocked", "SecurityError"); };
  });
  await page.goto("/privacidade");
  await page.getByRole("button", { name: "Switch language to English" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Website privacy");
  expect(errors).toEqual([]);
});

test("browser storage and automatic third-party connections match the public notice", async ({ page, context, baseURL }, testInfo) => {
  const external = new Set<string>();
  const siteOrigin = new URL(baseURL!).origin;
  page.on("request", request => {
    const url = new URL(request.url());
    if (url.origin !== siteOrigin) external.add(url.hostname);
  });
  for (const path of paths) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  }
  await expect.poll(() => page.evaluate(() => Object.keys(localStorage).sort())).toEqual(["axis-language", "axis-theme"]);
  expect(await context.cookies()).toEqual([]);
  expect([...external].every(host => ["fonts.googleapis.com", "fonts.gstatic.com"].includes(host))).toBeTruthy();
  await testInfo.attach("external-connections", { body: JSON.stringify([...external].sort()), contentType: "application/json" });
});

for (const width of [360, 768, 1440]) {
  test(`public pages fit a ${width}px viewport and product images load`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const path of ["/privacidade", "/termos", "/axisclipes"]) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    }
    const image = page.locator('img[alt*="Tela do AXIS CLIPES"]');
    await expect.poll(() => image.evaluate((element: HTMLImageElement) => element.naturalWidth)).toBeGreaterThan(0);
    await page.getByRole("button", { name: "Alternar tema de cores" }).click();
    await expect.poll(() => image.evaluate((element: HTMLImageElement) => element.currentSrc)).toContain("Bright");
    await expect.poll(() => image.evaluate((element: HTMLImageElement) => element.naturalWidth)).toBeGreaterThan(0);
    await expect(page.getByRole("link", { name: /download|comprar|assinar/i })).toHaveCount(0);
  });
}

for (const viewport of [{ width: 320, height: 568 }, { width: 390, height: 664 }, { width: 820, height: 1180 }]) {
  test(`quote path stays on screen on a ${viewport.width}px touch device`, async ({ browser, baseURL }) => {
    const context = await browser.newContext({ viewport, baseURL, hasTouch: true, isMobile: true });
    const page = await context.newPage();
    await page.addInitScript(() => { window.open = () => null; });
    await page.goto("/");
    // O botão principal aparece sem rolar e leva direto às opções.
    const quote = page.getByRole("link", { name: "Pedir orçamento grátis" });
    await expect(quote).toBeInViewport({ ratio: 1 });
    await quote.tap();
    await expect(page.getByRole("heading", { name: "O que você quer criar?" })).toBeInViewport();
    // Cada etapa abre com o título visível, mesmo tocando na última opção.
    await page.getByRole("button", { name: /^Ainda não sei/ }).tap();
    await expect(page.getByRole("heading", { name: "Só falta o seu nome." })).toBeInViewport();
    await expect(page.locator("#briefing-name")).toBeInViewport();
    await page.locator("#briefing-name").fill("Teste");
    await page.getByRole("button", { name: "Receber meu orçamento grátis" }).tap();
    await expect(page.locator(".rd-reward-title")).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    await context.close();
  });
}
