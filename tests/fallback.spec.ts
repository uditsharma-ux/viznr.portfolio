import { expect, test } from "@playwright/test";
import { live, open, routes } from "./helpers";

test("reduced motion gives a still, complete page", async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: "reduce", viewport: { width: 1280, height: 720 } });
  const page = await context.newPage();
  await live(page, "/");
  await expect(page.locator("html")).toHaveClass(/is-static/);
  await expect(page.locator("#stage")).toBeHidden();
  const bg = await page.locator(".hero__box").evaluate((e) => getComputedStyle(e).backgroundImage);
  expect(bg).toContain("/stills/hero.webp");
  for (const [block, words] of [[".goal__title", /Where everyday/], [".lines", /To\s*a\s*product\s*people\s*can\s*use/i], [".end__title", /something useful\./]] as const) {
    const line = page.locator(block);
    await line.scrollIntoViewIfNeeded();
    await expect(line).toBeVisible();
    await expect(line).toHaveText(words);
  }
  await context.close();
});

test("no WebGL still shows the hero, the work and the way out", async ({ page }) => {
  await live(page, "/", "&nowebgl");
  await expect(page.locator("html")).toHaveClass(/no-gl/);
  expect(await page.locator(".hero__box").evaluate((e) => getComputedStyle(e).backgroundImage)).toContain("/stills/hero.webp");
  const cover = page.locator(".card__media img").first();
  await cover.scrollIntoViewIfNeeded();
  await expect.poll(() => cover.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(300);
  expect(await cover.evaluate((i) => getComputedStyle(i).opacity)).toBe("1");
});

test("missing artwork never traps anyone behind the counter", async ({ page }) => {
  await page.route(/\/(models|textures|work)\//, (r) => r.abort());
  await open(page, "/");
  await expect(page.locator(".loader")).toHaveCount(0);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test("the picture comes back after the graphics context is taken away", async ({ page }) => {
  await open(page, "/");
  const light = () =>
    page.evaluate(() => {
      const gl = document.querySelector<HTMLCanvasElement>("#stage")!.getContext("webgl2")!;
      window.__viznr.step(1 / 60);
      const px = new Uint8Array(200 * 100 * 4);
      gl.readPixels(gl.drawingBufferWidth / 2 - 100, gl.drawingBufferHeight / 2 - 50, 200, 100, gl.RGBA, gl.UNSIGNED_BYTE, px);
      return { mean: px.reduce((a, b) => a + b, 0) / px.length, lost: gl.isContextLost() };
    });
  const before = await light();
  expect(before.mean).toBeGreaterThan(70);
  await page.evaluate(() => {
    const w = window as unknown as { ext: WEBGL_lose_context };
    w.ext = document.querySelector<HTMLCanvasElement>("#stage")!.getContext("webgl2")!.getExtension("WEBGL_lose_context")!;
    w.ext.loseContext();
  });
  await expect.poll(async () => (await light()).lost).toBe(true);
  await page.evaluate(() => (window as unknown as { ext: WEBGL_lose_context }).ext.restoreContext());
  await expect.poll(async () => (await light()).lost).toBe(false);
  await expect.poll(async () => Math.abs((await light()).mean - before.mean)).toBeLessThan(14);
});

test("pages read in full without JavaScript", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 1280, height: 720 } });
  const page = await context.newPage();
  for (const r of routes) {
    await page.goto(r);
    await expect(page.locator(".loader")).toBeHidden();
    const h1 = page.getByRole("heading", { level: 1 });
    expect((await h1.innerText()).length).toBeGreaterThan(3);
    await expect(h1).toBeVisible();
  }
  await context.close();
});
