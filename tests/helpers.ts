import type { Page } from "@playwright/test";

type Engine = {
  started: boolean;
  dry: boolean;
  time: number;
  step(dt: number): void;
  jump(y: number): void;
  scroll: { y: number; max: number; progress: number };
};
declare global {
  interface Window {
    __vizrn: Engine;
  }
}

export const routes = ["/", "/about", "/projects", "/projects/linguistics", "/projects/moodtune", "/projects/claris", "/projects/fizzo", "/projects/visionx", "/contact"];

/** Opens a page with the frame loop under the test's control, past the loader. */
export async function open(page: Page, path: string, query = "") {
  await page.goto(`${path}?qa&q=low&dpr=1${query}`);
  await page.waitForFunction(() => window.__vizrn?.started);
  const limit = Date.now() + 60_000;
  while (await page.locator(".loader").count()) {
    if (Date.now() > limit) throw new Error(`The loader never left ${path}`);
    await step(page, 6, 1 / 20);
    await page.waitForTimeout(25);
  }
  // The header arrives and the page unlocks just after the loader has gone.
  await page.waitForFunction(() => !document.documentElement.classList.contains("is-locked"));
  await step(page, 60);
}

/** Clicks once nothing, such as the curtain between pages, is lying on top. */
export async function press(page: Page, selector: string) {
  await until(page, () =>
    page.evaluate((s) => {
      const el = document.querySelector(s)!;
      const r = el.getBoundingClientRect();
      const x = Math.min(innerWidth - 2, Math.max(2, r.x + r.width / 2));
      const y = Math.min(innerHeight - 2, Math.max(2, r.y + r.height / 2));
      return el.contains(document.elementFromPoint(x, y));
    }, selector),
  );
  await page.locator(selector).first().click();
}

export const step = (page: Page, frames: number, dt = 1 / 30) =>
  page.evaluate(
    ([n, d]) => {
      const e = window.__vizrn;
      for (let i = 0; i < n; i++) {
        e.dry = i < n - 1;
        e.step(d);
      }
      e.dry = false;
    },
    [frames, dt] as const,
  );

export const jump = (page: Page, y: number) => page.evaluate((v) => window.__vizrn.jump(v), y);

/** Opens a page that runs by itself and waits for the loader to leave. */
export async function live(page: Page, path: string, query = "") {
  await page.goto(`${path}?q=low&dpr=0.5${query}`);
  await page.locator(".loader").waitFor({ state: "detached", timeout: 60_000 });
}

/** Keeps frames coming until something becomes true. */
export async function until(page: Page, fn: () => Promise<boolean>, tries = 200) {
  for (let i = 0; i < tries; i++) {
    if (await fn()) return;
    await step(page, 4);
    await page.waitForTimeout(20);
  }
  throw new Error("Never settled");
}
