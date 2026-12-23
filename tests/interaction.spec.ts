import { expect, test } from "@playwright/test";
import { live, open, press, step, until } from "./helpers";

test("the menu opens, traps focus, closes on Escape and keeps the scroll position", async ({ page }) => {
  await open(page, "/projects");
  await page.evaluate(() => window.__vizrn.jump(500));
  await step(page, 30);
  const button = page.getByRole("button", { name: "Menu", exact: false });
  await button.click();
  await step(page, 60);
  await expect(button).toHaveAttribute("aria-expanded", "true");
  const nav = page.getByRole("navigation", { name: "Main" });
  await expect(nav.getByRole("link")).toHaveText(["Home", "About", "Projects", "Experience", "Contact"]);
  for (let i = 0; i < 14; i++) {
    await page.keyboard.press("Tab");
    expect(await page.evaluate(() => !!document.activeElement?.closest("#menu, .menu-btn"))).toBe(true);
  }
  await page.keyboard.press("Escape");
  await step(page, 60);
  await expect(button).toHaveAttribute("aria-expanded", "false");
  await expect(button).toBeFocused();
  await expect(nav).toBeHidden();
  expect(Math.round(await page.evaluate(() => window.__vizrn.scroll.y))).toBe(500);
});

test("opening a project, then Back, returns to the same place", async ({ page }) => {
  await open(page, "/projects");
  await page.evaluate(() => window.__vizrn.jump(900));
  await step(page, 30);
  await page.locator('a[href="/projects/claris"]').first().click();
  await until(page, async () => page.url().includes("/projects/claris"));
  await step(page, 60);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/CLARIS/);
  expect(await page.evaluate(() => window.__vizrn.scroll.y)).toBe(0);
  await page.goBack();
  await until(page, async () => !page.url().includes("claris"));
  await step(page, 20);
  await expect.poll(() => page.evaluate(() => (window.__vizrn.step(1 / 30), Math.round(window.__vizrn.scroll.y)))).toBe(900);
});

test("reaching the end does not change page; pushing on does, and it can be clicked", async ({ page }) => {
  await open(page, "/projects/fizzo");
  await page.evaluate(() => window.__vizrn.jump(window.__vizrn.scroll.max));
  await step(page, 60);
  await page.mouse.move(600, 300);
  await page.mouse.wheel(0, 120);
  await step(page, 90);
  expect(page.url()).toContain("/projects/fizzo");
  for (let i = 0; i < 60 && page.url().includes("fizzo"); i++) {
    await page.mouse.wheel(0, 240);
    await step(page, 4);
    await page.waitForTimeout(16);
  }
  await until(page, async () => page.url().includes("/projects/visionx"));
  await step(page, 60);
  await page.evaluate(() => window.__vizrn.jump(window.__vizrn.scroll.max));
  await step(page, 60);
  await press(page, ".next a, a.next");
  await until(page, async () => page.url().includes("/projects/linguistics"));
});

test("sound starts off and the choice is remembered", async ({ page }) => {
  await open(page, "/projects");
  const button = page.locator(".header .sound");
  await expect(button).toHaveAttribute("aria-label", "Turn sound on");
  await button.click();
  await step(page, 10);
  await expect(button).toHaveAttribute("aria-label", "Turn sound off");
  await open(page, "/projects");
  await page.mouse.click(400, 400);
  await step(page, 10);
  await expect(button).toHaveAttribute("aria-pressed", "true");
});

test("the showreel plays, pauses, seeks, mutes and closes", async ({ page }) => {
  await live(page, "/", "&reduced");
  const open = page.getByRole("button", { name: /^Play reel/i });
  await open.scrollIntoViewIfNeeded();
  await open.click();
  const dialog = page.getByRole("dialog", { name: /showreel/ });
  await expect(dialog).toBeVisible();
  const video = dialog.locator("video");
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.duration)).toBeGreaterThan(30);
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(0.2);
  await dialog.getByRole("button", { name: "Pause" }).click();
  expect(await video.evaluate((v: HTMLVideoElement) => v.paused)).toBe(true);
  await dialog.getByRole("slider").fill("12");
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(11);
  const sound = dialog.getByRole("button", { name: /Turn film sound/ });
  const before = await video.evaluate((v: HTMLVideoElement) => v.muted);
  await sound.click();
  expect(await video.evaluate((v: HTMLVideoElement) => v.muted)).toBe(!before);
  await expect(dialog.getByRole("button", { name: "Toggle full screen" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(open).toBeFocused();
});

test("the flagship keeps the skirt from morning to night, and prices are the product's own", async ({ page }) => {
  await open(page, "/");
  const at = (t: number) =>
    page.evaluate((k) => {
      const g = document.querySelector<HTMLElement>("[data-lx]")!;
      window.__vizrn.jump(g.getBoundingClientRect().top + scrollY + k * (g.offsetHeight - innerHeight));
    }, t);
  const seen = () => page.locator(".lx__piece").evaluateAll((all) => all.filter((e) => getComputedStyle(e).visibility === "visible").map((e) => (e as HTMLElement).dataset.id));
  await at(0.41);
  await step(page, 40);
  await expect(page.locator("[data-lx-total]")).toHaveText("₹5,696");
  await expect(page.locator("[data-lx-match]")).toHaveText("99");
  expect(await seen()).toEqual(["g-maxi-skirt", "g-cardigan", "g-polo-shirt", "g-ballet-flats"]);

  // the clock is the scroll: moving one moves the other
  const before = await page.evaluate(() => scrollY);
  await page.locator("#lx-hour").fill("1200");
  await step(page, 40);
  expect(await page.evaluate(() => scrollY)).toBeGreaterThan(before + 400);
  await expect(page.locator("[data-lx-clock]")).toHaveText("20:00");
  await expect(page.locator("[data-lx-total]")).toHaveText("₹10,296");
  await expect(page.locator("[data-lx-match]")).toHaveText("93");
  expect(await seen()).toEqual(["g-maxi-skirt", "g-ballet-flats", "g-wool-coat", "g-silk-camisole"]);

  await page.getByRole("button", { name: /^Swap the Silk Camisole/ }).click();
  await step(page, 40);
  await expect(page.locator(".lx__said")).toContainText("match");
  expect(await seen()).not.toContain("g-silk-camisole");
  expect(await seen()).toContain("g-maxi-skirt");
});

test("copying the email confirms it", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await live(page, "/contact", "&reduced");
  await page.getByRole("button", { name: /copy email/i }).click();
  await expect(page.getByRole("button", { name: /copied/i })).toBeVisible();
  const mail = await page.locator('a[href^="mailto:"]').first().getAttribute("href");
  expect(`mailto:${await page.evaluate(() => navigator.clipboard.readText())}`).toBe(mail);
});

test("the LINGUISTICS demo locks, swaps, respects the budget and recovers", async ({ page }) => {
  await live(page, "/projects/linguistics", "&reduced");
  const demo = page.locator(".demo");
  const rupees = async () => Number((await demo.locator(".demo__sum dd").first().innerText()).replace(/\D/g, ""));
  const pieces = () => demo.locator(".demo__board > li .demo__img img").evaluateAll((all) => all.map((i) => i.getAttribute("alt")));
  await expect(demo.getByRole("button", { name: "Locked Pleated Maxi Skirt" })).toBeVisible();
  const day = await pieces();
  await demo.locator(".demo__plans button").nth(1).click();
  const night = await pieces();
  expect(night).not.toEqual(day);
  expect(night.filter((x) => day.includes(x)).join()).toContain("Skirt");
  const swap = demo.locator(".demo__board > li:not(.is-locked)").first().getByRole("button", { name: /^Swap/ });
  await swap.click();
  await demo.locator(".demo__alts button:not([disabled])").first().click();
  await expect(demo.locator("p[role=status]")).toContainText("Swapped in");
  expect(await pieces()).not.toEqual(night);
  await demo.getByRole("slider").fill("2000");
  const raise = demo.getByRole("button", { name: /Raise the budget/ });
  await expect(raise).toBeVisible();
  await raise.click();
  const budget = Number((await demo.locator("output").innerText()).replace(/\D/g, ""));
  expect(await rupees()).toBeLessThanOrEqual(budget);
  expect((await pieces()).join()).toContain("Skirt");
  await demo.getByRole("button", { name: "Start again" }).click();
  expect(await pieces()).toEqual(night);
});
