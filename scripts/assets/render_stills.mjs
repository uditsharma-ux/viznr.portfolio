// Photographs the site's own scenes for the reduced-motion and no-WebGL pages,
// the share image and the touch icon. Start the site first, then:
//   node scripts/assets/render_stills.mjs [port] [name ...]
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, unlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const { chromium } = createRequire(import.meta.url)("@playwright/test");
const here = new URL(".", import.meta.url).pathname;
const pub = join(here, "../../public");
const [port = "3100", ...only] = process.argv.slice(2);
const wants = (n) => !only.length || only.includes(n);
mkdirSync(join(pub, "stills"), { recursive: true });
const webp = (from, to, q = 82) => (execFileSync("ffmpeg", ["-v", "error", "-y", "-i", from, "-c:v", "libwebp", "-quality", String(q), to]), unlinkSync(from));

const b = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const step = (p, n) => p.evaluate((n) => { const e = window.__viznr; for (let i = 0; i < n; i++) { e.dry = i < n - 3; e.step(1 / 30); } e.dry = false; }, n);
async function open(route, w, h) {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  await p.goto(`http://localhost:${port}${route}?qa&q=high&dpr=1`, { waitUntil: "load" });
  await p.waitForFunction(() => window.__viznr?.started);
  for (let i = 0; i < 400 && (await p.$(".loader")); i++) { await step(p, 6); await p.waitForTimeout(30); }
  // Only the canvas: the page keeps its size, so every scene still measures correctly.
  await p.addStyleTag({ content: "#page, .header, .progress, nextjs-portal { opacity: 0 !important }" });
  return p;
}
const at = (p, sel, screens) => p.evaluate(([sel, s]) => { const g = document.querySelector(sel); window.__viznr.jump(g.getBoundingClientRect().top + scrollY + s * innerHeight); }, [sel, screens]);
async function shoot(p, name, clip) { const f = join(tmpdir(), `${name}.png`); await p.screenshot({ path: f, clip }); webp(f, join(pub, "stills", `${name}.webp`)); console.log(name); }
const inside = (p, sel, by) => p.evaluate(([sel, by]) => { const r = document.querySelector(sel).getBoundingClientRect(); return { x: r.x + by, y: r.y + by, width: r.width - by * 2, height: r.height - by * 2 }; }, [sel, by]);

await Promise.all([
  (async () => {
    if (wants("hero")) { const p = await open("/", 1600, 1000); await step(p, 60); await shoot(p, "hero", await inside(p, ".hero__box", 14)); await p.close(); }
  })(),
  (async () => {
    if (!["tablet", "journey", "finale"].some(wants)) return;
    const p = await open("/", 1600, 900);
    if (wants("tablet")) { await at(p, "[data-goal]", 0.9); await step(p, 40); await shoot(p, "tablet", await inside(p, "[data-goal-tablet]", 34)); }
    if (wants("journey")) { await at(p, "[data-goal]", 25.5); await step(p, 40); await shoot(p, "journey"); }
    if (wants("finale")) { await at(p, "[data-goal]", 46.6); await step(p, 90); await shoot(p, "finale"); }
    await p.close();
  })(),
  (async () => {
    if (wants("about")) { const p = await open("/about", 1600, 900); await p.evaluate(() => window.__viznr.jump(innerHeight * 1.02)); await step(p, 50); await shoot(p, "about"); await p.close(); }
  })(),
]);

if (wants("og")) {
  const data = (f, t) => `data:${t};base64,${readFileSync(f).toString("base64")}`;
  const V = ["M0 0h6.1l7.4 20.1L20.9 0H27L16.7 27h-6.4z", "M32.6 0h5.8v27h-5.8z", "M44.8 0h22.4v4.7L51.6 22.1h15.9V27h-23v-4.7L60 4.900H44.800z", "M73.2 0h6.2l14 18.3V0h5.6v27h-5.8l-14.4-18.8V27h-5.6z", "M105.4 0h13.2c6 0 9.6 3.2 9.6 8.3 0 4-2.2 6.7-6 7.7l6.6 11h-6.6l-6-10.4h-5V27h-5.8zm5.8 4.8v7.1h6.9c2.7 0 4.2-1.3 4.2-3.5 0-2.3-1.5-3.6-4.2-3.6z"].map((d) => `<path d="${d}"/>`).join("");
  const p = await b.newPage({ viewport: { width: 1200, height: 630 } });
  await p.setContent(`<style>@font-face{font-family:Onest;src:url(${data(join(here, "../../src/fonts/Onest-latin-variable.woff2"), "font/woff2")});font-weight:100 900}
    *{margin:0;box-sizing:border-box}body{width:1200px;height:630px;background:#f0f1fa;font-family:Onest;padding:44px;display:flex;flex-direction:column;letter-spacing:-.03em}
    .t{display:flex;justify-content:space-between;align-items:flex-start;font-size:25px;line-height:1.3;font-weight:450}
    h1{font-size:33px;font-weight:450;line-height:1.14;width:640px;letter-spacing:-.035em}
    .b{flex:1;margin-top:34px;border-radius:26px;background:#000 url(${data(join(pub, "stills/hero.webp"), "image/webp")}) center/cover}</style>
    <div class="t"><svg viewBox="0 0 129 27" width="190">${V}</svg><h1>Udeet Kumar Sharma<br>Product Designer &amp; Creative Technologist</h1></div><div class="b"></div>`);
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: join(pub, "og.jpg"), type: "jpeg", quality: 88 });
  await p.setViewportSize({ width: 180, height: 180 });
  await p.setContent(`<style>*{margin:0}svg{display:block}</style>${readFileSync(join(here, "../../src/app/icon.svg"), "utf8").replace("<svg", '<svg width="180" height="180"')}`);
  await p.screenshot({ path: join(here, "../../src/app/apple-icon.png") });
  console.log("og, apple-icon");
}
await b.close();
