import { expect, test, type Page } from "@playwright/test";
import { jump, open, step } from "./helpers";

/** Everything the scroll position decides on the home page, as numbers. */
const pose = (page: Page) =>
  page.evaluate(() => {
    const at = (s: string) => {
      const el = document.querySelector(s) as HTMLElement;
      if (getComputedStyle(el).visibility === "hidden") return "hidden";
      const r = el.getBoundingClientRect();
      const c = getComputedStyle(el);
      return [r.x, r.y, r.width, r.height, Number(c.opacity)].map((v) => Math.round(v * 10) / 10);
    };
    return { reel: at("[data-reel-media]"), flow: at("[data-goal-flow]"), tablet: at("[data-goal-tablet]"), said: at(".say--a"), then: at(".say--b"), last: at(".say--c"), skirt: at(".lx__piece[data-slot=bottom]"), top: at(".lx__piece[data-slot=top]"), end: at(".end__in"), light: getComputedStyle(document.querySelector(".lx__pin")!).color };
  });

test("the page is as long as the shot it is cut to", async ({ page }) => {
  await open(page, "/");
  const screens = await page.evaluate(() => window.__vizrn.scroll.max / innerHeight);
  expect(screens).toBeGreaterThan(56);
  expect(screens).toBeLessThan(68);
});

test("scrolling back undoes scrolling forward", async ({ page }) => {
  await open(page, "/");
  const max = await page.evaluate(() => window.__vizrn.scroll.max);
  const stops = [0, 0.03, 0.05, 0.085, 0.11, 0.13, 0.17, 0.32, 0.36, 0.4, 0.6, 0.8, 0.94].map((p) => Math.round(p * max));
  const down: unknown[] = [];
  for (const y of stops) {
    await jump(page, y);
    await step(page, 45);
    down.push(await pose(page));
  }
  for (const y of stops.toReversed()) {
    await jump(page, y);
    await step(page, 45);
    expect(await pose(page), `at ${y}px`).toEqual(down[stops.indexOf(y)]);
  }
});

test("the wheel eases the page, and a throw to the end and back survives", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await open(page, "/");
  await page.mouse.move(600, 400);
  await page.mouse.wheel(0, 900);
  const path: number[] = [];
  for (let i = 0; i < 12; i++) {
    await step(page, 3);
    path.push(await page.evaluate(() => window.__vizrn.scroll.y));
  }
  expect(path[0]).toBeGreaterThan(0);
  expect(path[0]).toBeLessThan(500);
  for (let i = 1; i < path.length; i++) expect(path[i]).toBeGreaterThanOrEqual(path[i - 1]);
  const max = await page.evaluate(() => window.__vizrn.scroll.max);
  for (const p of [1, 0, 0.7, 0.2, 0.95, 0.4, 0]) {
    await jump(page, p * max);
    await step(page, 2);
  }
  await step(page, 30);
  expect(await page.evaluate(() => window.__vizrn.scroll.y)).toBe(0);
  expect(errors).toEqual([]);
});

test("keyboard scrolling and in-page links still work", async ({ page }) => {
  await open(page, "/about");
  await page.keyboard.press("End");
  await step(page, 90);
  await expect.poll(() => page.evaluate(() => (window.__vizrn.step(1 / 30), window.__vizrn.scroll.progress))).toBeGreaterThan(0.98);
  await open(page, "/about");
  await page.goto("/about?qa&q=low#experience");
  await page.waitForFunction(() => window.__vizrn?.started);
  await expect.poll(() => page.evaluate(() => (window.__vizrn.step(1 / 30), window.__vizrn.scroll.y))).toBeGreaterThan(2000);
});
