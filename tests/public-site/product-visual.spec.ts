import { test, expect, type Page } from "@playwright/test";
import path from "node:path";
import { toggleProductTheme } from "./product-controls";

const artifactDirectory = path.resolve(__dirname, "../../../artifacts/axis-visual-20261112");

test("feature selection changes the capture and description and preserves modal focus", async ({ page }) => {
  await page.goto("/astock");
  const options = page.locator(".astock-feature-options");
  await options.getByRole("button", { name: /Importação de XML/ }).click();
  await expect(options.getByRole("button", { name: /Importação de XML/ })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".astock-feature-selected")).toContainText("A importação não comprova autenticidade fiscal");
  await expect(page.locator("#astock-feature-capture .software-gallery-stage img")).toHaveAttribute("alt", /Importação de XML/);
  await expect(options.locator('[aria-pressed="true"] svg')).toHaveCount(2);
  const gallery = page.getByRole("region", { name: "ASTOCK — funcionalidades: Capturas de tela" });
  await gallery.getByRole("button", { name: "6: Histórico de movimentações", exact: true }).click();
  await expect(page.locator(".astock-feature-selected")).toContainText("Consulte entradas, saídas e ajustes");
  const expand = gallery.getByRole("button", { name: "Ampliar imagens: ASTOCK — funcionalidades", exact: true });
  await expand.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Shift+Tab");
  expect(await dialog.evaluate(element => element.contains(document.activeElement))).toBe(true);
  await page.keyboard.press("Escape");
  await expect(expand).toBeFocused();
});

test("photographs keep their framing and layout fits landscape, 200% CSS zoom and enlarged text", async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto("/astock");
  const photo = page.locator(".astock-office-photo");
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
  const monitor = await page.locator(".astock-monitor").boundingBox();
  expect(monitor!.x).toBeGreaterThanOrEqual(0);
  expect(monitor!.x + monitor!.width).toBeLessThanOrEqual(1280);
  await page.getByRole("button", { name: "Prévia com meu vídeo" }).focus();
  await expect(page.getByRole("button", { name: "Prévia com meu vídeo" })).toBeFocused();
  await page.evaluate(() => { document.documentElement.style.zoom = "1"; document.documentElement.style.fontSize = "200%"; });
  await page.setViewportSize({ width: 320, height: 900 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

test("portfolio cards are touch-ready, fit mobile and keep all destinations", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/#portfolio");
  const panels = page.locator("#portfolio .rd-project");
  await expect(panels).toHaveCount(4);
  for (const panel of await panels.all()) {
    await panel.scrollIntoViewIfNeeded();
    await expect(panel.locator("a.rd-button")).toBeVisible();
    await expect(panel.locator("img")).toHaveCSS("object-fit", "contain");
    const bounds = await panel.boundingBox();
    expect(bounds!.x).toBeGreaterThanOrEqual(0);
    expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(360);
  }
  const card = page.getByRole("link", { name: "Ver projeto: ASTOCK", exact: true });
  await card.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/astock$/);
});

test("screenshot load errors offer recovery", async ({ page }) => {
  let fail = true;
  await page.route("**/_next/image?*", async route => {
    if (fail && decodeURIComponent(route.request().url()).includes("01-dashboard")) await route.abort();
    else await route.continue();
  });
  await page.goto("/astock");
  const error = page.locator(".astock-monitor .gallery-capture-error");
  await expect(error).toContainText("Não foi possível carregar a captura");
  fail = false;
  await error.getByRole("button", { name: "Tentar novamente" }).click();
  await expect(error).toHaveCount(0);
  await expect.poll(() => page.locator(".astock-monitor .software-gallery-stage img").evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
});

async function testVideo(page: Page) {
  // Synthetic test-only media, labelled explicitly. No application UI or public asset.
  const bytes = await page.evaluate(async () => {
    const canvas = document.createElement("canvas"); canvas.width = 320; canvas.height = 180;
    const ctx = canvas.getContext("2d")!;
    const stream = canvas.captureStream(10);
    const recorder = new MediaRecorder(stream, { mimeType: "video/webm" });
    const chunks: BlobPart[] = [];
    recorder.ondataavailable = event => chunks.push(event.data);
    const complete = new Promise<number[]>(resolve => { recorder.onstop = async () => resolve(Array.from(new Uint8Array(await new Blob(chunks, { type: "video/webm" }).arrayBuffer()))); });
    recorder.start();
    for (let i = 0; i < 30; i++) {
      ctx.fillStyle = i % 2 ? "#1a1d24" : "#212630"; ctx.fillRect(0, 0, 320, 180);
      ctx.fillStyle = "#f3f4f6"; ctx.font = "20px sans-serif"; ctx.fillText("TEST MEDIA ONLY", 40, 90);
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    recorder.stop(); stream.getTracks().forEach(track => track.stop());
    return complete;
  });
  return { name: "test-only.webm", mimeType: "video/webm", buffer: Buffer.from(bytes) };
}

test("local video plays with native controls, pauses, enters fullscreen and does not upload", async ({ page, browserName }) => {
  // O vídeo de teste é gerado com canvas.captureStream, que o WebKit não oferece.
  test.skip(browserName === "webkit", "canvas.captureStream indisponível no WebKit");
  const writes: string[] = [];
  page.on("request", request => { if (["POST", "PUT", "PATCH"].includes(request.method())) writes.push(request.url()); });
  await page.goto("/astock");
  await expect(page.locator("video")).toHaveCount(0);
  const file = await testVideo(page);
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Prévia com meu vídeo" }).click();
  await (await chooser).setFiles(file);
  const video = page.locator("video");
  await expect(video).toHaveAttribute("preload", "metadata");
  await expect(video).toHaveAttribute("playsinline", "");
  expect(await video.evaluate((element: HTMLVideoElement) => element.controls && element.paused && !element.autoplay)).toBe(true);
  await expect.poll(() => video.evaluate((element: HTMLVideoElement) => element.readyState)).toBeGreaterThanOrEqual(2);
  await video.hover();
  await expect(video).toHaveCSS("cursor", "auto");
  await video.evaluate((element: HTMLVideoElement) => element.play());
  await expect(page.locator(".astock-monitor")).toHaveClass(/is-playing/);
  await expect(page.locator(".astock-monitor .software-gallery-stage")).toHaveCSS("transform", "none");
  await video.evaluate((element: HTMLVideoElement) => { element.pause(); element.volume = .25; });
  expect(await video.evaluate((element: HTMLVideoElement) => element.paused && element.volume === .25)).toBe(true);
  await page.getByRole("button", { name: "Vídeo em tela cheia" }).click();
  await expect.poll(() => page.evaluate(() => document.fullscreenElement?.tagName)).toBe("VIDEO");
  await page.evaluate(() => document.exitFullscreen());
  await page.getByRole("button", { name: "Ver capturas", exact: true }).click();
  await expect(page.locator("video")).toHaveCount(0);
  await expect(page.locator(".astock-monitor .software-gallery-stage img")).toBeVisible();
  expect(writes).toEqual([]);
});

test("invalid local video offers retry and return to screenshots", async ({ page }) => {
  await page.goto("/astock");
  await page.locator('input[type="file"]').setInputFiles({ name: "broken.webm", mimeType: "video/webm", buffer: Buffer.from("invalid test media") });
  const error = page.locator(".astock-video-error");
  await expect(error).toContainText("Não foi possível reproduzir este vídeo");
  await error.getByRole("button", { name: "Tentar novamente" }).click();
  await expect(error).toBeVisible();
  await error.getByRole("button", { name: "Ver capturas" }).click();
  await expect(page.locator("video")).toHaveCount(0);
});

test("presentation works without WebGL and reduced motion, including a touch context", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" });
  const page = await context.newPage();
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = new Proxy(original, { apply(target, receiver, args) {
      if (String(args[0]).includes("webgl")) return null;
      return Reflect.apply(target, receiver, args);
    } });
  });
  await page.goto("/astock");
  await expect(page.locator(".astock-monitor .software-gallery-stage img")).toBeVisible();
  await expect(page.locator(".astock-monitor canvas")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Ativar movimento" })).not.toBeVisible();
  await page.getByRole("button", { name: "Ampliar imagens: ASTOCK", exact: true }).tap();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("button", { name: "Fechar galeria" }).tap();
  await expect(page.getByRole("dialog")).not.toBeVisible();
  await context.close();
});

test("capture the delivered mobile and desktop compositions", async ({ page }) => {
  for (const width of [390, 1920]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 1080 });
    await page.goto("/astock");
    await page.evaluate(() => localStorage.setItem("axis-theme", "dark"));
    await page.reload();
    await expect.poll(() => page.locator(".astock-monitor .software-gallery-stage img").evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
    for (const theme of ["dark", "light"]) {
      if (theme === "light") await toggleProductTheme(page);
      await expect.poll(() => page.locator(".astock-office-photo").evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
      await page.screenshot({ path: path.join(artifactDirectory, `astock-${width}-${theme}.png`) });
    }
    await page.goto("/#portfolio");
    await page.locator("#portfolio").scrollIntoViewIfNeeded();
    for (const image of await page.locator("#portfolio img").all()) await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
    await page.locator("#portfolio").screenshot({ path: path.join(artifactDirectory, `portfolio-${width}.png`) });
  }
});
