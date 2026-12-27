import { test, expect, type Page } from "@playwright/test";

const sections = ["inicio", "sobre", "proposta", "servicos", "contato", "final"];
const video = (page: Page, name: string) => page.locator(name === "final" ? ".rd-closing video" : `#${name} video`);
async function showVideo(page: Page, name: string) {
  await video(page, name).evaluate(element => element.scrollIntoView({ block: "center", behavior: "instant" }));
  await expect(video(page, name)).toHaveAttribute("src", new RegExp(`/videos/${name}-`), { timeout: 15_000 });
}

test("every section except projects has a described video without controls", async ({ page }) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await expect(page.locator("main video")).toHaveCount(sections.length);
  await expect(page.locator("#portfolio video")).toHaveCount(0);
  for (const name of sections) {
    await showVideo(page, name);
    if (name === "inicio") await expect(video(page, name)).toHaveAttribute("aria-hidden", "true");
    else await expect(video(page, name)).toHaveAttribute("aria-label", /^Vídeo sem som/);
    await expect(video(page, name)).not.toHaveAttribute("controls");
    await expect(video(page, name).locator("xpath=following-sibling::button")).toHaveCount(0);
  }
});

test("all video files are served", async ({ request }) => {
  const files = sections.flatMap(name => (name === "inicio" ? [""] : ["-pt", "-en"]).flatMap(language => ["dark", "light"].flatMap(theme =>
    (name === "inicio" ? ["mp4"] : ["mp4", "webp"]).map(type => `/videos/${name}${language}-${theme}.${type}`))));
  for (const file of files) expect((await request.head(file)).status(), file).toBe(200);
});

test("videos stay on the cover when reduced motion is on", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  for (const name of sections) {
    await showVideo(page, name);
    await expect(video(page, name)).toHaveAttribute("preload", "none");
    await page.waitForTimeout(300);
    expect(await video(page, name).evaluate((element: HTMLVideoElement) => element.paused), name).toBe(true);
  }
});

// Player simulado: o navegador dos testes pode não ter o codec H.264.
async function fakePlayer(page: Page) {
  await page.addInitScript(() => {
    const state = new WeakMap<HTMLMediaElement, boolean>();
    Object.defineProperty(HTMLMediaElement.prototype, "paused", { get() { return !state.get(this); } });
    HTMLMediaElement.prototype.play = async function () { state.set(this, true); this.dispatchEvent(new Event("play")); };
    HTMLMediaElement.prototype.pause = function () { if (state.get(this)) { state.set(this, false); this.dispatchEvent(new Event("pause")); } };
  });
}
const paused = (page: Page, name: string) => video(page, name).evaluate((element: HTMLVideoElement) => element.paused);

test("videos start by themselves, stop off screen and start again", async ({ page }) => {
  await fakePlayer(page);
  // A configuração dos testes liga "reduzir movimento"; aqui o início automático precisa valer.
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  for (const name of sections) {
    await showVideo(page, name);
    await expect.poll(() => paused(page, name), { message: name, timeout: 15_000 }).toBe(false);
  }
  await expect.poll(() => paused(page, "sobre")).toBe(true);

  await showVideo(page, "sobre");
  await expect.poll(() => paused(page, "sobre")).toBe(false);
});

test("videos follow the saved theme and language", async ({ page }) => {
  await page.addInitScript(() => { localStorage.setItem("axis-theme", "light"); localStorage.setItem("axis-language", "en"); });
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  await showVideo(page, "sobre");
  await expect(video(page, "sobre")).toHaveAttribute("src", "/videos/sobre-en-light.mp4");
  await expect(video(page, "sobre")).toHaveAttribute("aria-label", /^Silent video/);
});
