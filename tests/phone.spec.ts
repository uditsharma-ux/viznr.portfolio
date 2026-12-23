import { expect, test } from "@playwright/test";
import { open, step } from "./helpers";

test("the menu fills the phone, locks the page and lets go", async ({ page }) => {
  await open(page, "/");
  const button = page.locator(".menu-btn");
  await button.tap();
  await step(page, 80);
  const box = (await page.locator("#menu").boundingBox())!;
  expect(box.width).toBeGreaterThan(page.viewportSize()!.width * 0.95);
  for (const link of await page.locator(".menu__links a").all()) expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await button.tap();
  await step(page, 80);
  await expect(page.locator("#menu")).toBeHidden();
  await page.evaluate(() => window.__vizrn.jump(1200));
  await step(page, 10);
  expect(await page.evaluate(() => window.__vizrn.scroll.y)).toBe(1200);
});

test("sideways sections stack on a phone", async ({ page }) => {
  await open(page, "/projects/claris");
  await expect(page.locator("html.is-wide")).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
