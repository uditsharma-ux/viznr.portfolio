// Loads each page of a running production build and reports what the browser measured.
//   npm run build && npm run start -- -p 3210 &   node scripts/measure.mjs 3210 [desktop|phone]
// or against a deployed copy: node scripts/measure.mjs https://… [desktop|phone]
// The numbers describe the machine it runs on. Without a GPU, frame rate means nothing, so it is not reported.
import { createRequire } from "node:module";
const { chromium, devices } = createRequire(import.meta.url)("@playwright/test");
const [port = "3210", device] = process.argv.slice(2);
const pages = ["/", "/about", "/projects", "/projects/linguistics", "/projects/claris", "/contact"];
const b = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const rows = [];
for (const [name, opts] of [["desktop", { viewport: { width: 1440, height: 900 } }], ["phone", devices["Pixel 7"]]]) {
  if (device && device !== name) continue;
  for (const path of pages) {
    const c = await b.newContext(opts);
    const p = await c.newPage();
    const cdp = await c.newCDPSession(p);
    await cdp.send("Network.enable");
    const size = { total: 0, js: 0 }, type = new Map();
    cdp.on("Network.responseReceived", (e) => type.set(e.requestId, e.type));
    cdp.on("Network.loadingFinished", (e) => { size.total += e.encodedDataLength; if (type.get(e.requestId) === "Script") size.js += e.encodedDataLength; });
    await p.addInitScript(() => {
      window.__m = { lcp: 0, cls: 0, fcp: 0 };
      new PerformanceObserver((l) => l.getEntries().forEach((e) => (window.__m.lcp = e.startTime, window.__m.el = e.element?.className || e.element?.tagName))).observe({ type: "largest-contentful-paint", buffered: true });
      new PerformanceObserver((l) => l.getEntries().forEach((e) => !e.hadRecentInput && (window.__m.cls += e.value))).observe({ type: "layout-shift", buffered: true });
      new PerformanceObserver((l) => l.getEntries().forEach((e) => e.name === "first-contentful-paint" && (window.__m.fcp = e.startTime))).observe({ type: "paint", buffered: true });
    });
    await p.goto(`${/^http/.test(port) ? port : `http://localhost:${port}`}${path}`, { waitUntil: "load" });
    await p.locator(".loader").waitFor({ state: "detached", timeout: 60000 });
    const ready = await p.evaluate(() => performance.now());
    await p.waitForTimeout(400);
    const m = await p.evaluate(() => window.__m);
    rows.push({ device: name, path, "FCP ms": Math.round(m.fcp), "LCP ms": Math.round(m.lcp), CLS: Number(m.cls.toFixed(4)), "loader gone ms": Math.round(ready), "JS kB": Math.round(size.js / 1024), "all kB": Math.round(size.total / 1024), "LCP element": String(m.el).slice(0, 24) });
    await c.close();
  }
}
console.table(rows);
await b.close();
