// Draws the die-cut sticker sheet used in the finale. Original artwork, SVG only.
//   node scripts/assets/render_stickers.mjs public/textures/stickers.webp
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
const require = createRequire(import.meta.url);
const { chromium } = require("@playwright/test");
const font = readFileSync(new URL("../../src/fonts/Onest-latin-variable.woff2", import.meta.url)).toString("base64");

const K = 'stroke="#0a0a0c" stroke-width="9" stroke-linejoin="round" stroke-linecap="round"';
const N = 'fill="none"';
// cut: silhouette used for the white border. art: everything on top of it.
const S = [
  { // FIZZO can
    cut: '<path d="M176 92h160l22 34v262l-22 34H176l-22-34V126z"/>',
    art: `<path d="M176 92h160l22 34v262l-22 34H176l-22-34V126z" fill="#ff4a26" ${K}/><path d="M154 236c60-52 130 40 204-20v120c-70 54-140-36-204 14z" fill="#ffd83a" ${K}/><path d="M154 126h204M154 388h204" ${N} ${K}/><path d="M182 96h148" stroke="#fff" stroke-width="7" opacity=".8"/><text x="256" y="312" font-size="62" font-weight="850" text-anchor="middle" transform="rotate(-9 256 300)" letter-spacing="-3">FIZZO</text><g fill="#fff" ${K} stroke-width="6"><circle cx="210" cy="180" r="13"/><circle cx="252" cy="158" r="8"/><circle cx="300" cy="184" r="17"/></g>`,
  },
  { // CLARIS drop
    cut: '<path d="M256 74c66 96 124 156 124 234a124 124 0 0 1-248 0c0-78 58-138 124-234z"/>',
    art: `<path d="M256 74c66 96 124 156 124 234a124 124 0 0 1-248 0c0-78 58-138 124-234z" fill="#7fe3d8" ${K}/><path d="M256 74c66 96 124 156 124 234a124 124 0 0 1-124 124c70-60 60-210 0-358z" fill="#2ea79b"/><path d="M182 310a74 74 0 0 0 52 72" ${N} stroke="#fff" stroke-width="16" stroke-linecap="round"/><path d="M256 74c66 96 124 156 124 234a124 124 0 0 1-248 0c0-78 58-138 124-234z" ${N} ${K}/>`,
  },
  { // VISIONX visor
    cut: '<path d="M70 206c60-46 312-46 372 0 12 60-6 132-62 150-54 16-86-34-124-34s-70 50-124 34c-56-18-74-90-62-150z"/>',
    art: `<path d="M70 206c60-46 312-46 372 0 12 60-6 132-62 150-54 16-86-34-124-34s-70 50-124 34c-56-18-74-90-62-150z" fill="#ff7a1a" ${K}/><path d="M92 226c60-34 268-34 328 0 6 46-10 92-52 104-40 10-72-34-112-34s-72 44-112 34c-42-12-58-58-52-104z" fill="#1a1035"/><path d="M116 238c40-18 90-22 128-22l-60 104c-46 14-70-34-68-82z" fill="#ff3d81"/><path d="M262 216c30 0 60 2 84 6l-40 76c-14-4-30-6-46-4z" fill="#ffd23a"/><path d="M92 226c60-34 268-34 328 0" ${N} stroke="#fff" stroke-width="6" opacity=".7"/>`,
  },
  { // MoodTune dial
    cut: '<circle cx="256" cy="256" r="164"/>',
    art: `<circle cx="256" cy="256" r="164" fill="#a56bff" ${K}/><path d="M256 92a164 164 0 0 1 0 328z" fill="#ff7f6b"/><circle cx="256" cy="256" r="164" ${N} ${K}/><g ${N} stroke="#0a0a0c" stroke-width="17" stroke-linecap="round"><path d="M176 214v34M206 196v68M306 214v34M336 196v68"/><path d="M166 306c26 62 154 62 180 0"/></g>`,
  },
  { // LINGUISTICS skirt on a hanger
    cut: '<path d="M256 66c30 0 46 24 34 48-8 14-22 18-24 34l84 46-10 22 60 210H112l60-210-10-22 84-46c0-26 28-30 26-48-2-10-22-12-24 2h-20c0-20 12-36 28-36z"/>',
    art: `<path d="M228 104c0-40 62-36 56 2-4 22-28 22-28 48M256 154l-88 44h176z" ${N} ${K} stroke-width="12"/><path d="M174 208h164l60 214c-90 22-194 22-284 0z" fill="#8e1f3c" ${K}/><path d="M174 208h164l6 26H168z" fill="#5d1026" ${K}/><path d="M208 240l-26 184M256 240v196M304 240l26 184" ${N} stroke="#5d1026" stroke-width="9" stroke-linecap="round"/><path d="M196 250l-34 130" stroke="#e58aa0" stroke-width="8" stroke-linecap="round"/>`,
  },
  { // named cursor
    cut: '<path d="M112 92l250 116-98 38 170 24v96H236l-16-78-38 74z"/>',
    art: `<path d="M112 92l236 112-104 32-44 100z" fill="#2a24ec" ${K} stroke-width="11"/><rect x="236" y="270" width="196" height="94" rx="20" fill="#2a24ec" ${K} stroke-width="11"/><text x="334" y="336" font-size="54" font-weight="750" text-anchor="middle" style="fill:#fff" letter-spacing="-1">you</text>`,
  },
  { // V mark
    cut: '<path d="M84 100h108l66 262h-78z"/><path d="M258 362h78l92-190H320z"/>',
    art: `<path d="M84 100h108l66 262h-78z" fill="#c1ff00" ${K} stroke-width="12"/><path d="M258 362h78l92-190H320z" fill="#c1ff00" ${K} stroke-width="12"/><path d="M112 124h58l18 72" ${N} stroke="#fff" stroke-width="9" stroke-linecap="round"/>`,
  },
  { // switch
    cut: '<rect x="84" y="164" width="344" height="184" rx="92"/>',
    art: `<rect x="84" y="164" width="344" height="184" rx="92" fill="#19d07a" ${K} stroke-width="11"/><circle cx="336" cy="256" r="68" fill="#fff" ${K} stroke-width="11"/><path d="M142 224v64M182 224a32 32 0 1 1-1 64 32 32 0 0 1 1-64" ${N} stroke="#0a0a0c" stroke-width="0"/><text x="184" y="280" font-size="66" font-weight="850" text-anchor="middle">ON</text>`,
  },
  { // the question
    cut: '<path d="M110 100h292c26 0 42 16 42 42v172c0 26-16 42-42 42H262l-86 72 6-72h-72c-26 0-42-16-42-42V142c0-26 16-42 42-42z"/>',
    art: `<path d="M110 100h292c26 0 42 16 42 42v172c0 26-16 42-42 42H262l-86 72 6-72h-72c-26 0-42-16-42-42V142c0-26 16-42 42-42z" fill="#ffe14a" ${K} stroke-width="11"/><path d="M208 196c0-66 104-62 100 2-2 38-50 36-50 74" ${N} stroke="#0a0a0c" stroke-width="30" stroke-linecap="round"/><circle cx="258" cy="314" r="18"/>`,
  },
  { // shipped
    cut: `<path d="${Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * 6.2832, r = i % 2 ? 140 : 178; return `${i ? "L" : "M"}${(256 + Math.cos(a) * r).toFixed(1)} ${(256 + Math.sin(a) * r).toFixed(1)}`; }).join("")}Z"/>`,
    art: `<path d="${Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * 6.2832, r = i % 2 ? 140 : 178; return `${i ? "L" : "M"}${(256 + Math.cos(a) * r).toFixed(1)} ${(256 + Math.sin(a) * r).toFixed(1)}`; }).join("")}Z" fill="#ff5fb0" ${K} stroke-width="11"/><path d="M186 262l50 50 96-110" ${N} stroke="#0a0a0c" stroke-width="32" stroke-linecap="round" stroke-linejoin="round"/>`,
  },
  { // bezier
    cut: '<path d="M128 170c10 210 246 210 256 14" fill="none" stroke-width="78"/><rect x="98" y="138" width="60" height="60"/><rect x="354" y="152" width="60" height="60"/><path d="M96 382h320" stroke-width="76"/>',
    art: `<path d="M128 170c10 210 246 210 256 14" ${N} stroke="#0a0a0c" stroke-width="40" stroke-linecap="round"/><path d="M128 170c10 210 246 210 256 14" ${N} stroke="#34b6ff" stroke-width="21" stroke-linecap="round"/><path d="M96 382h320" ${N} stroke="#0a0a0c" stroke-width="10"/><g fill="#fff" ${K} stroke-width="10"><rect x="98" y="138" width="60" height="60"/><rect x="354" y="152" width="60" height="60"/><circle cx="96" cy="382" r="21" fill="#34b6ff"/><circle cx="416" cy="382" r="21" fill="#34b6ff"/></g>`,
  },
  { // cutting chai
    cut: '<path d="M150 150h212l-26 250c-40 18-120 18-160 0z"/><path d="M212 84c-18 22 18 30 0 54M262 74c-18 24 18 34 0 60M312 84c-18 22 18 30 0 54" stroke-width="54"/>',
    art: `<g ${N} stroke="#0a0a0c" stroke-width="22" stroke-linecap="round"><path d="M212 84c-18 20 18 26 0 46M260 74c-18 24 18 32 0 56M308 84c-18 20 18 26 0 46"/></g><path d="M150 156h212l-26 244c-40 18-120 18-160 0z" fill="#e9f4ff" ${K} stroke-width="11"/><path d="M160 212h192l-18 176c-40 16-116 16-156 0z" fill="#c9742e"/><path d="M160 212c60 18 132 18 192 0l-3 24c-60 16-126 16-186 0z" fill="#e9a35c"/><path d="M206 224l10 174M256 230v172M306 224l-10 174" ${N} stroke="#8d4a17" stroke-width="7"/><path d="M178 176l14 170" stroke="#fff" stroke-width="10" stroke-linecap="round"/><path d="M150 156h212l-26 244c-40 18-120 18-160 0z" ${N} ${K} stroke-width="11"/>`,
  },
];

const html = `<style>@font-face{font-family:O;src:url(data:font/woff2;base64,${font});font-weight:100 900}body{margin:0;background:transparent}svg{position:absolute;overflow:visible}text{font-family:O;fill:#0a0a0c}</style>${S.map((s, i) => `<svg width="512" height="512" viewBox="0 0 512 512" style="left:${(i % 4) * 512}px;top:${Math.floor(i / 4) * 512}px"><g fill="#fff" stroke="#fff" stroke-width="44" stroke-linejoin="round" stroke-linecap="round">${s.cut}</g>${s.art}</svg>`).join("")}`;
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 2048, height: 1536 } });
await p.setContent(html);
await p.evaluate(() => document.fonts.ready);
await p.screenshot({ path: "/tmp/stickers.png", omitBackground: true });
await b.close();
execFileSync("convert", ["/tmp/stickers.png", "-quality", "88", "-define", "webp:alpha-quality=95", process.argv[2]]);
