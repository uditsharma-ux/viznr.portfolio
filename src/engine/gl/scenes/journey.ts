import * as THREE from "three";
import cameras from "@/motion/camera-paths.json";
import timeline from "@/motion/motion-timeline.json";
import { engine, type Frame } from "../../engine";
import { clamp, damp, ease, lerp, range, sample } from "../../math";
import { Bloom } from "../bloom";
import { material, Pass, target, type Uniforms } from "../glsl";
import type { Actor, Stage } from "../stage";
import { Corridor } from "./corridor";
import { Figure, type PoseKey, type Rig } from "./figure";
import { Finale } from "./finale";
import { Monitor } from "./monitor";
import { Tunnel } from "./tunnel";

const T = timeline;
const C = cameras;
type Track = readonly (readonly (number | string)[])[];
const at = (t: Track, s: number) => sample(t, s);
const RAD = Math.PI / 180;

/** The horizon the figure floats above: a drawing surface, not a planet. */
const HORIZON_FS = /* glsl */ `
in vec2 vUv; out vec4 o; uniform float uAspect, uSink, uTime, uTilt;
void main(){
  vec2 p = (vUv * 2. - 1.) * vec2(uAspect, 1.);
  p = rot(uTilt) * p; p.y += uSink * 1.7;
  float R = 5.2; vec2 c = vec2(.35, -R - .06);
  float d = length(p - c) - R;                       // above the rim is positive
  vec3 col = vec3(0.);
  float light = smoothstep(-2.6, .4, p.x) * (1. - smoothstep(1.2, 3.6, p.x) * .55);
  // atmosphere: a hard bright rim that falls off to cobalt, then black
  float hug = exp(-max(d, 0.) * 13.) * step(0., d) + step(d, 0.);
  col += vec3(.02,.10,1.1) * exp(-max(d, 0.) * 5.5) * step(0., d) * .55 * light;
  col += vec3(.16,.62,1.5) * exp(-abs(d) * 34.) * 1.5 * light;
  col += vec3(.9,1.,1.1) * exp(-abs(d + .012) * 130.) * 1.8 * light;
  if (d < 0.) {
    float k = -d;
    vec3 body = mix(vec3(.02,.16,.95), vec3(.004,.012,.14), smoothstep(0., .62, k));
    // the surface carries the dot grid every design file starts with
    float ang = atan(p.x - c.x, p.y - c.y) * R; float dep = k * (1. + k * 1.4);
    vec2 g = vec2(ang, dep / max(.10 + k * .35, .1) * .75 + uTime * .004) * 15.;
    vec2 f = fract(g) - .5; float w = length(fwidth(g)); float dotr = .085 + .05 * noise(floor(g) * .37);
    float dots = 1. - smoothstep(dotr - w * .6, dotr + w * .6, length(f));
    dots *= 1. - smoothstep(.25, 1., w);
    vec2 G = fract(g / 8.) - .5; vec2 lw = fwidth(g / 8.);
    float lines = max(1. - smoothstep(0., lw.x * 1.3, abs(G.x)), 1. - smoothstep(0., lw.y * 1.3, abs(G.y)));
    body += vec3(.25,.60,1.6) * (dots * .9 + lines * .16) * smoothstep(0., .16, k) * (1. - smoothstep(.55, 1.5, k));
    col += body * light * hug;
  }
  o = vec4(col, 1.);
}`;

/**
 * The picture's last stage: motion blur along the direction of travel, lens
 * ring, glow, film curve, then whatever shape it is shown on (tablet or full
 * window).
 */
const SHOW_VS = /* glsl */ `
in vec3 position; in vec2 uv; uniform mat3 uFlow; uniform vec4 uTab; uniform float uPad, uFull; uniform vec2 uView; out vec2 vQ;
void main(){
  if (uFull > .5) { vQ = vec2(0.); gl_Position = vec4(position.xy * 2., 0., 1.); return; }
  vec2 q = position.xy * (uTab.zw + uPad * 2.);
  vQ = q;
  vec2 css = (uFlow * vec3(uTab.x + uTab.z * .5 + q.x, uTab.y + uTab.w * .5 - q.y, 1.)).xy;
  gl_Position = vec4(css.x / uView.x * 2. - 1., 1. - css.y / uView.y * 2., 0., 1.);
}`;
const SHOW_FS = /* glsl */ `
in vec2 vQ; out vec4 o;
uniform sampler2D uHdr, uBloom, uSoft; uniform vec4 uTab; uniform vec2 uRes, uCentre, uView;
uniform float uFull, uMix, uBlur, uSpin, uChroma, uRing, uRingR, uWhite, uGlow, uStreak, uTime, uExposure, uScale; uniform vec3 uHaze;
vec3 film(vec2 uv){
  float asp = uView.x / uView.y; vec2 k = vec2(asp, 1.);
  vec2 d = (uv - uCentre) * k;
  float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy + fract(uTime * 7.) * 59., vec2(.06711056, .00583715))));
  vec3 c; float flat_ = 1. - sat(texture(uHdr, uv).a);
  float amount = uBlur * length(d) + abs(uSpin) * length(d) + uChroma;
  if (amount < .004) c = texture(uHdr, uv).rgb;
  else {
    vec3 acc = vec3(0.), wt = vec3(0.);
    for (int i = 0; i < TAPS; i++) {
      float t = (float(i) + j) / float(TAPS);
      float z = 1. - uBlur * t * .30;
      vec2 q = uCentre + (rot(uSpin * t * .35) * d * z) / k;
      vec3 w = mix(vec3(1.), spectrum(t) * 2. + .05, sat(uChroma * 9.));
      q += (uv - uCentre) * uChroma * (t - .5) * dot(d, d) * .55;
      acc += min(texture(uHdr, q).rgb, vec3(24.)) * w; wt += w;
    }
    c = acc / wt;
  }
  c += texture(uBloom, uv).rgb * uGlow;
  if (uStreak > 0.) {
    vec3 s = vec3(0.);
    for (int i = -7; i <= 7; i++) s += texture(uSoft, uv + vec2(float(i) * .012, 0.)).rgb * exp(-abs(float(i)) * .34);
    c += s * vec3(.35,.6,1.) * uStreak * .05;
  }
  // an iris-shaped ghost, split into its colours at the rim
  if (uRing > 0.) {
    vec2 p = (uv - .5) * k * 2.; float a = atan(p.y, p.x);
    float r = length(p * vec2(1., 1.04)) / uRingR;
    float patchy = .10 + 1.5 * noise(vec2(cos(a) * 1.7 + 4., sin(a) * 1.7 + uTime * .12)) * noise(vec2(cos(a) - uTime * .05, sin(a) + 7.));
    vec3 band = exp(-sq((vec3(r) - vec3(.965, 1.0, 1.04)) / vec3(.050,.060,.078)));
    vec3 veil = vec3(.10,.20,.38) * exp(-max(r - 1.03, 0.) * 5.5) * step(1.03, r) + vec3(.10,.20,.38) * smoothstep(.96, 1.03, r) * step(r, 1.03);
    c += (band * vec3(.20,.15,.22) + veil * .30) * patchy * uRing * .62;
    c += uHaze * smoothstep(.25, 1.8, r);
  }
  // white bursts out of the middle instead of fogging the whole window
  float burst = sat(uWhite * 2. - length(d));
  c = mix(c, vec3(9.), burst * burst);
  c = toSRGB(mix(tonemap(c * uExposure), c, flat_));
  c = mix(c, vec3(1.), smoothstep(.72, 1., burst));
  float g = hash12(gl_FragCoord.xy + fract(uTime) * 137.) - .5;
  return c + g * (.022 - .012 * luma(c));
}
void main(){
  vec2 screen = gl_FragCoord.xy / uRes;
  if (uFull > .5) { o = vec4(film(screen), 1.); return; }
  vec2 hs = uTab.zw * .5; float u = uTab.z / 634.;
  float r = 40. * u, bez = 24. * u, px = 1. / uScale;
  float d = roundedBox(vQ, hs, r);
  float aa = px * .8;
  if (d > aa) {
    vec2 q = vQ + vec2(-6., 16.) * u; float sd = max(roundedBox(q, hs, r), 0.);
    float sh = .30 * exp(-sd / (15. * u)) + .15 * exp(-sd / (46. * u));
    o = vec4(vec3(.10,.11,.20), sh * smoothstep(uTab.z * .16, 0., d)); return;
  }
  vec2 ih = hs - bez; float di = roundedBox(vQ, ih, r - bez * .72);
  vec3 c;
  // machined edge, then the black glass border
  float edge = smoothstep(-4.4 * u, -1.0 * u, d);
  vec2 n = normalize(vQ / hs + 1e-4);
  c = mix(vec3(.022,.022,.026), mix(vec3(.10,.10,.115), vec3(.34,.34,.37), sat(n.y * .6 + .35) * smoothstep(-2.4 * u, -.6 * u, d)), edge);
  float cam = length(vQ - vec2(-hs.x + bez * .5, 0.)) - 3. * u;
  c = mix(vec3(.05,.055,.09), c, smoothstep(-aa, aa, cam));
  if (di < aa) {
    vec2 l = vQ / (ih * 2.) + .5; float ai = ih.x / ih.y, av = uView.x / uView.y;
    vec2 cover = av > ai ? vec2(ai / av, 1.) : vec2(1., av / ai);
    vec2 local = .5 + (l - .5) * cover;
    vec3 f = film(mix(local, screen, uMix));
    c = mix(f, c, smoothstep(-aa, aa, di));
  }
  o = vec4(c, 1. - smoothstep(-aa, aa, d));
}`;

/** One light for each place in the tunnel: frame, hall, lens, web. */
const PALETTES = [
  { a: [1, 1, 1], b: [0.30, 1, 0.80], tint: [0.8, 0.95, 1], haze: [0.0004, 0.001, 0.0014], key: [0.9, 1.0, 1.05] },
  { a: [1.15, 0.78, 0.46], b: [0.72, 0.10, 0.17], tint: [1.1, 0.62, 0.5], haze: [0.010, 0.0022, 0.0026], key: [1.25, 0.98, 0.78] },
  { a: [0.42, 0.68, 1.25], b: [1.2, 0.62, 0.20], tint: [0.5, 0.7, 1.2], haze: [0.0012, 0.003, 0.011], key: [0.8, 0.95, 1.2] },
  { a: [1, 0.10, 0.44], b: [0.20, 0.55, 1], tint: [1.7, 0.45, 1.35], haze: [0.036, 0.006, 0.040], key: [1.1, 0.6, 0.9] },
];

export type JourneyAssets = { figure: THREE.BufferGeometry; rig: Rig; stickers?: THREE.Texture; hall?: THREE.Texture };

/** Stands in for a picture that is still on its way: drawn, but clear. */
const nothing = () => {
  const t = new THREE.DataTexture(new Uint8Array(4), 1, 1);
  t.needsUpdate = true;
  return t;
};

/**
 * Everything between "useful products" and the footer, as one continuous shot.
 * `s` is the only clock: viewport heights scrolled since the section began.
 */
export class Journey implements Actor {
  s = -9;
  /** CSS box of the tablet inside the un-transformed flow, and the flow matrix. */
  tablet = { x: 0, y: 0, w: 1, h: 1 };
  flow = new THREE.Matrix3();
  zoom = 0;
  visible = false;
  readonly figure: Figure;
  private tunnel: Tunnel;
  private corridor: Corridor;
  private monitor: Monitor | null = null;
  private finale: Finale;
  private voidScene = new THREE.Scene();
  private room = new THREE.Scene();
  private roomCam = new THREE.PerspectiveCamera(C.room.fov, 1, 0.05, 80);
  private cam = new THREE.PerspectiveCamera(C.void.fov, 1, 0.05, 90);
  private horizon = new Pass(HORIZON_FS, { uAspect: { value: 1 }, uSink: { value: 0 }, uTime: { value: 0 }, uTilt: { value: 0 } });
  private hdr: THREE.WebGLRenderTarget;
  private picture: THREE.WebGLRenderTarget;
  private bloom: Bloom;
  private show: THREE.Mesh;
  private u: Uniforms;
  private narrow = 0;
  private unit = 1;
  private look = { x: 0, y: 0 };
  /** The eyes: quicker than the head, and they can be told where to look. */
  private eye = { x: 0, y: 0 };
  private stride = 0;
  private tint = new THREE.Vector3();
  private clear = new THREE.Color(0, 0, 0);
  private daylight = new THREE.Color(0.7, 0.85, 1.9);

  constructor(private stage: Stage, assets: JourneyAssets) {
    const tier = stage.tier;
    this.figure = new Figure(assets.figure, assets.rig);
    this.tunnel = new Tunnel(tier === "high" ? 27 : 22, tier === "high" ? 6200 : tier === "medium" ? 3400 : 1900, assets.hall ?? nothing());
    PALETTES.forEach((p, i) => {
      this.tunnel.u.uPA.value[i].fromArray(p.a);
      this.tunnel.u.uPB.value[i].fromArray(p.b);
    });
    this.corridor = new Corridor(21);
    this.finale = new Finale(assets.stickers ?? nothing(), tier === "low" ? 40 : 90);
    this.voidScene.add(this.tunnel.group, this.figure.root);
    this.room.add(this.finale.bokeh, this.finale.stickers);
    this.hdr = target(8, 8, { depthBuffer: true, samples: tier === "high" ? 4 : 2 });
    this.picture = target(8, 8, { depthBuffer: true, samples: tier === "high" ? 4 : 2 });
    this.bloom = new Bloom(tier === "low" ? 4 : 6);
    this.show = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      material(
        SHOW_VS,
        SHOW_FS,
        {
          uHdr: { value: this.hdr.texture }, uBloom: { value: this.bloom.texture }, uSoft: { value: this.bloom.soft },
          uFlow: { value: this.flow }, uTab: { value: new THREE.Vector4() }, uPad: { value: 120 }, uFull: { value: 0 }, uMix: { value: 0 },
          uView: { value: new THREE.Vector2() }, uRes: { value: new THREE.Vector2() }, uCentre: { value: new THREE.Vector2(0.5, 0.5) }, uScale: { value: 1 },
          uBlur: { value: 0 }, uSpin: { value: 0 }, uChroma: { value: 0 }, uRing: { value: 0 }, uRingR: { value: 1.3 }, uWhite: { value: 0 },
          uGlow: { value: 0.12 }, uStreak: { value: 0 }, uTime: { value: 0 }, uExposure: { value: 1 }, uHaze: { value: new THREE.Vector3() },
        },
        { transparent: true, depthTest: false, depthWrite: false, defines: { TAPS: tier === "high" ? 18 : tier === "medium" ? 9 : 7 } },
      ),
    );
    this.u = (this.show.material as THREE.RawShaderMaterial).uniforms;
    this.show.frustumCulled = false;
    this.show.renderOrder = 20;
    this.show.visible = false;
    stage.scene.add(this.show);
  }

  /** Pictures from later in the shot, which the opening does not wait for. */
  dress(late: { stickers?: THREE.Texture; hall?: THREE.Texture }) {
    if (late.hall) this.tunnel.u.uSheet.value = late.hall;
    if (late.stickers) this.finale.u.uMap.value = late.stickers;
    for (const t of [late.hall, late.stickers]) if (t) this.stage.renderer.initTexture(t);
  }

  resize() {
    const { w, h } = engine.size;
    const k = this.stage.dpr;
    const W = Math.round(w * k);
    const H = Math.round(h * k);
    this.hdr.setSize(W, H);
    this.picture.setSize(W, H);
    this.bloom.resize(W, H);
    this.u.uView.value.set(w, h);
    this.u.uRes.value.set(W, H);
    const aspect = w / h;
    for (const c of [this.cam, this.roomCam, this.corridor.camera]) {
      c.aspect = aspect;
      c.updateProjectionMatrix();
    }
    // In a portrait window the shot is framed from further back.
    this.narrow = 1 - range(aspect, 0.5, 1.25);
    this.unit = lerp(1, 1.34, this.narrow);
    const height = 2 * C.room.glass * this.unit * Math.tan((C.room.fov / 2) * RAD);
    if (this.monitor) {
      this.room.remove(this.monitor.group);
      this.monitor.dispose();
    }
    this.monitor = new Monitor(height * aspect, height, this.picture.texture, this.stage.tier === "low" ? 16 : 26);
    this.monitor.group.position.z = -C.room.glass * this.unit;
    this.room.add(this.monitor.group);
  }

  get dark() {
    const s = this.s;
    if (s < 0) return null;
    if (s < 3.02) return false;
    return s < 35.25 || s > 39.5;
  }

  update(f: Frame) {
    const s = this.s;
    this.visible = s > -1.1 && s < T.length + 1.02;
    this.show.visible = this.visible;
    if (!this.visible) return;
    const u = this.u;
    const v = clamp(engine.scroll.vSmooth / engine.size.h / 3.2, -1, 1);
    const p = engine.pointer;
    this.look.x = damp(this.look.x, p.active && p.fine ? p.sx : 0, 3, f.dt);
    this.look.y = damp(this.look.y, p.active && p.fine ? p.sy : 0, 3, f.dt);
    const near = p.active && p.fine && p.still < 4 ? 1 : 0;
    this.eye.x = damp(this.eye.x, clamp(at(T.gaze.x, s) + near * p.nx * 0.9, -1, 1), 11, f.dt);
    this.eye.y = damp(this.eye.y, clamp(at(T.gaze.y, s) + near * p.ny * 0.7, -1, 1), 11, f.dt);

    u.uTime.value = f.time;
    u.uFull.value = this.zoom >= 1 ? 1 : 0;
    u.uMix.value = this.zoom;
    u.uTab.value.set(this.tablet.x, this.tablet.y, this.tablet.w, this.tablet.h);
    const e = this.flow.elements;
    u.uScale.value = Math.hypot(e[0], e[1]) * this.stage.dpr;
    u.uWhite.value = at(T.white, s);
    u.uRing.value = at(T.ring, s) * (1 + Math.abs(v) * 0.6);
    u.uRingR.value = lerp(1.36, 1.2, this.narrow) + Math.sin(s * 0.55) * 0.06 + range(s, 15, 19) * 0.26;
    u.uStreak.value = 0;
    u.uSpin.value = 0;

    if (s < 35.6) this.travel(s, v, f);
    else this.arrive(s, v, f);
  }

  /** Blinks, breathes, follows the pointer and trails a little behind the scroll. */
  private secondary(s: number, v: number, f: Frame, free: number): Record<string, [number, number, number]> {
    const t = f.time;
    const a = Math.sin(t * 0.8) * 3.2 * free;
    const b = Math.sin(t * 0.63 + 1.7) * 3.6 * free;
    const drag = v * 16 * free;
    // three waves, a rest, three waves
    const wave = range(s, 46.05, 46.4) * Math.sin(t * 7.4) * 15 * range(Math.sin(t * 1.05) + 0.55, 0, 0.5);
    return {
      head: [-this.look.y * 13 + Math.sin(t * 0.5) * 1.5, this.look.x * 26, 0],
      spine: [Math.sin(t * 1.25 + 0.6) * 0.7, this.look.x * 4, 0],
      chest: [Math.sin(t * 1.25) * 1.3, this.look.x * 6, 0],
      shoulderL: [drag, 0, a + Math.abs(drag) * 0.5],
      shoulderR: [drag * 0.8, 0, -b - Math.abs(drag) * 0.5],
      elbowL: [-Math.abs(a) - 2, 0, 0],
      elbowR: [-Math.abs(b) - 2, 0, wave],
      handL: [b, 0, a],
      handR: [a, 0, wave * 0.5],
      hipL: [drag * 0.6 + b * 0.8, 0, 0],
      hipR: [drag * 0.6 + a * 0.8, 0, 0],
      kneeL: [Math.abs(drag) * 0.7 + 2 * free, 0, 0],
      kneeR: [Math.abs(drag) * 0.7 + 2 * free, 0, 0],
    };
  }

  /** Tablet, open space and both halves of the tunnel share one camera. */
  private travel(s: number, v: number, f: Frame) {
    if (this.figure.root.parent !== this.voidScene) this.voidScene.add(this.figure.root);
    const u = this.u;
    const F = this.figure;
    const G = T.figure;
    const open = at(C.tunnel.open, s);
    const fov = at(C.tunnel.lens, s) + this.narrow * open * 12;
    const ratio = Math.tan((C.void.fov / 2) * RAD) / Math.tan((fov / 2) * RAD);
    const inTunnel = s > 14.4;

    const cam = this.cam;
    cam.fov = fov;
    cam.updateProjectionMatrix();
    const calm = 1 - open * 0.5;
    cam.position.set(at(C.void.swayX, s) + at(C.tunnel.swayX, s) + this.look.x * 0.10 * calm, at(C.void.swayY, s) + at(C.tunnel.swayY, s) + this.look.y * 0.07 * calm, 0);
    cam.rotation.set(this.look.y * 0.012 + at(C.tunnel.tilt, s), -this.look.x * 0.016 + at(C.tunnel.pan, s), at(C.tunnel.roll, s));

    const m = this.unit;
    const d = at(G.distance, s) * m * ratio;
    // In a tall window the words sit above and the figure below, so it never moves aside.
    const aside = 1 - this.narrow;
    const low = this.narrow * range(s, 5.2, 6.2) * (1 - range(s, 10.4, 11.2)) * 0.46;
    const feet = (at(G.y, s) + 0.9) * m - 0.9 - low + Math.sin(f.time * 0.55) * 0.018;
    F.pose(T.poses as PoseKey[], s, this.secondary(s, v, f, 1));
    F.place(at(G.x, s) * m * lerp(0.12, 1, aside) + cam.position.x * open, feet + cam.position.y * open, -d, at(G.yaw, s) + Math.sin(f.time * 0.35) * 2, at(G.pitch, s), at(G.roll, s) + Math.sin(f.time * 0.42) * 1.6);

    // light on the figure: cool daylight outside, the tunnel's own colours inside
    const k = at(T.tunnel.palette, s);
    const i = Math.min(2, Math.floor(k));
    const t = k - i;
    const A = PALETTES[i];
    const B = PALETTES[i + 1];
    const mix = (n: "a" | "b" | "tint" | "haze" | "key", out: THREE.Vector3) => out.set(lerp(A[n][0], B[n][0], t), lerp(A[n][1], B[n][1], t), lerp(A[n][2], B[n][2], t));
    const L = F.u;
    const lit = range(s, 15, 17.5);
    const core = at(T.tunnel.core, s);
    L.uTime.value = f.time;
    F.mood(T.face, s, f.time, this.eye.x, this.eye.y);
    L.uKeyDir.value.set(-0.5, 0.72, 0.5).normalize();
    L.uKey.value.set(1.75, 1.8, 1.95).multiplyScalar(lerp(1, 0.30, lit));
    L.uSky.value.set(0.10, 0.12, 0.17).multiplyScalar(lerp(1, 0.55, lit));
    L.uGround.value.set(0.008, 0.016, 0.06).multiplyScalar(lerp(1, 0.6, lit));
    const horizon = 1 - at(T.tablet.horizon, s);
    L.uRimDir.value.set(0.85, 0.15, -0.6).normalize();
    L.uRim2Dir.value.set(-0.6, lerp(0.2, -0.6, horizon), -0.6).normalize();
    mix("a", L.uRim.value).multiplyScalar(lerp(0.35, 1.1, lit) + core * 0.5);
    if (lit > 0) L.uKey.value.multiply(mix("key", this.tint)).multiplyScalar(1 + 1.6 * (range(k, 0.3, 1) - range(k, 2, 2.6)));
    if (lit > 0) mix("b", L.uRim2.value).multiplyScalar(1.0 * lit + core * 0.4);
    else L.uRim2.value.set(0.08, 0.3, 1).multiplyScalar(0.9 * horizon + 0.12);
    L.uEnv.value = lerp(1, 0.45, lit);
    L.uFade.value = lerp(1, 1.15, lit);
    L.uFogAmt.value = 0;

    const tu = this.tunnel.u;
    this.tunnel.group.visible = inTunnel;
    if (inTunnel) {
      tu.uTravel.value = at(C.tunnel.travel, s);
      tu.uTwist.value = at(T.tunnel.twist, s);
      tu.uMorph.value = at(T.tunnel.morph, s);
      tu.uLight.value = at(T.tunnel.light, s);
      tu.uCore.value = core;
      tu.uTime.value = f.time;
      tu.uStreak.value = Math.abs(v) * 2.2;
      tu.uTall.value = this.narrow;
      this.tunnel.look(tu.uTravel.value, tu.uMorph.value);
      mix("tint", tu.uTint.value);
    }
    mix("haze", u.uHaze.value).multiplyScalar(lit);
    u.uBlur.value = inTunnel ? at(T.tunnel.blur, s) * (0.34 + Math.abs(v) * 1.1) : 0;
    u.uSpin.value = v * 0.25 * at(T.tunnel.twist, s) * 0.3;
    u.uChroma.value = lerp(0, 0.010, open) + Math.abs(v) * 0.014 * open;
    u.uGlow.value = lerp(0.05, 0.26, open) + core * 0.03;
    u.uExposure.value = 1.05;
    this.clear.setRGB(0, 0, 0);
    this.horizon.u.uSink.value = at(T.tablet.horizon, s);
    this.horizon.u.uTilt.value = 0.10 - this.look.x * 0.01;
    this.horizon.u.uAspect.value = engine.size.w / engine.size.h;
    this.horizon.u.uTime.value = f.time;
  }

  /** Arcade, monitor, landing and the last scene share the room camera. */
  private arrive(s: number, v: number, f: Frame) {
    if (this.figure.root.parent !== this.room) this.room.add(this.figure.root);
    const u = this.u;
    const F = this.figure;
    const G = T.arcade;
    const m = this.unit;
    const M = this.monitor!;
    const cam = this.roomCam;
    // The camera steps aside at the end, so the words have a side of their own.
    const truck = -at(C.room.truck, s) * 0.66 * (1 - this.narrow);
    const co = this.corridor;

    const pull = at(C.room.pull, s) * m;
    const drop = at(C.room.drop, s) * m;
    const shake = at(C.room.handheld, s);
    const t = f.time;
    const settled = range(s, 39.4, 41);
    cam.position.set(
      truck + this.look.x * 0.07 * settled * range(s, 41, 41.5) + Math.sin(t * 17) * 0.008 * shake,
      drop + this.narrow * 0.76 * ease.inOut(range(s, 45.2, 46.3)) + this.look.y * 0.05 * range(s, 41, 41.5) + Math.sin(t * 21 + 2) * 0.008 * shake,
      pull,
    );
    cam.rotation.set(0, 0, at(C.room.tilt, s));

    const total = at(G.distance, s) * m;
    // While it runs, its boots are on the arcade's own floor.
    const half = Math.tan((C.arcade.fov / 2) * RAD);
    const wide = lerp(C.arcade.fov, 74, this.narrow * 0.6);
    const floor = (-C.arcade.height * half) / Math.tan((wide / 2) * RAD);
    const run = at(G.run, s);
    this.stride += f.dt * (7.6 + Math.abs(v) * 9);
    const step = Math.sin(this.stride);
    const feet = lerp((at(G.feet, s) + 0.9) * m - 0.9, floor + run * Math.abs(Math.cos(this.stride)) * 0.07, at(G.ground, s));
    const plant = at(G.plant, s);
    const free = 1 - plant * 0.86;
    F.pose(T.poses as PoseKey[], s, this.secondary(s, v * free, f, free * (1 - run * 0.8)), run > 0 ? { a: "runA", b: "runB", k: 0.5 + 0.5 * step, w: run } : undefined);
    F.place(Math.sin(t * 0.5) * 0.012 * free, drop + feet + Math.sin(t * 0.9) * 0.012 * free, pull - total, at(G.yaw, s), at(G.pitch, s), at(G.roll, s), plant);

    const breakAt = at(T.monitor.shatter, s);
    const light = at(T.monitor.light, s);
    const inArcade = s < 45.2;
    M.group.visible = inArcade;
    M.shards.visible = s > 40.9;
    M.u.uBreak.value = breakAt;
    M.u.uCrack.value = at(T.monitor.crack, s);
    M.u.uDim.value = 1 - range(s, 44.9, 45.3);
    M.light = light;
    // A hair larger than the window until the frame is meant to show.
    M.screen.scale.setScalar(pull < 0.001 ? 1.004 : 1);

    const travel = at(C.arcade.travel, s);
    const cu = co.u;
    cu.uTravel.value = travel;
    cu.uTwist.value = at(C.arcade.twist, s);
    cu.uTime.value = t;
    const seen = (total * Math.tan((C.room.fov / 2) * RAD)) / Math.tan((C.arcade.fov / 2) * RAD);
    cu.uFoot.value.set(0, 0, -travel - seen);
    cu.uFootOn.value = range(s, 38.6, 39.6) * (1 - range(s, 41.5, 42.4));
    cu.uFlood.value = 0;
    co.camera.fov = wide;
    co.camera.updateProjectionMatrix();
    co.camera.position.set(0, C.arcade.height, -travel);
    co.camera.rotation.set(0, 0, at(C.arcade.roll, s));

    const end = range(s, 44.3, 45.2);
    const L = F.u;
    const fin = range(s, 45.4, 46.4);
    L.uTime.value = t;
    F.mood(T.face, s, t, this.eye.x, this.eye.y);
    L.uKeyDir.value.set(lerp(-0.4, -0.55, end), lerp(0.5, 0.62, end), 0.72).normalize();
    L.uKey.value.set(lerp(0.95, 1.12, end), lerp(1.0, 1.18, end), lerp(1.5, 1.5, end));
    L.uSky.value.set(lerp(0.10, 0.07, end), lerp(0.12, 0.09, end), lerp(0.62, 0.17, end));
    L.uGround.value.set(lerp(0.04, 0.02, end), lerp(0.05, 0.022, end), lerp(0.75, 0.10, end));
    L.uRimDir.value.set(0.92, 0.2, -0.35).normalize();
    L.uRim2Dir.value.set(-0.92, 0.2, -0.35).normalize();
    // Last light: a warm key from the words' side, the cobalt of the screen behind.
    L.uKey.value.lerp(this.tint.set(1.72, 1.58, 1.42), fin);
    const side = lerp(2.4, 0.5, end) + fin * 0.9;
    L.uRim.value.set(0.55 * side, 0.68 * side, 1.25 * side);
    L.uRim2.value.set(0.55 * side, 0.68 * side, 1.25 * side);
    L.uEnv.value = lerp(0.8, 0.7, end);
    L.uFade.value = 1;
    L.uFog.value.set(0.34, 0.44, 1.5);
    L.uFogAmt.value = 1 - Math.exp(-Math.max(seen - 8, 0) * 0.05);

    const S = this.finale;
    const arriveIn = at(T.finale.stickers, s);
    S.stickers.visible = arriveIn > 0;
    S.u.uIn.value = arriveIn;
    S.u.uTall.value = this.narrow > 0.5 ? 1 : 0;
    S.u.uTime.value = t;
    S.u.uPointer.value.set(this.look.x, this.look.y);
    const h = Math.tan((C.room.fov / 2) * RAD);
    S.u.uView.value.set(h * cam.aspect, h);
    S.u.uRise.value = range(s, 46.6, 48.8) * 0.5;
    const dots = at(T.finale.bokeh, s);
    S.bokeh.visible = dots > 0;
    S.bokeh.position.set(truck, drop, pull - 0.6);
    S.b.uIn.value = dots;
    S.b.uTime.value = t;
    S.b.uRise.value = (s - 45.6) * 0.32;
    S.b.uPointer.value.set(this.look.x, this.look.y);

    u.uBlur.value = at(T.arcade.blur, s) * (0.62 + Math.abs(v) * 0.7);
    u.uSpin.value = at(T.arcade.spin, s) * 0.55;
    u.uChroma.value = 0.008 + shake * 0.02;
    u.uGlow.value = lerp(0.115, 0.06, range(s, 38, 40)) + end * 0.03;
    u.uStreak.value = dots * 0.25;
    u.uExposure.value = 1;
    u.uHaze.value.set(0, 0, 0);
    const bg = light * (1 - end);
    this.clear.setRGB(0.0012 * bg, 0.0016 * bg, 0.03 * bg);
  }

  prerender(r: THREE.WebGLRenderer) {
    if (!this.visible) return;
    const s = this.s;
    if (s < 35.6) {
      r.setRenderTarget(this.hdr);
      r.setClearColor(this.clear, 1);
      r.clear(true, true, false);
      if (at(T.tablet.horizon, s) < 1) this.horizon.render(r, this.hdr);
      r.render(this.voidScene, this.cam);
    } else {
      if (s < 45.2) {
        r.setRenderTarget(this.picture);
        r.setClearColor(this.daylight, 1);
        r.clear(true, true, false);
        r.render(this.corridor.scene, this.corridor.camera);
      }
      r.setRenderTarget(this.hdr);
      r.setClearColor(this.clear, 1);
      r.clear(true, true, false);
      r.render(this.room, this.roomCam);
    }
    this.bloom.render(r, this.hdr);
  }

  /** Compiles every shader in the shot before the reader gets there. */
  async warm(whole = true) {
    if (!whole) return this.stage.compile(this.room, this.roomCam);
    this.tunnel.group.visible = true;
    await Promise.all([this.stage.compile(this.voidScene, this.cam), this.stage.compile(this.corridor.scene, this.corridor.camera), this.stage.compile(this.room, this.roomCam)]);
  }

  dispose() {
    this.stage.scene.remove(this.show);
    this.show.geometry.dispose();
    (this.show.material as THREE.Material).dispose();
    this.figure.dispose();
    this.tunnel.dispose();
    this.corridor.dispose();
    this.monitor?.dispose();
    this.finale.dispose();
    this.horizon.dispose();
    this.bloom.dispose();
    this.hdr.dispose();
    this.picture.dispose();
  }
}

