// Draws the flat identity sheets shown on the concept pages. All artwork is original.
//   node scripts/assets/render_sheets.mjs [fizzo|claris|visionx|moodtune]
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, unlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const { chromium } = createRequire(import.meta.url)("@playwright/test");
const here = new URL(".", import.meta.url).pathname;
const font = readFileSync(join(here, "../../src/fonts/Onest-latin-variable.woff2")).toString("base64");

const wave = (y, a, ph, w = 534) => Array.from({ length: 41 }, (_, i) => `${((i / 40) * w).toFixed(1)} ${(y + Math.sin((i / 40) * Math.PI * 2 + ph) * a).toFixed(1)}`);
const can = (bg, band, ink, k) => {
  const top = wave(430, 62, 0.6 + k), low = wave(640, 40, 1.5 + k).reverse();
  const dots = Array.from({ length: 26 }, (_, i) => `<circle cx="${(i * 137) % 534}" cy="${40 + ((i * 89) % 250)}" r="${5 + ((i * 7) % 17)}" fill="${i % 3 ? band : "#fff"}"/>`).join("");
  return `<g transform="translate(${k * 533.4} 0)"><rect width="534" height="1000" fill="${bg}"/>${dots}<path d="M${top.join("L")}L${low.join("L")}Z" fill="${band}"/>
  <g transform="translate(267 565) rotate(-9)" text-anchor="middle" font-weight="900" font-size="168" letter-spacing="-12" stroke-linejoin="round"><text x="7" y="14" fill="#1d0905" stroke="#1d0905" stroke-width="26">FIZZO</text><text fill="${ink}">FIZZO</text></g>
  <text x="267" y="800" text-anchor="middle" font-weight="800" font-size="25" fill="${k === 1 ? "#fff" : "#1d0905"}">ZERO SUGAR SODA</text></g>`;
};

const dial = (deg, name, sub, stops, song, k) => {
  const on = k === 2 ? "#0b3038" : "#fff";
  const ticks = Array.from({ length: 90 }, (_, i) => `<rect x="-1.2" y="-168" width="${i % 10 ? 1.6 : 2.8}" height="${i % 10 ? 12 : 22}" rx="1" fill="#fff" opacity="${i % 10 ? 0.5 : 1}" transform="rotate(${i * 4})"/>`).join("");
  return `<g transform="translate(${190 + k * 430} ${[118, 78, 118][k]})"><defs><linearGradient id="s${k}" x1="0" y1="0" x2=".5" y2="1">${stops.map((c, i) => `<stop offset="${[0, 0.45, 0.76, 1][i]}" stop-color="${c}"/>`).join("")}</linearGradient><radialGradient id="o${k}" cx=".38" cy=".32" r=".8"><stop offset="0" stop-color="#fff6ea"/><stop offset=".5" stop-color="${stops[2]}"/><stop offset="1" stop-color="${stops[1]}"/></radialGradient></defs>
  <rect x="-9" y="-9" width="378" height="792" rx="59" fill="#160e13"/><rect width="360" height="774" rx="51" fill="url(#s${k})"/><rect x="130" y="17" width="100" height="27" rx="14" fill="#000"/>
  <text x="30" y="122" font-size="41" font-weight="500" letter-spacing="-1.6" fill="#fff">How does<tspan x="30" dy="45">today feel?</tspan></text>
  <g transform="translate(180 392)">${ticks}<circle r="128" fill="url(#o${k})"/><rect x="-3" y="-184" width="6" height="48" rx="3" fill="#fff" transform="rotate(${deg})"/><text text-anchor="middle" y="6" font-size="41" font-weight="550" letter-spacing="-1.4" fill="#24121c">${name}</text><text text-anchor="middle" y="33" font-size="16.5" font-weight="500" fill="#24121c">${sub}</text></g>
  <rect x="22" y="606" width="316" height="96" rx="24" fill="#fff" fill-opacity=".2"/><rect x="36" y="620" width="68" height="68" rx="14" fill="#24121c"/>${[14, 30, 20, 38, 26, 34, 12].map((h, i) => `<rect x="${47 + i * 7}" y="${654 - h / 2}" width="3.6" height="${h}" rx="1.8" fill="#fff"/>`).join("")}
  <text x="120" y="650" font-size="19" font-weight="600" letter-spacing="-.4" fill="${on}">${song[0]}</text><text x="120" y="674" font-size="15" font-weight="450" fill="${on}">${song[1]}</text><rect x="122" y="752" width="116" height="4.5" rx="2" fill="#fff"/></g>`;
};

const lens = (dir) => `<path transform="rotate(${dir * 45})" d="M-196 -30C-150 -62 150 -62 196 -30C206 14 168 46 92 44C46 43 30 24 0 24C-30 24 -46 43 -92 44C-168 46 -206 14 -196 -30Z" fill="url(#v${dir > 0 ? 1 : 2})" style="mix-blend-mode:screen"/>`;

const sheets = {
  fizzo: ["#ff4a26", [["#ff4a26", "#ffd83a", "#fff"], ["#2a24ec", "#ff9ad5", "#c1ff00"], ["#ffd21f", "#ff4a26", "#fff"]].map((c, k) => can(...c, k)).join("")],
  claris: [
    "#dfe8e7",
    `<g fill="none" stroke="#2d6b66"><g stroke-width="1" opacity=".5">${[-240, -120, 0, 120, 240].map((d) => `<path d="M${560 + d} 90V910M150 ${500 + d}H970"/>`).join("")}<circle cx="560" cy="500" r="360"/><circle cx="560" cy="500" r="120"/><path d="M200 140 920 860M920 140 200 860"/><circle cx="440" cy="410" r="150"/><circle cx="680" cy="590" r="150"/></g></g>
     <g fill="none" stroke="#0d2a27" stroke-width="22"><circle cx="560" cy="500" r="240"/><path d="M320 500C435 375 565 625 800 500"/></g>
     <g fill="#0d2a27"><text x="1070" y="486" font-size="104" font-weight="500" letter-spacing="17">CLARIS</text><text x="1074" y="540" font-size="25" font-weight="500" letter-spacing="7">STILL WATER</text></g>
     <g transform="translate(1072 640)">${[["#0d2a27", 0], ["#2d6b66", 1], ["#a9c8c4", 2], ["#f5f9f8", 3]].map(([c, i]) => `<circle cx="${34 + i * 88}" cy="34" r="34" fill="${c}"/>`).join("")}</g>`,
  ],
  visionx: [
    "#121316",
    `<defs><linearGradient id="v1"><stop stop-color="#ff7a1a"/><stop offset="1" stop-color="#ff2e88"/></linearGradient><linearGradient id="v2"><stop stop-color="#ff2e88"/><stop offset="1" stop-color="#7a38ff"/></linearGradient></defs>
     <g transform="translate(1286 500) scale(1.12)">${lens(1)}${lens(-1)}</g><text x="92" y="590" font-size="252" font-weight="600" letter-spacing="-11" fill="#f4f3ee">VISION</text>
     <g stroke="#f4f3ee" stroke-width="2" opacity=".28"><path d="M92 700H1508"/><path d="M92 300H1508"/></g>`,
  ],
  moodtune: [
    "#f2b8a0",
    dial(-118, "Restless", "looking for somewhere to go", ["#160c5e", "#2a24ec", "#ff4668", "#ff7a3c"], ["Songs to walk fast to", "Because you turned left"], 0) +
      dial(24, "Hopeful", "a little restless", ["#1a2bf0", "#7a2be8", "#ff4668", "#ff9a4a"], ["Songs for a slow start", "Because you leaned hopeful"], 1) +
      dial(126, "Calm", "nothing left to answer", ["#0a5a6e", "#1c9a9a", "#8adfc0", "#ffe39a"], ["Songs that leave room", "Because you turned right"], 2),
  ],
};

const only = process.argv[2];
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
for (const [name, [bg, art]] of Object.entries(sheets)) {
  if (only && only !== name) continue;
  await page.setContent(`<style>@font-face{font-family:Onest;src:url(data:font/woff2;base64,${font});font-weight:100 900}body{margin:0;background:${bg}}svg{display:block;font-family:Onest;isolation:isolate}</style><svg width="1600" height="1000" viewBox="0 0 1600 1000">${art}</svg>`);
  await page.evaluate(() => document.fonts.ready);
  const raw = join(tmpdir(), `${name}-sheet.png`);
  await page.screenshot({ path: raw });
  const dir = join(here, "../../public/work", name);
  mkdirSync(dir, { recursive: true });
  execFileSync("ffmpeg", ["-v", "error", "-y", "-i", raw, "-c:v", "libwebp", "-quality", "90", "-compression_level", "6", join(dir, "sheet.webp")]);
  unlinkSync(raw);
}
await browser.close();
