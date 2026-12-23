import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { live, routes } from "./helpers";

const sizes = [[1920, 1080], [1440, 900], [1366, 768], [1024, 768], [768, 1024], [430, 932], [390, 844], [375, 812], [360, 800], [844, 390]] as const;

for (const route of routes) {
  test(`${route} fits every size, and passes axe`, async ({ page }, info) => {
    const wide = info.project.name === "desktop";
    await live(page, route, "&reduced");
    for (const [w, h] of sizes) {
      if (w > 900 !== wide) continue;
      await page.setViewportSize({ width: w, height: h });
      await page.waitForTimeout(120);
      const over = await page.evaluate(() => {
        const vw = document.documentElement.clientWidth;
        const clipped = (el: Element): boolean => {
          for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) if (/hidden|clip|auto|scroll/.test(getComputedStyle(p).overflowX)) return true;
          return false;
        };
        const wide = [...document.querySelectorAll("h1, h2, h3, p, a, button, img, li, dd")].filter((e) => {
          const r = e.getBoundingClientRect();
          return r.width > 0 && r.right > vw + 1 && !clipped(e);
        });
        return { page: document.documentElement.scrollWidth - vw, items: wide.slice(0, 4).map((e) => `${e.tagName}.${e.className} ${e.textContent?.slice(0, 40)}`) };
      });
      expect(over, `${w} x ${h}`).toEqual({ page: 0, items: [] });
    }
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
  });
}
