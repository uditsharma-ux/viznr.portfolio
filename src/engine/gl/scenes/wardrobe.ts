import * as THREE from "three";
import { engine, type Frame } from "../../engine";
import { damp, ease } from "../../math";
import { material, type Uniforms } from "../glsl";
import type { Actor, Stage } from "../stage";

/**
 * A plastered room with one tall window. The same light is worked out for the
 * wall and for the clothes hanging in front of it, so the sun crosses both
 * together, turns orange, and leaves the lamp to it.
 */
const LIGHT = /* glsl */ `
uniform vec4 uPin; uniform float uClock, uTime;
float pane(vec2 q, vec2 c, vec2 h, float s){ vec2 d = abs(q - c) - h; return (1. - smoothstep(-s, s, d.x)) * (1. - smoothstep(-s, s, d.y)); }
/* p runs 0..1 across the room and 0..1 up it. */
vec3 sun(vec2 p){
  float asp = uPin.z / uPin.w, low = smoothstep(.15, .75, uClock);
  vec2 q = vec2((p.x - .5) * asp, p.y - .5);
  q.x -= mix(-.62, .78, uClock) * min(asp, 1.5) * .62; q.x -= q.y * mix(.34, .95, low); q.y -= mix(.02, -.10, low);
  float s = mix(.010, .045, low), m = 0.;
  for (int i = 0; i < 2; i++) for (int j = 0; j < 3; j++) m += pane(q, vec2(float(i) * .27 - .135, float(j) * .30 - .30), vec2(.122, .138) * vec2(mix(1., 1.25, low), 1.), s);
  // leaves outside, moving
  float leaf = noise(q * 5.2 + vec2(uTime * .10, uTime * .06)) * .62 + noise(q * 11. - uTime * .13) * .38;
  m *= mix(1., smoothstep(.34, .62, leaf), .52);
  float up = (1. - smoothstep(.50, .80, uClock));
  return mix(vec3(1., .955, .86), vec3(1.25, .60, .24), low) * m * up;
}
float dusk(){ return smoothstep(.34, .92, uClock); }
float lamp(vec2 p){ vec2 q = (p - vec2(.70, 1.06)) * vec2(uPin.z / uPin.w, 1.); return exp(-dot(q, q) * 1.35) * smoothstep(.55, 1., uClock); }
vec2 inRoom(vec2 w){ return (w - uPin.xy) / uPin.zw + .5; }`;

const ROOM_VS = /* glsl */ `
in vec3 position; uniform vec4 uPin; out vec2 vP;
void main(){ vP = position.xy + .5; gl_Position = projectionMatrix * viewMatrix * vec4(uPin.xy + position.xy * uPin.zw, 0., 1.); }`;
const ROOM_FS = /* glsl */ `
${LIGHT}
in vec2 vP; out vec4 o;
void main(){
  float asp = uPin.z / uPin.w, d = dusk(); vec2 q = vP * vec2(asp, 1.);
  float trowel = noise(q * vec2(3.2, 5.) + noise(q * 9.) * .7) * .6 + noise(q * vec2(17., 31.)) * .25 + noise(q * 90.) * .15;
  vec3 day = vec3(.925, .890, .825), night = vec3(.118, .052, .062);
  vec3 c = mix(day, night, d) * (1. + (trowel - .5) * mix(.050, .16, d));
  c *= 1. - mix(.16, .34, d) * dot(vP - .5, vP - .5) * 2.;
  c += sun(vP) * mix(.16, .30, smoothstep(.2, .7, uClock)) * (1. + (trowel - .5) * .3);
  c += vec3(.60, .30, .17) * lamp(vP) * (.75 + (trowel - .5) * .5);
  // where the wall meets the floor
  float f = smoothstep(.070, .066, vP.y); c = mix(c, c * mix(.90, .60, d) - .012, f); c -= exp(-abs(vP.y - .068) * 160.) * .05;
  c += (hash12(gl_FragCoord.xy) - .5) * .010;
  o = vec4(c, 1.);
}`;

const CLOTH_VS = /* glsl */ `
in vec3 position; in vec2 uv; uniform vec4 uRect; uniform vec2 uPull, uCast; uniform float uRot, uSway, uSeed, uTime, uFlip, uGrow; out vec2 vUv, vW; out float vFold;
void main(){
  vec2 q = position.xy * uGrow; float down = clamp(.5 - q.y, 0., 1.), hang = pow(down, 1.5);
  float a = q.y * 5.2 - uTime * 1.15 + uSeed, b = q.x * 7. + q.y * 3. + uTime * .8 + uSeed * 2.;
  float wave = (sin(a) * .6 + sin(b) * .4) * hang * uSway;
  vFold = cos(b) * hang * uSway;
  q.x *= cos(uFlip);
  vec2 p = q * uRect.zw; p.x += wave * uRect.w * .022; p += uPull * hang * uRect.w;
  p.y += abs(uPull.x) * hang * uRect.w * .22;
  p = rot(uRot) * p + uRect.xy + uCast;
  vUv = (position.xy * uGrow) + .5; vW = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 0., 1.);
}`;
const CLOTH_FS = /* glsl */ `
${LIGHT}
in vec2 vUv, vW; in float vFold; out vec4 o; uniform sampler2D uMap; uniform float uHover, uOn, uFlip;
void main(){
  vec4 t = texture(uMap, vUv); vec2 p = inRoom(vW); if (t.a < .004 || p.y < 0. || p.y > 1.) discard;
  float d = dusk();
  vec3 c = t.rgb * mix(vec3(1.), vec3(.80, .66, .62), d) * (1. + vFold * .16);
  c += t.rgb * sun(p) * .30 + t.a * sun(p) * .030;
  c += (t.rgb * 1.05 + t.a * .022) * vec3(1., .62, .42) * lamp(p) * .62;
  c *= 1. + uHover * .10; c *= .55 + .45 * abs(cos(uFlip));
  o = vec4(min(c, vec3(t.a)), t.a) * uOn;
}`;
const CAST_FS = /* glsl */ `
${LIGHT}
in vec2 vUv, vW; in float vFold; out vec4 o; uniform sampler2D uMap; uniform float uOn, uSoft;
void main(){
  float in_ = inRoom(vW).y; if (in_ < 0. || in_ > 1.) discard; // nothing leaves the room, not even a shadow
  if (any(lessThan(vUv, vec2(-.12))) || any(greaterThan(vUv, vec2(1.12)))) discard;
  float a = 0.; for (int i = 0; i < 8; i++) { float k = float(i) * 2.4, r = sqrt((float(i) + .5) / 8.) * .035; vec2 u = vUv + vec2(cos(k), sin(k)) * r; a += textureLod(uMap, u, uSoft).a * step(0., u.x) * step(u.x, 1.) * step(0., u.y) * step(u.y, 1.); }
  a = a / 8. * mix(.30, .52, dusk()) * uOn; o = vec4(vec3(.055, .022, .020) * a, a);
}`;

const NAME_VS = /* glsl */ `in vec3 position; in vec2 uv; uniform vec4 uRect; out vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * viewMatrix * vec4(uRect.xy + position.xy * uRect.zw, 0., 1.); }`;
const NAME_FS = /* glsl */ `in vec2 vUv; out vec4 o; uniform sampler2D uMap; uniform vec3 uInk; uniform float uIn, uOut; void main(){ vec2 u = vUv; float lag = u.x * .45; float k = 1. - pow(1. - sat(uIn * 1.45 - lag), 3.), l = sat(uOut * 1.45 - lag); u.y += (1. - k) * .92 - l * l * .92; if (u.y < .02 || u.y > .98) discard; float a = texture(uMap, u).a; o = vec4(uInk * a, a); }`;

type Cut = { map: THREE.Texture; w: number; h: number };
const store = new Map<string, Promise<Cut>>();
const done = new Map<string, Cut>();
function loadCut(src: string) {
  if (!store.has(src))
    store.set(
      src,
      (async () => {
        const res = await fetch(src);
        if (!res.ok) throw new Error(`${src}: ${res.status}`);
        const bmp = await createImageBitmap(await res.blob(), { imageOrientation: "flipY", premultiplyAlpha: "premultiply", colorSpaceConversion: "none" });
        const map = new THREE.Texture(bmp);
        map.flipY = false;
        map.generateMipmaps = true;
        map.minFilter = THREE.LinearMipmapLinearFilter;
        map.anisotropy = 4;
        map.needsUpdate = true;
        const cut = { map, w: bmp.width, h: bmp.height };
        done.set(src, cut);
        return cut;
      })().catch((e) => {
        store.delete(src);
        throw e;
      }),
    );
  return store.get(src)!;
}

/** Where a piece should hang this frame, in pixels from the middle of the window, y up. */
export type Hang = { src: string; x: number; y: number; h: number; rot: number; on: number; depth: number; sway: number; hot: boolean };

class Piece {
  readonly cloth: THREE.Mesh;
  readonly cast: THREE.Mesh;
  private u: Uniforms;
  private src = "";
  private cut?: Cut;
  private next?: Cut;
  private flip = 0;
  private x = 0;
  private pull = 0;
  /** A piece that arrives late fades in; one that was ready is simply there. */
  private here = 0;
  aspect = 0.6;

  constructor(scene: THREE.Scene, shared: Uniforms, plane: THREE.PlaneGeometry, seed: number) {
    const mix = { transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } as const;
    this.u = { ...shared, uMap: { value: null }, uRect: { value: new THREE.Vector4() }, uPull: { value: new THREE.Vector2() }, uRot: { value: 0 }, uSway: { value: 1 }, uSeed: { value: seed * 2.7 }, uFlip: { value: 0 }, uHover: { value: 0 }, uOn: { value: 1 }, uSoft: { value: 4 } };
    this.cloth = new THREE.Mesh(plane, material(CLOTH_VS, CLOTH_FS, { ...this.u, uCast: { value: new THREE.Vector2() }, uGrow: { value: 1 } }, mix));
    this.cast = new THREE.Mesh(plane, material(CLOTH_VS, CAST_FS, { ...this.u, uCast: shared.uCast, uGrow: { value: 1.24 } }, mix));
    for (const m of [this.cloth, this.cast]) {
      m.frustumCulled = false;
      m.visible = false;
      scene.add(m);
    }
    this.cast.renderOrder = 5;
  }

  hang(t: Hang, f: Frame) {
    if (t.src !== this.src) {
      this.src = t.src;
      const want = t.src;
      const got = done.get(want);
      if (got && !this.cut) {
        this.cut = got;
        this.u.uMap.value = got.map;
        this.here = 1;
      } else loadCut(want).then((c) => {
        if (this.src !== want) return;
        if (this.cut) this.next = c;
        else {
          this.cut = c;
          this.u.uMap.value = c.map;
        }
      }, () => {});
    }
    // A swapped piece turns on its hanger and comes back round as the other one.
    if (this.next) {
      this.flip = Math.min(Math.PI / 2, this.flip + f.dt * 7);
      if (this.flip >= Math.PI / 2) {
        this.cut = this.next;
        this.u.uMap.value = this.next.map;
        this.next = undefined;
        this.flip = -Math.PI / 2;
      }
    } else if (this.flip < 0) this.flip = Math.min(0, this.flip + f.dt * 5);
    const shown = t.on > 0.002 && !!this.cut;
    this.cloth.visible = this.cast.visible = shown;
    const v = clampV((t.x - this.x) / Math.max(f.dt, 0.004) / engine.size.h);
    this.x = t.x;
    this.pull = damp(this.pull, -v * 0.10, 6, f.dt);
    if (!shown) return;
    this.aspect = this.cut!.w / this.cut!.h;
    const u = this.u;
    u.uRect.value.set(t.x, t.y, t.h * this.aspect, t.h);
    u.uRot.value = t.rot + this.pull * 0.8;
    u.uPull.value.set(this.pull, 0);
    u.uSway.value = t.sway * (1 + Math.min(1.6, Math.abs(engine.scroll.vSmooth) / 1600));
    u.uFlip.value = this.flip;
    this.here = damp(this.here, 1, 6, f.dt);
    u.uOn.value = t.on * this.here;
    u.uHover.value = damp(u.uHover.value, t.hot ? 1 : 0, 8, f.dt);
    this.cloth.renderOrder = 6 + t.depth;
  }

  dispose(scene: THREE.Scene) {
    for (const m of [this.cloth, this.cast]) {
      scene.remove(m);
      (m.material as THREE.Material).dispose();
    }
  }
}
const clampV = (v: number) => Math.max(-3, Math.min(3, v));

export class Wardrobe implements Actor {
  visible = false;
  /** Top of the pinned window in pixels. */
  top = 0;
  /** 0 is ten in the morning, 1 is eight at night. */
  clock = 0;
  name = { x: 0, y: 0, scale: 1, in: 0, out: 0, ink: [0, 0, 0] as [number, number, number] };
  hangs = new Map<Element, Hang>();
  private pieces = new Map<Element, Piece>();
  private shared: Uniforms = { uPin: { value: new THREE.Vector4() }, uClock: { value: 0 }, uTime: { value: 0 }, uCast: { value: new THREE.Vector2() } };
  private plane = new THREE.PlaneGeometry(1, 1, 18, 26);
  private quad = new THREE.PlaneGeometry(1, 1);
  private room: THREE.Mesh;
  private title: THREE.Mesh;
  private card = { w: 1, h: 1 };

  constructor(private stage: Stage) {
    this.room = new THREE.Mesh(this.quad, material(ROOM_VS, ROOM_FS, this.shared, { depthTest: false, depthWrite: false }));
    this.room.renderOrder = 4;
    this.title = new THREE.Mesh(this.quad, material(NAME_VS, NAME_FS, { uMap: { value: null }, uRect: { value: new THREE.Vector4() }, uInk: { value: new THREE.Vector3() }, uIn: { value: 0 }, uOut: { value: 0 } }, { transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }));
    this.title.renderOrder = 5.5;
    for (const m of [this.room, this.title]) {
      m.frustumCulled = false;
      m.visible = false;
      stage.scene.add(m);
    }
  }

  /** Sets the name as a picture, so the skirt can hang in front of it. */
  letter(text: string, family: string, px: number) {
    const size = 300;
    const c = document.createElement("canvas");
    let g = c.getContext("2d")!;
    const font = `400 ${size}px ${family}`;
    g.font = font;
    const w = Math.ceil(g.measureText(text).width - size * 0.035 * text.length + size * 0.2);
    c.width = w;
    c.height = Math.ceil(size * 1.42);
    g = c.getContext("2d")!;
    g.font = font;
    g.letterSpacing = `${-size * 0.035}px`;
    g.textBaseline = "alphabetic";
    g.fillStyle = "#fff";
    g.fillText(text, size * 0.05, size * 1.02);
    const map = new THREE.CanvasTexture(c);
    map.premultiplyAlpha = true;
    map.minFilter = THREE.LinearMipmapLinearFilter;
    map.generateMipmaps = true;
    const u = (this.title.material as THREE.RawShaderMaterial).uniforms;
    u.uMap.value?.dispose();
    u.uMap.value = map;
    this.card = { w: (c.width / size) * px, h: (c.height / size) * px };
  }

  update(f: Frame) {
    const { w, h } = engine.size;
    this.room.visible = this.visible;
    const named = this.visible && this.name.in > 0 && this.name.out < 1 && !!(this.title.material as THREE.RawShaderMaterial).uniforms.uMap.value;
    this.title.visible = named;
    for (const [el, p] of this.pieces)
      if (!this.visible || !this.hangs.has(el)) {
        if (!this.hangs.has(el)) {
          p.dispose(this.stage.scene);
          this.pieces.delete(el);
        } else p.cloth.visible = p.cast.visible = false;
      }
    if (!this.visible) return;
    const s = this.shared;
    s.uPin.value.set(0, -this.top, w, h);
    s.uClock.value = this.clock;
    s.uTime.value = f.time;
    const night = ease.inOut(Math.min(1, Math.max(0, (this.clock - 0.55) / 0.3)));
    // the shadows swing round with the sun, then fall away from the lamp
    s.uCast.value.set(h * (0.075 - 0.17 * this.clock + night * 0.06), h * (-0.045 - night * 0.02));
    if (named) {
      const u = (this.title.material as THREE.RawShaderMaterial).uniforms;
      u.uRect.value.set(this.name.x + this.card.w / 2 - w / 2, h / 2 - this.top - this.name.y, this.card.w, this.card.h);
      u.uInk.value.fromArray(this.name.ink);
      u.uIn.value = this.name.in;
      u.uOut.value = this.name.out;
    }
    let n = 0;
    for (const [el, t] of this.hangs) {
      let p = this.pieces.get(el);
      if (!p) this.pieces.set(el, (p = new Piece(this.stage.scene, s, this.plane, n + 1)));
      p.hang(t, f);
      n++;
    }
  }

  /** Width over height of what is hanging there now. */
  aspect(el: Element) {
    return this.pieces.get(el)?.aspect ?? 0.6;
  }

  dispose() {
    for (const p of this.pieces.values()) p.dispose(this.stage.scene);
    for (const m of [this.room, this.title]) {
      this.stage.scene.remove(m);
      (m.material as THREE.Material).dispose();
    }
    this.plane.dispose();
    this.quad.dispose();
  }
}
export { loadCut };
