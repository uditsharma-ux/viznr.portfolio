import * as THREE from "three";
import { Track } from "../../dom/track";
import { engine, type Frame } from "../../engine";
import { clamp, damp, range } from "../../math";
import { material, type Uniforms } from "../glsl";
import type { Actor, Stage } from "../stage";

/** The sheet everything is printed on is wider than the window and curls away at the bottom. */
const BEND = /* glsl */ `
uniform vec2 uView; uniform float uBend, uVel, uSway;
vec3 bend(vec2 p){
  float t = p.y / (uView.y * .5), x = p.x / (uView.x * .5);
  float k = smoothstep(-1.55, -.30, t);
  float sx = mix(.79, 1., k) + .030 * smoothstep(.25, 1.25, t);
  p.x *= mix(1., sx, uBend);
  p.y -= (1. - k) * x * x * uView.y * .070 * uBend;
  p.y += x * x * uVel * uView.y * .012 * uBend;
  // sideways: the sheet bows against the direction of travel
  p.x += (t * t - .4) * uSway * uView.x * .022;
  return vec3(p, 0.);
}`;

const VS = /* glsl */ `
${BEND}
in vec3 position; in vec2 uv; uniform vec4 uRect; out vec2 vUv;
void main(){ vUv = uv; gl_Position = projectionMatrix * viewMatrix * vec4(bend(uRect.xy + position.xy * uRect.zw), 1.); }`;

const FS = /* glsl */ `
in vec2 vUv; out vec4 o; uniform sampler2D uMap, uFilm; uniform vec4 uRect; uniform vec2 uFit, uFitFilm; uniform float uRadius, uHover, uPulse, uReady, uFilmOn, uShift, uSlide, uTime, uCrop; uniform vec3 uBlank;
vec3 tex(vec2 uv, float blur){
  vec2 m = (uv - .5) * uFit + .5, f = (uv - .5) * uFitFilm + .5;
  if (blur < .0006) { vec3 a = texture(uMap, m).rgb; return uFilmOn > .001 ? mix(a, texture(uFilm, f).rgb, uFilmOn) : a; }
  vec3 s = vec3(0.); float j = hash12(gl_FragCoord.xy) * 6.283; vec2 k = vec2(uRect.w / uRect.z, 1.) * blur;
  for (int i = 0; i < 14; i++) {
    float r = sqrt((float(i) + .5) / 14.), a = j + float(i) * 2.39996; vec2 d = vec2(cos(a), sin(a)) * r * k;
    vec3 c = texture(uMap, m + d * uFit).rgb; if (uFilmOn > .001) c = mix(c, texture(uFilm, f + d * uFitFilm).rgb, uFilmOn);
    s += c;
  }
  return s / 14.;
}
void main(){
  vec2 p = (vUv - .5) * uRect.zw; float d = roundedBox(p, uRect.zw * .5, uRadius);
  float a = 1. - smoothstep(-.7, .7, d); if (a < .003) discard;
  vec2 uv = (vUv - .5) * (1.0 - .045 * uHover - .05 * uPulse) + .5; uv.y += uShift * .045 * (1. - uHover); uv.x -= uSlide * .05;
  uv = (uv - .5) * uCrop + .5;
  vec3 c = mix(uBlank, tex(uv, uPulse * .030), uReady);
  o = vec4(c, a);
}`;

type Media = { map: THREE.Texture; w: number; h: number };
const loader = new Map<string, Promise<Media>>();

/** Decodes off the main thread and keeps one copy per address. */
export function loadMedia(src: string): Promise<Media> {
  if (!loader.has(src)) {
    loader.set(
      src,
      (async () => {
        const res = await fetch(src);
        if (!res.ok) throw new Error(`${src}: ${res.status}`);
        const bmp = await createImageBitmap(await res.blob(), { imageOrientation: "flipY", colorSpaceConversion: "none" });
        const map = new THREE.Texture(bmp);
        map.flipY = false;
        map.generateMipmaps = true;
        map.minFilter = THREE.LinearMipmapLinearFilter;
        map.anisotropy = 4;
        map.needsUpdate = true;
        return { map, w: bmp.width, h: bmp.height };
      })().catch((e) => {
        loader.delete(src);
        throw e;
      }),
    );
  }
  return loader.get(src)!;
}

export function makeFilm(src: string) {
  const v = document.createElement("video");
  v.muted = true;
  v.loop = true;
  v.playsInline = true;
  v.preload = "none";
  v.crossOrigin = "anonymous";
  v.src = src;
  const map = new THREE.VideoTexture(v);
  map.minFilter = map.magFilter = THREE.LinearFilter;
  map.generateMipmaps = false;
  return { v, map };
}

const cover = (out: THREE.Vector2, box: number, media: number) => (box > media ? out.set(1, media / box) : out.set(box / media, 1));

const uniforms = (): Uniforms => ({
  uView: { value: new THREE.Vector2() }, uRect: { value: new THREE.Vector4() }, uBend: { value: 1 }, uVel: { value: 0 },
  uMap: { value: null }, uFilm: { value: null }, uFit: { value: new THREE.Vector2(1, 1) }, uFitFilm: { value: new THREE.Vector2(1, 1) },
  uRadius: { value: 20 }, uHover: { value: 0 }, uPulse: { value: 0 }, uReady: { value: 0 }, uFilmOn: { value: 0 }, uShift: { value: 0 }, uSlide: { value: 0 }, uSway: { value: 0 }, uCrop: { value: 0.93 }, uBlank: { value: new THREE.Vector3(0.86, 0.87, 0.91) }, uTime: { value: 0 },
});

type Card = { exact: boolean; by: number; round: number | null; track: Track; mesh: THREE.Mesh; u: Uniforms; media?: Media; film?: ReturnType<typeof makeFilm>; hot: boolean; hover: number; pulse: number; asked: boolean; off: () => void };

/** Project covers, drawn on the bent sheet over their DOM boxes. */
export class Cards implements Actor {
  private cards: Card[];
  private geometry = new THREE.PlaneGeometry(1, 1, 24, 16);

  constructor(private stage: Stage, els: HTMLElement[], private flat = false) {
    this.cards = els.map((el) => {
      const u = uniforms();
      const mesh = new THREE.Mesh(this.geometry, material(VS, FS, u, { transparent: true, depthTest: false, depthWrite: false }));
      mesh.frustumCulled = false;
      mesh.renderOrder = 2;
      mesh.visible = false;
      stage.scene.add(mesh);
      const link = el.closest<HTMLElement>("a") ?? el;
      const exact = el.dataset.fit === "exact";
      const c: Card = { exact, by: Number(el.dataset.drift ?? 0), round: null, track: new Track(el), mesh, u, hot: false, hover: 0, pulse: 0, asked: false, off: () => {} };
      const on = () => {
        c.hot = true;
        c.pulse = 1;
      };
      const out = () => (c.hot = false);
      const pairs = [["pointerenter", on], ["focus", on], ["pointerleave", out], ["blur", out]] as const;
      pairs.forEach(([n, fn]) => link.addEventListener(n, fn));
      c.off = () => pairs.forEach(([n, fn]) => link.removeEventListener(n, fn));
      if (el.dataset.film && !engine.prefs.reduced && stage.tier !== "low") {
        c.film = makeFilm(el.dataset.film);
        u.uFilm.value = c.film.map;
      }
      return c;
    });
  }

  resize() {
    this.cards.forEach((c) => (c.round = null));
  }

  update(f: Frame) {
    const { w, h, mobile } = engine.size;
    for (const c of this.cards) {
      const b = c.track.box;
      // data-drift boxes lag behind the page by a share of their distance from the middle
      if (c.by) b.y += (b.y + b.h / 2 - h / 2) * c.by;
      const near = b.y < h * 2.2 && b.y + b.h > -h && b.x < w * 2.4;
      if (near && !c.asked) {
        c.asked = true;
        loadMedia(c.track.el.dataset.media!).then(
          (m) => {
            c.media = m;
            c.u.uMap.value = m.map;
          },
          // Leave the plain image in place if the texture cannot be made.
          () => c.track.el.classList.add("is-plain"),
        );
      }
      const seen = b.y < h * 1.25 && b.y + b.h > -20 && b.x < w * 1.06 && b.x + b.w > -w * 0.06;
      c.mesh.visible = seen && c.asked && !c.track.el.classList.contains("is-plain");
      if (c.film) {
        const v = c.film.v;
        if (seen && v.paused) v.play().catch(() => {});
        else if (!seen && !v.paused) v.pause();
        if (v.readyState > 2) {
          cover(c.u.uFitFilm.value, b.w / b.h, v.videoWidth / v.videoHeight);
          c.u.uFilmOn.value = damp(c.u.uFilmOn.value, 1, 3, f.dt);
        }
      }
      if (!seen) continue;
      const u = c.u;
      c.hover = damp(c.hover, c.hot ? 1 : 0, 5, f.dt);
      c.pulse = damp(c.pulse, 0, 3.6, f.dt);
      u.uView.value.set(w, h);
      u.uRect.value.set(b.x + b.w / 2 - w / 2, h / 2 - b.y - b.h / 2, b.w, b.h);
      u.uBend.value = this.flat ? 0 : mobile ? 0.55 : 1;
      u.uVel.value = clamp(engine.scroll.vSmooth / 3000, -1, 1);
      u.uSway.value = this.flat && !mobile ? u.uVel.value : 0;
      u.uHover.value = c.hover;
      u.uPulse.value = c.pulse * c.pulse;
      const loose = c.exact ? 0 : 1;
      const railed = this.flat && c.track.railed;
      u.uCrop.value = c.exact ? 1 : 0.93;
      u.uShift.value = railed ? 0 : loose * clamp((b.y + b.h / 2) / h - 0.5, -1, 1);
      u.uSlide.value = railed ? loose * clamp((b.x + b.w / 2) / w - 0.5, -1, 1) : 0;
      u.uRadius.value = c.round ??= parseFloat(getComputedStyle(c.track.el).borderTopRightRadius) || 0;
      const g = this.stage.background;
      const lift = g.r + g.g + g.b < 1.2 ? 0.06 : -0.06;
      (u.uBlank.value as THREE.Vector3).set(g.r + lift, g.g + lift, g.b + lift);
      if (c.media) {
        cover(u.uFit.value, b.w / b.h, c.media.w / c.media.h);
        u.uReady.value = damp(u.uReady.value, 1, 5, f.dt);
      }
    }
  }

  dispose() {
    for (const c of this.cards) {
      this.stage.scene.remove(c.mesh);
      (c.mesh.material as THREE.Material).dispose();
      c.track.dispose();
      c.off();
      if (c.film) {
        c.film.v.pause();
        c.film.v.removeAttribute("src");
        c.film.v.load();
        c.film.map.dispose();
      }
    }
    this.geometry.dispose();
  }
}

const CLOTH_VS = /* glsl */ `
in vec3 position; in vec2 uv; uniform vec4 uFrom, uTo; uniform vec2 uView; uniform float uP, uVel; out vec2 vUv, vSize; out float vK;
float io(float t){ t = sat(t); return t < .5 ? 4. * t * t * t : 1. - pow(-2. * t + 2., 3.) * .5; }
void main(){
  // The top right corner is pulled first, the rest of the sheet follows it.
  float lag = (1. - uv.x) * .40 + (1. - uv.y) * .20 * (.35 + uv.x * .65);
  float k = io((uP - lag) / .42);
  vec2 q = position.xy;
  vec2 a = uFrom.xy + q * uFrom.zw, b = uTo.xy + q * uTo.zw;
  vec2 p = mix(a, b, k);
  float slack = sin(PI * sat(uP)) ;
  p.x += slack * (1. - uv.x) * (.018 + .05 * uv.y * (1. - uv.y) * 4. - .012 * uv.y) * uView.x;
  p.y += slack * (uv.x - .35) * .055 * uView.y * (.4 + uv.y);
  p.y -= slack * sin(uv.x * PI) * .030 * uView.y;
  p.y += sin(uv.x * 5.5 + uP * 5.) * slack * .010 * uView.y;
  p.y += pow(abs(uv.x * 2. - 1.), 2.) * uVel * 10.;
  float z = slack * sin(uv.x * 3.4 + uv.y * 1.8 + uP * 3.) * uView.x * .06;
  vUv = uv; vK = k; vSize = mix(uFrom.zw, uTo.zw, vec2(io((uP - .2) / .42), io((uP - .3) / .42)));
  gl_Position = projectionMatrix * viewMatrix * vec4(p, z, 1.);
}`;
const CLOTH_FS = /* glsl */ `
in vec2 vUv, vSize; in float vK; out vec4 o; uniform sampler2D uMap, uFilm; uniform vec2 uFit, uFitFrom; uniform float uRadius, uReady, uFilmOn, uP, uHover;
void main(){
  vec2 p = (vUv - .5) * vSize; float d = roundedBox(p, vSize * .5, uRadius);
  float a = 1. - smoothstep(-.7, .7, d); if (a < .003) discard;
  vec2 uv = (vUv - .5) * mix(uFitFrom, uFit, vK) * mix(.80, 1. - uHover * .03, vK) + .5;
  vec3 c = texture(uMap, uv).rgb; if (uFilmOn > .001) c = mix(c, texture(uFilm, uv).rgb, uFilmOn);
  // two inks first, every colour once it is stretched out
  float l = pow(luma(c), .85);
  vec3 duo = mix(vec3(.135,.10,.93), vec3(.700,.665,.975), smoothstep(.03, .62, l));
  c = mix(duo, c, smoothstep(.12, .92, vK));
  c = mix(vec3(.70,.67,.98), c, uReady);
  c *= 1. - .22 * smoothstep(.75, 1., vK);
  o = vec4(c, a);
}`;

/** The showreel: a small two-colour print that is pulled out into a full screen. */
export class Cloth implements Actor {
  readonly mesh: THREE.Mesh;
  private u: Uniforms;
  private film: ReturnType<typeof makeFilm> | null = null;
  private fromT: Track;
  private toT: Track;
  private stageT: Track;
  private media?: Media;
  private asked = false;
  p = 0;
  hot = false;

  constructor(private stage: Stage, thumb: HTMLElement, box: HTMLElement, sticky: HTMLElement, holder: HTMLElement, private poster: string, src: string) {
    this.fromT = new Track(thumb);
    this.toT = new Track(box, { box: sticky, parent: holder });
    this.stageT = new Track(holder);
    this.u = {
      uFrom: { value: new THREE.Vector4() }, uTo: { value: new THREE.Vector4() }, uView: { value: new THREE.Vector2() }, uP: { value: 0 }, uVel: { value: 0 },
      uMap: { value: null }, uFilm: { value: null }, uFit: { value: new THREE.Vector2(1, 1) }, uFitFrom: { value: new THREE.Vector2(1, 1) }, uRadius: { value: 20 }, uReady: { value: 0 }, uFilmOn: { value: 0 }, uHover: { value: 0 },
    };
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 56, 32), material(CLOTH_VS, CLOTH_FS, this.u, { transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;
    stage.scene.add(this.mesh);
    if (!engine.prefs.reduced) {
      this.film = makeFilm(src);
      this.u.uFilm.value = this.film.map;
    }
  }

  update(f: Frame) {
    const { w, h, mobile } = engine.size;
    const y = engine.scroll.y;
    const top = this.stageT.y;
    const goal = mobile ? range(y, top - h * 0.62, top + h * 0.12) : range(y, top - h * 0.40, top + h * 0.2);
    this.p = Math.abs(goal - this.p) < 0.0004 ? goal : damp(this.p, goal, 9, f.dt);
    const a = this.fromT.box;
    const b = this.toT.box;
    const seen = Math.min(a.y, b.y) < h * 1.1 && Math.max(a.y + a.h, b.y + b.h) > -20;
    this.mesh.visible = seen;
    if (!this.asked && a.y < h * 2.4) {
      this.asked = true;
      loadMedia(this.poster).then((m) => {
        this.media = m;
        this.u.uMap.value = m.map;
      }, () => {});
    }
    if (this.film) {
      const v = this.film.v;
      if (seen && v.paused) v.play().catch(() => {});
      else if (!seen && !v.paused) v.pause();
      if (v.readyState > 2) this.u.uFilmOn.value = damp(this.u.uFilmOn.value, 1, 3, f.dt);
    }
    if (!seen) return;
    const u = this.u;
    u.uView.value.set(w, h);
    u.uFrom.value.set(a.x + a.w / 2 - w / 2, h / 2 - a.y - a.h / 2, a.w, a.h);
    u.uTo.value.set(b.x + b.w / 2 - w / 2, h / 2 - b.y - b.h / 2, b.w, b.h);
    u.uP.value = this.p;
    u.uVel.value = clamp(engine.scroll.vSmooth / 2400, -1, 1);
    u.uRadius.value = clamp(w * 0.014, 14, 22);
    u.uHover.value = damp(u.uHover.value, this.hot ? 1 : 0, 5, f.dt);
    if (this.media) {
      const r = this.media.w / this.media.h;
      cover(u.uFit.value, b.w / b.h, r);
      cover(u.uFitFrom.value, a.w / a.h, r);
      u.uReady.value = damp(u.uReady.value, 1, 5, f.dt);
    }
  }

  dispose() {
    this.stage.scene.remove(this.mesh);
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    [this.fromT, this.toT, this.stageT].forEach((t) => t.dispose());
    if (this.film) {
      this.film.v.pause();
      this.film.v.removeAttribute("src");
      this.film.v.load();
      this.film.map.dispose();
    }
  }
}

