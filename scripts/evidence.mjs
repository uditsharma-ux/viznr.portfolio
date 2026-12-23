// Records the running site as short films, for checking the motion by eye.
//   npm run build && npm run start -- -p 3210 &   node scripts/evidence.mjs 3210 [clip…]
// The frame loop is stepped by hand, one film frame at a time, so the timing is
// true on a machine without a GPU. These films show motion, not performance.
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
const { chromium } = createRequire(import.meta.url)("@playwright/test");

const [port = "3210", ...only] = process.argv.slice(2);
const FPS = 24, WORKERS = 4;
const out = new URL("../docs/evidence/", import.meta.url).pathname;
const wide = { w: 1280, h: 720 }, phone = { w: 390, h: 844, touch: true };
const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

/**
 * `y` is a share of the page, `s` counts window heights after the tablet
 * section, and `lx` is a share of the flagship chapter.
 */
const clips = {
  "home-medium": { ...wide, secs: 50, y: (t) => t },
  "flagship": { ...wide, secs: 18, lx: (t) => -0.12 + t * 1.2 },
  "home-slow": { ...wide, secs: 16, s: (t) => 5 + t * 8.6 },
  "home-fast": { ...wide, secs: 7, y: (t) => ease(t) },
  "home-reverse": { ...wide, secs: 18, s: (t) => 46.6 - t * 46.6 },
  // A simulation with a memory, so it cannot be cut into parts.
  "hero-pointer": { ...wide, secs: 6, workers: 1, y: () => 0, pointer: (t) => [0.5 + 0.32 * Math.cos(t * 11), 0.6 + 0.24 * Math.sin(t * 17)] },
  "about-medium": { ...wide, route: "/about", secs: 16, y: (t) => t },
  "home-phone": { ...phone, secs: 30, y: (t) => t },
};

async function part(c, index, count, dir) {
  const total = Math.round(c.secs * FPS), from = Math.floor((index * total) / count), to = Math.floor(((index + 1) * total) / count);
  const b = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
  const p = await b.newPage({ viewport: { width: c.w, height: c.h }, hasTouch: !!c.touch, isMobile: !!c.touch });
  await p.goto(`http://localhost:${port}${c.route ?? "/"}?qa&q=medium&dpr=1`);
  await p.waitForFunction(() => window.__vizrn?.started);
  for (let i = 0; i < 400 && (await p.locator(".loader").count()); i++) {
    await p.evaluate(() => { for (let k = 0; k < 6; k++) window.__vizrn.step(1 / 20); });
    await p.waitForTimeout(25);
  }
  const place = await p.evaluate(() => ({ goal: (document.querySelector("[data-goal]")?.getBoundingClientRect().top ?? 0) + scrollY, h: innerHeight, max: window.__vizrn.scroll.max, lx: (() => { const g = document.querySelector("[data-lx]"); return g ? [g.getBoundingClientRect().top + scrollY, g.offsetHeight - innerHeight] : [0, 0]; })() }));
  const at = (f) => { const t = Math.min(1, Math.max(0, f / (total - 1))); return c.lx ? place.lx[0] + c.lx(t) * place.lx[1] : c.s ? place.goal + c.s(t) * place.h : c.y(t) * place.max; };
  const move = async (f) => { if (c.pointer) { const [x, y] = c.pointer(f / total); await p.mouse.move(x * c.w, y * c.h); } };
  // Run up to the first frame, so everything that lags behind the scroll has settled into it.
  for (let f = from - 30; f < from; f++) { await move(f); await p.evaluate(([y, dt]) => { const e = window.__vizrn; e.dry = true; e.jump(y); e.step(dt); e.dry = false; }, [at(f), 1 / FPS]); }
  for (let f = from; f < to; f++) {
    await move(f);
    await p.evaluate(([y, dt]) => { window.__vizrn.jump(y); window.__vizrn.step(dt); }, [at(f), 1 / FPS]);
    await p.screenshot({ path: join(dir, `${String(f).padStart(5, "0")}.jpg`), type: "jpeg", quality: 88 });
  }
  await b.close();
}

mkdirSync(out, { recursive: true });
for (const [name, c] of Object.entries(clips)) {
  if (only.length && !only.includes(name)) continue;
  const started = Date.now(), dir = join(tmpdir(), `vizrn-evidence-${name}`);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const count = c.workers ?? WORKERS;
  await Promise.all(Array.from({ length: count }, (_, i) => part(c, i, count, dir)));
  const size = c.touch ? "scale=390:-2" : "scale=960:-2";
  execFileSync("ffmpeg", ["-v", "error", "-y", "-framerate", String(FPS), "-i", join(dir, "%05d.jpg"), "-vf", size, "-c:v", "libx264", "-preset", "slow", "-crf", "29", "-pix_fmt", "yuv420p", "-movflags", "+faststart", join(out, `${name}.mp4`)]);
  const step = Math.max(1, Math.round((c.secs * FPS) / 24));
  execFileSync("ffmpeg", ["-v", "error", "-y", "-i", join(dir, "%05d.jpg"), "-vf", `select=not(mod(n\\,${step})),${c.touch ? "scale=200:-2,tile=12x2" : "scale=480:-2,tile=6x4"}:padding=6:color=0x888888`, "-frames:v", "1", "-q:v", "5", join(out, `${name}.jpg`)]);
  rmSync(dir, { recursive: true, force: true });
  console.log(name, `${Math.round((Date.now() - started) / 1000)}s`);
}
