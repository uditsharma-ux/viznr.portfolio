// Path-traces the concept imagery for MoodTune, CLARIS, FIZZO and VISIONX.
// Original geometry, labels and lighting; nothing is taken from the published case studies.
//   node scripts/assets/render_concepts.mjs [scene] [view] [samples] [scale]
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const require = createRequire(import.meta.url);
const { chromium } = require("@playwright/test");
const here = new URL(".", import.meta.url).pathname;
const out = join(here, "../../public/work");
const font = readFileSync(join(here, "../../src/fonts/Onest-latin-variable.woff2")).toString("base64");
// Diffuse studio light needs more smoothing than clear glass.
const strength = { fizzo: 10, claris: 2.2, visionx: 10, moodtune: 12 };
const names = ["fizzo", "claris", "visionx", "moodtune"];
const [only, view, spp = "72", scale = "1"] = process.argv.slice(2);

const FS = (scene, v) => `#version 300 es
precision highp float; precision highp int;
#define SCENE ${scene}
#define VIEW ${v}
in vec2 vUv; out vec4 o; uniform vec2 uRes; uniform float uSeed; uniform sampler2D uTex;
float smax_(float a, float b, float k){ float h = clamp(.5 + .5 * (a - b) / k, 0., 1.); return mix(b, a, h) + k * h * (1. - h); }
${readFileSync(join(here, "concept_scenes.glsl"), "utf8")}
uvec3 st; uvec3 pcg(uvec3 v){ v = v * 1664525u + 1013904223u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; v ^= v >> 16u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; return v; }
vec3 rnd(){ st = pcg(st); return vec3(st) / 4294967296.; }
vec3 normal(vec3 p){ vec2 e = vec2(.0006, -.0006); return normalize(e.xyy * map(p + e.xyy).x + e.yyx * map(p + e.yyx).x + e.yxy * map(p + e.yxy).x + e.xxx * map(p + e.xxx).x); }
float march(vec3 ro, vec3 rd, float side, out float id){ float t = 0.; id = 0.; for (int i = 0; i < 150; i++) { vec2 m = map(ro + rd * t); float d = m.x * side; if (d < .0005) { id = m.y; return t; } t += d; if (t > 24.) break; } return -1.; }
mat3 basis(vec3 n){ vec3 u = normalize(abs(n.y) < .9 ? cross(n, vec3(0,1,0)) : cross(n, vec3(1,0,0))); return mat3(u, cross(n, u), n); }
vec3 lobe(vec3 r, float rough, vec2 h){ float a = rough * rough; float c = sqrt((1. - h.y) / (1. + (a * a - 1.) * h.y)), s = sqrt(1. - c * c); return basis(r) * vec3(cos(6.2832 * h.x) * s, sin(6.2832 * h.x) * s, c); }
void main(){
#ifdef PREPARE
  PREPARE
#endif
  st = uvec3(uvec2(gl_FragCoord.xy), uint(uSeed * 7919.) + 1u); st = pcg(st);
  vec3 ro, ta; float fov, ap; camera(ro, ta, fov, ap);
  vec3 f = normalize(ta - ro), r = normalize(cross(f, vec3(0,1,0))), u = cross(r, f); vec3 h = rnd();
  vec2 q = (gl_FragCoord.xy + (h.xy + rnd().xy) * .75 - .25 - uRes * .5) / uRes.y * 2. * tan(radians(fov * .5));
  vec3 rd = normalize(f + r * q.x + u * q.y); float focus = length(ta - ro) * .97; vec3 fp = ro + rd * focus / dot(rd, f);
  h = rnd(); vec2 l = sqrt(h.x) * ap * vec2(cos(6.2832 * h.y), sin(6.2832 * h.y)); ro += r * l.x + u * l.y; rd = normalize(fp - ro);
  vec3 L = vec3(0.), T = vec3(1.); bool cam = true, inside = false; vec3 absorb = vec3(0.);
  for (int b = 0; b < 9; b++) {
    float id, t = march(ro, rd, inside ? -1. : 1., id);
    if (t < 0.) { L += T * env(rd, cam); break; }
    vec3 p = ro + rd * t, n = normal(p); if (inside) T *= exp(-absorb * t);
    Mat m = shade(p, n, id); L += T * m.emit; h = rnd();
    if (m.glass > 0.) {
      vec3 nn = inside ? -n : n; float eta = inside ? m.glass : 1. / m.glass, c = -dot(rd, nn); float r0 = (1. - m.glass) / (1. + m.glass); r0 *= r0;
      vec3 tr = refract(rd, nn, eta); float F = tr == vec3(0.) ? 1. : r0 + (1. - r0) * pow(1. - (inside ? abs(dot(tr, nn)) : c), 5.);
      if (h.x < F) { rd = reflect(rd, nn); ro = p + nn * .003; } else { rd = tr; ro = p - nn * .003; inside = !inside; absorb = m.absorb; }
      continue;
    }
    cam = false; if (inside) { inside = false; n = -n; }
    float c = clamp(-dot(rd, n), 0., 1.), F = .04 + .96 * pow(1. - c, 5.) * (1. - m.rough * .7);
    // Lit glass: the picture is emitted, so the reflection can be followed every time instead of by chance.
    if (m.metal > 1.5) { T *= F * .3; rd = reflect(rd, n); }
    else if (m.metal > .5) { vec3 hv = lobe(n, max(m.rough, .02), h.yz); rd = reflect(rd, hv); T *= mix(m.alb, vec3(1.), pow(1. - c, 5.)); if (dot(rd, n) < 0.) break; }
    // The first surface the camera sees splits its samples evenly between gloss and paint, then reweights.
    else if (h.x < (b == 0 ? .5 : F)) { if (b == 0) T *= F / .5; vec3 hv = lobe(n, max(m.rough, .015), h.yz); rd = reflect(rd, hv); if (dot(rd, n) < 0.) break; }
    else { if (b == 0) T *= (1. - F) / .5; rd = lobe(n, 1., h.yz); rd = basis(n) * vec3(cos(6.2832 * h.y) * sqrt(h.z), sin(6.2832 * h.y) * sqrt(h.z), sqrt(1. - h.z)); T *= m.alb; }
    ro = p + n * .003; float k = max(T.x, max(T.y, T.z)); if (b > 3) { if (rnd().x > k) break; T /= k; }
  }
  o = vec4(min(L, vec3(12.)), 1.);
}`;

const labels = {
  // three flavours stacked, one label each
  fizzo: (g, c) => {
    c.width = 3000; c.height = 2700;
    const looks = [["#ff4a26", "#ffd83a", "#ffffff"], ["#2a24ec", "#ff9ad5", "#c1ff00"], ["#ffd21f", "#ff4a26", "#2a24ec"]];
    looks.forEach(([bg, wave, ink], i) => {
      const y = (2 - i) * 900; g.save(); g.translate(0, y); g.beginPath(); g.rect(0, 0, 3000, 900); g.clip();
      g.fillStyle = bg; g.fillRect(0, 0, 3000, 900); g.fillStyle = wave;
      g.beginPath(); g.moveTo(0, 470); for (let x = 0; x <= 3000; x += 10) g.lineTo(x, 470 + Math.sin((x / 3000) * Math.PI * 4 + 0.6) * 150); for (let x = 3000; x >= 0; x -= 10) g.lineTo(x, 760 + Math.sin((x / 3000) * Math.PI * 4 + 1.5) * 95); g.fill();
      for (let k = 0; k < 70; k++) { const r = 8 + ((k * 37) % 40); g.beginPath(); g.arc((k * 439) % 3000, 60 + ((k * 211) % 330), r, 0, 7); g.fillStyle = k % 3 ? wave : "#fff"; g.globalAlpha = 0.9; g.fill(); g.globalAlpha = 1; }
      for (const x of [750, 1500 + 750]) {
        g.save(); g.translate(x, 560); g.rotate(-0.16); g.textAlign = "center"; g.font = "900 352px Onest"; g.letterSpacing = "-26px"; g.lineJoin = "round";
        g.strokeStyle = "#1d0905"; g.lineWidth = 50; g.strokeText("FIZZO", 0, 60); g.fillStyle = "#1d0905"; g.fillText("FIZZO", 14, 88); g.fillStyle = ink; g.fillText("FIZZO", 0, 60); g.restore();
        g.font = "800 66px Onest"; g.letterSpacing = "4px"; g.fillStyle = "#1d0905"; g.textAlign = "center"; g.fillText("ZERO SUGAR SODA", x, 852);
      }
      g.restore();
    });
  },
  claris: (g, c) => {
    c.width = 1400; c.height = 1100; g.fillStyle = "#0d2a27"; g.strokeStyle = "#0d2a27"; g.textAlign = "center";
    g.lineWidth = 11; g.beginPath(); g.arc(700, 330, 118, 0, 7); g.stroke(); g.beginPath(); g.moveTo(582, 330); g.bezierCurveTo(640, 270, 700, 390, 818, 330); g.stroke();
    g.font = "500 190px Onest"; g.letterSpacing = "44px"; g.fillText("CLARIS", 722, 720);
    g.font = "500 44px Onest"; g.letterSpacing = "14px"; g.fillText("STILL WATER", 707, 850);
  },
  visionx: (g, c) => { c.width = c.height = 4; },
  moodtune: (g, c) => {
    c.width = 1080; c.height = 2355; const W = 1080, H = 2355;
    let l = g.createLinearGradient(0, 0, W * 0.5, H); l.addColorStop(0, "#1a2bf0"); l.addColorStop(0.42, "#7a2be8"); l.addColorStop(0.72, "#ff4668"); l.addColorStop(1, "#ff9a4a"); g.fillStyle = l; g.fillRect(0, 0, W, H);
    g.fillStyle = "#fff"; g.font = "600 46px Onest"; g.fillText("9:41", 92, 108); g.beginPath(); g.roundRect(W / 2 - 150, 62, 300, 78, 40); g.fillStyle = "#000"; g.fill();
    g.fillStyle = "#fff"; g.textAlign = "left"; g.font = "500 128px Onest"; g.letterSpacing = "-5px"; g.fillText("How does", 88, 400); g.fillText("today feel?", 88, 540);
    g.save(); g.translate(W / 2, 1200); for (let i = 0; i < 120; i++) { const a = (i / 120) * Math.PI * 2; const big = i % 10 === 0; g.save(); g.rotate(a); g.globalAlpha = big ? 1 : 0.55; g.fillRect(-2.5, -430, big ? 7 : 4, big ? 64 : 34); g.restore(); } g.restore();
    const r = g.createRadialGradient(W / 2 - 90, 1080, 20, W / 2, 1200, 340); r.addColorStop(0, "#fff3e2"); r.addColorStop(0.5, "#ff9c86"); r.addColorStop(1, "#b43cf0"); g.fillStyle = r; g.beginPath(); g.arc(W / 2, 1200, 330, 0, 7); g.fill();
    g.fillStyle = "#24121c"; g.textAlign = "center"; g.font = "550 118px Onest"; g.fillText("Hopeful", W / 2, 1218); g.font = "500 46px Onest"; g.letterSpacing = "-1px"; g.fillText("a little restless", W / 2, 1292);
    g.fillStyle = "rgba(255,255,255,.18)"; g.beginPath(); g.roundRect(70, 1790, W - 140, 300, 60); g.fill(); g.fillStyle = "#24121c"; g.beginPath(); g.roundRect(108, 1830, 220, 220, 34); g.fill();
    g.fillStyle = "#fff"; for (let i = 0; i < 7; i++) g.fillRect(146 + i * 22, 1940 - [24, 52, 34, 66, 44, 58, 20][i] / 1, 11, [48, 104, 68, 132, 88, 116, 40][i]);
    g.textAlign = "left"; g.font = "600 58px Onest"; g.letterSpacing = "-2px"; g.fillText("Songs for a slow start", 372, 1922); g.font = "450 44px Onest"; g.fillText("Because you leaned hopeful", 372, 1996);
    g.fillRect(W / 2 - 170, H - 62, 340, 12);
  },
};

const jobs = names.flatMap((n, i) => [0, 1].map((v) => ({ n, i, v }))).filter((j) => (!only || only === "all" || j.n === only) && (view === undefined || view === "all" || j.v === Number(view)));
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
for (const { n, i, v } of jobs) {
  const [w, h] = (v ? [1000, 1250] : [1600, 1000]).map((x) => Math.round(x * Number(scale)));
  const page = await browser.newPage({ viewport: { width: 400, height: 300 } });
  page.on("console", (m) => /error/i.test(m.text()) && console.error(m.text()));
  await page.setContent(`<style>@font-face{font-family:Onest;src:url(data:font/woff2;base64,${font});font-weight:100 900}</style><p style="font-family:Onest;font-weight:900">a</p>`);
  const t0 = Date.now();
  const url = await page.evaluate(
    async ({ fs, label, w, h, spp }) => {
      await Promise.all([document.fonts.load("900 40px Onest"), document.fonts.load("500 40px Onest")]);
      const tc = document.createElement("canvas"); const g2 = tc.getContext("2d"); (0, eval)(`(${label})`)(g2, tc);
      const cv = document.createElement("canvas"); cv.width = w; cv.height = h; const gl = cv.getContext("webgl2", { preserveDrawingBuffer: true });
      gl.getExtension("EXT_color_buffer_float");
      const prog = (f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, "#version 300 es\nout vec2 vUv; void main(){ vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.; vUv = p; gl_Position = vec4(p * 2. - 1., 0., 1.); }"], [gl.FRAGMENT_SHADER, f]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error("error " + gl.getShaderInfoLog(x)); gl.attachShader(p, x); } gl.linkProgram(p); return p; };
      const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, tc); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      const acc = gl.createTexture(); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, acc); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, w, h); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, acc, 0); gl.getExtension("EXT_float_blend");
      const p = prog(fs); gl.useProgram(p); gl.viewport(0, 0, w, h); gl.uniform2f(gl.getUniformLocation(p, "uRes"), w, h); gl.uniform1i(gl.getUniformLocation(p, "uTex"), 0); const seed = gl.getUniformLocation(p, "uSeed");
      gl.activeTexture(gl.TEXTURE2); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      const px = new Float32Array(4);
      for (let s = 0; s < spp; s++) { gl.uniform1f(seed, s + 1); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, px); await new Promise((r) => setTimeout(r)); }
      const q = prog(`#version 300 es\nprecision highp float; in vec2 vUv; out vec4 o; uniform sampler2D uAcc; void main(){ vec4 c = texelFetch(uAcc, ivec2(gl_FragCoord.xy), 0); vec3 x = c.rgb / c.a; x = mix(x, (x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), .55); o = vec4(pow(clamp(x, 0., 1.), vec3(1. / 2.2)), 1.); }`);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.disable(gl.BLEND); gl.useProgram(q); gl.uniform1i(gl.getUniformLocation(q, "uAcc"), 1); gl.drawArrays(gl.TRIANGLES, 0, 3);
      return cv.toDataURL("image/png");
    },
    { fs: FS(i, v), label: labels[n].toString(), w, h, spp: Number(spp) },
  );
  const raw = join(tmpdir(), `${n}-${v}.png`);
  writeFileSync(raw, Buffer.from(url.split(",")[1], "base64"));
  mkdirSync(join(out, n), { recursive: true });
  const dest = join(out, n, v ? "tall.webp" : "cover.webp");
  // Non-local means takes out the last of the sampling noise without touching the lettering.
  execFileSync("ffmpeg", ["-v", "error", "-y", "-i", raw, "-vf", `nlmeans=s=${strength[n]}:p=7:r=15`, "-c:v", "libwebp", "-quality", "86", "-compression_level", "6", dest]);
  unlinkSync(raw);
  console.log(dest, `${((Date.now() - t0) / 1000).toFixed(0)}s`);
  await page.close();
}
await browser.close();
