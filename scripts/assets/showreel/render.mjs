// Renders film.html to video. Every frame is drawn from its timestamp, so the
// work splits across browsers and always comes out the same.
//   node scripts/assets/showreel/render.mjs            film, preview loop and poster
//   node scripts/assets/showreel/render.mjs still 3 9  single frames into the temp folder
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const { chromium } = createRequire(import.meta.url)("@playwright/test");
const here = new URL(".", import.meta.url).pathname;
const out = join(here, "../../../public/work/reel");
const tmp = join(tmpdir(), "vizrn-reel");
const FPS = 30, WORKERS = 4;
const [mode, ...times] = process.argv.slice(2);
const ff = (...a) => execFileSync("ffmpeg", ["-v", "error", "-y", ...a]);
const open = async () => {
  const b = await chromium.launch({ args: ["--allow-file-access-from-files"] });
  const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
  p.on("pageerror", (e) => console.error(e.message));
  await p.goto(`file://${join(here, "film.html")}`);
  await p.evaluate(() => window.ready);
  return { b, p };
};
mkdirSync(tmp, { recursive: true });
if (mode === "still") {
  const { b, p } = await open();
  for (const [i, t] of times.entries()) { await p.evaluate((t) => window.render(t), Number(t)); await p.screenshot({ path: join(tmp, `still-${String(i).padStart(2, "0")}.jpg`), type: "jpeg", quality: 90 }); }
  await b.close();
  console.log(tmp);
  process.exit();
}
rmSync(tmp, { recursive: true }); mkdirSync(tmp, { recursive: true });
const name = (i) => join(tmp, `${String(i).padStart(4, "0")}.jpg`);
let total = 0;
await Promise.all(Array.from({ length: WORKERS }, async (_, w) => {
  const { b, p } = await open();
  total = Math.round((await p.evaluate(() => window.LENGTH)) * FPS);
  for (let i = w; i < total; i += WORKERS) { await p.evaluate((t) => window.render(t), i / FPS); await p.screenshot({ path: name(i), type: "jpeg", quality: 95 }); }
  await b.close();
}));
const track = join(here, "score.wav");
const audio = existsSync(track) ? ["-i", track] : [];
ff("-framerate", String(FPS), "-i", join(tmp, "%04d.jpg"), ...audio, "-c:v", "libx264", "-preset", "slow", "-crf", "21", "-pix_fmt", "yuv420p", ...(audio.length ? ["-c:a", "aac", "-b:a", "160k", "-shortest"] : []), "-movflags", "+faststart", join(out, "design-in-motion.mp4"));
// The page background gets a short loop of the deeper-coloured shots, so white type stays readable on top.
const cuts = [[5.3, 7], [9.5, 12.3], [18.9, 22], [22.95, 24.9], [25.9, 27], [28, 29.5]];
const graph = cuts.map(([a, b], i) => `[0:v]trim=${a}:${b},setpts=PTS-STARTPTS[c${i}]`).join(";") + ";" + cuts.map((_, i) => `[c${i}]`).join("") + `concat=n=${cuts.length}:v=1,scale=1120:-2[v]`;
ff("-i", join(out, "design-in-motion.mp4"), "-filter_complex", graph, "-map", "[v]", "-an", "-c:v", "libx264", "-preset", "slow", "-crf", "27", "-pix_fmt", "yuv420p", "-movflags", "+faststart", join(out, "preview.mp4"));
ff("-i", name(Math.round(6.3 * FPS)), "-c:v", "libwebp", "-quality", "86", join(out, "poster.webp"));
rmSync(tmp, { recursive: true });
