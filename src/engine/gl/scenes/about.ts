import * as THREE from "three";
import { engine, type Frame } from "../../engine";
import { clamp, damp, ease, lerp, mulberry, range } from "../../math";
import { Bloom } from "../bloom";
import { FULLSCREEN_VS, material, target, type Uniforms } from "../glsl";
import type { Actor, Stage } from "../stage";
import { Figure, type Rig } from "./figure";

/**
 * The opening of the About page: someone standing on a plain of grid points
 * while loose sparks gather into a doorway. Scrolling walks the camera past
 * them and through it, into the light the rest of the page is printed on.
 */
const DOOR = { z: -5, r: 1.55, spring: 2.35 };
/** Five lobes on a half circle, the same arch as the arcade on the home page. */
const rad = (a: number) => DOOR.r * (0.86 + 0.2 * Math.abs(Math.cos((a - Math.PI / 2) * 5)));
const DOOR_GLSL = /* glsl */ `
float doorR(float a){ return ${DOOR.r} * (.86 + .20 * abs(cos((a - 1.5708) * 5.))); }
float door(vec2 p){ // negative inside
  p.y -= ${DOOR.spring}; if (p.y < 0.) return abs(p.x) - doorR(0.);
  return length(p) - doorR(atan(p.y, p.x));
}`;

const GROUND_VS = /* glsl */ `
in vec3 position; out vec3 vP;
float land(vec2 p){ float far = smoothstep(2.5, 14., abs(p.x)) ; return far * (noise(p * .16) * 2.6 + noise(p * .45) * .5) - .02; }
void main(){ vec3 p = position; p.y = land(p.xz); vP = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`;
const GROUND_FS = /* glsl */ `
in vec3 vP; out vec4 o; uniform float uLight; uniform vec3 uFoot;
${DOOR_GLSL}
void main(){
  vec3 n = normalize(cross(dFdx(vP), dFdy(vP))); if (n.y < 0.) n = -n;
  float dist = length(cameraPosition - vP);
  vec2 q = vP.xz / .30, f = fract(q) - .5; float w = fwidth(q.x) + fwidth(q.y);
  float dotp = (1. - smoothstep(.07, .07 + w * .8, length(f))) * exp(-w * 1.6);
  vec2 q4 = vP.xz / 1.2, f4 = fract(q4 + .5) - .5; float big = (1. - smoothstep(.05, .05 + (fwidth(q4.x) + fwidth(q4.y)), length(f4)));
  vec3 L = vec3(0., 2.2, ${DOOR.z.toFixed(1)}) - vP; float d2 = dot(L, L), lam = max(dot(n, normalize(L)), 0.);
  float fall = lam / (1. + d2 * .10);
  // the doorway laid out along the ground
  float run = vP.z - (${DOOR.z.toFixed(1)}), front = smoothstep(0., .4, run);
  float y = run * .42, x = vP.x / (1. + max(run, 0.) * .055);
  float soft = .05 + max(run, 0.) * .035; float patch_ = (1. - smoothstep(-soft, soft, door(vec2(x, y)))) * front * exp(-max(run, 0.) * .11);
  float shade = smoothstep(.06, .34, length((vP.xz - uFoot.xz - vec2(0., clamp(run * .5, 0., .9))) * vec2(1., .34)));
  vec3 c = vec3(.0016, .0022, .0052) + vec3(.03, .05, .30) * fall * .16 * uLight;
  c += vec3(.62, .74, 1.25) * patch_ * .20 * uLight * mix(.25, 1., shade);
  c += (vec3(.10, .16, .95) * .22 + vec3(.55, .66, 1.2) * (fall * .9 * uLight + patch_ * 1.1 * uLight)) * (dotp * .9 + big * .5);
  c = mix(c, vec3(.0016, .0022, .0075), 1. - exp(-dist * .045));
  o = vec4(c, 1.);
}`;

const LIGHT_FS = /* glsl */ `
in vec2 vUv; out vec4 o; uniform float uLight, uTime, uFill; uniform vec2 uEye;
${DOOR_GLSL}
void main(){
  vec2 p = vec2((vUv.x - .5) * 16., vUv.y * 11. - .02); float d = door(p);
  float in_ = 1. - smoothstep(-.03, .02, d);
  // arch behind arch, each a little further back and a little brighter
  vec3 c = vec3(0.);
  for (int i = 0; i < 7; i++) {
    float k = float(i), z = k * .85; float s = (uEye.y + z) / uEye.y; vec2 q = (p - vec2(uEye.x, 1.55)) * s + vec2(uEye.x, 1.55);
    float e = door(q), w = fwidth(e) + .004; float m = 1. - smoothstep(-w, w, e);
    vec3 tone = mix(vec3(.05, .09, .78), vec3(1.5, 1.62, 1.95), pow(k / 6., 1.25));
    float rimlit = exp(-max(-e, 0.) * 9.);
    c = mix(c, tone * (.62 + .38 * smoothstep(4.4, 0., q.y)) + vec3(.35, .5, 1.5) * rimlit * .5, m);
  }
  c *= in_ * uFill; c = mix(c * vec3(.10, .22, 1.3), c, smoothstep(.05, .7, uFill));
  float halo = exp(-max(d, 0.) * 1.15) * .34 + exp(-max(d, 0.) * .32) * .085;
  halo *= .35 + .65 * uFill; halo *= .8 + .4 * noise(vec2(atan(p.y - 2., p.x) * 3., uTime * .1));
  halo *= smoothstep(8., 5., abs(p.x)) * smoothstep(11., 7., p.y);
  c += vec3(.12, .20, 1.) * halo * (1. - in_);
  o = vec4(c * uLight, 0.);
}`;
const LIGHT_VS = /* glsl */ `in vec3 position; in vec2 uv; out vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.); }`;

const SWARM_VS = /* glsl */ `
in vec3 position; in vec4 aHome, aSeed; uniform float uGather, uTime, uSize, uFlow; out vec3 vC; out vec2 vP;
void main(){
  float t = smoothstep(0., 1., sat(uGather * 1.7 - aSeed.x * .7));
  vec3 far = vec3(aSeed.y - .5, aSeed.z * .62, aSeed.w - .5) * vec3(19., 11., 17.); far.z -= 2.;
  // the loose half turns slowly around the door
  float a = uTime * (.05 + aSeed.x * .06) + uFlow; far.xz = rot(a) * far.xz; far.y += sin(uTime * .4 + aSeed.y * 30.) * .35 + .1;
  vec3 at = mix(far, aHome.xyz, t);
  float loose = t * (1. - t) * 4.; at += vec3(sin(aSeed.z * 40. + uTime), cos(aSeed.w * 40. + uTime * 1.2), sin(aSeed.y * 40.)) * (.10 * loose + .012);
  at.y = max(at.y, .03);
  vec4 v = viewMatrix * vec4(at, 1.); float s = uSize * (.45 + aSeed.w * 1.1) * mix(1., aHome.w, t);
  s = max(s, -v.z * .0016); v.xy += position.xy * s; vP = position.xy;
  float tw = .55 + .45 * sin(uTime * (1. + aSeed.y * 3.) + aSeed.x * 60.);
  vec3 c = mix(vec3(.10, .17, 1.2), vec3(1., 1.12, 1.45), t * .8); c = mix(c, vec3(.75, 1.05, .05), step(.975, aSeed.z));
  vC = c * tw * mix(.7, 2.1, t) * smoothstep(.25, 1.1, -v.z);
  gl_Position = projectionMatrix * v;
}`;
const SWARM_FS = /* glsl */ `in vec3 vC; in vec2 vP; out vec4 o; void main(){ float a = smoothstep(1., .1, length(vP)); o = vec4(vC * a * a, 0.); }`;

const SHOW_FS = /* glsl */ `
in vec2 vUv; out vec4 o; uniform sampler2D uHdr, uBloom; uniform float uWhite, uTime, uZoom; uniform vec3 uPaper;
void main(){
  vec2 q = vUv - .5; vec3 c = vec3(0.);
  float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
  if (uZoom > .002) { for (int i = 0; i < 9; i++) c += texture(uHdr, .5 + q * (1. - uZoom * (float(i) + j) / 9.)).rgb; c /= 9.; } else c = texture(uHdr, vUv).rgb;
  c += texture(uBloom, vUv).rgb * .13;
  c *= 1. - .7 * dot(q, q);
  c = toSRGB(tonemap(c));
  c += (hash12(gl_FragCoord.xy + fract(uTime) * 91.) - .5) * .022 * (1. - uWhite);
  o = vec4(mix(c, uPaper, uWhite), 1.);
}`;

const FEET = { x: 0.16, z: -1.6 };
const REST = [[0, "stand"], [1, "stand"]] as const;

const key = (p: number, k: number[][]) => {
  for (let i = 1; i < k.length; i++) if (p < k[i][0]) return lerp(k[i - 1][1], k[i][1], ease.inOut(range(p, k[i - 1][0], k[i][0])));
  return k[k.length - 1][1];
};

export class AboutWorld implements Actor {
  /** Viewport heights scrolled. */
  p = 0;
  private scene = new THREE.Scene();
  private cam = new THREE.PerspectiveCamera(36, 1, 0.05, 80);
  private figure: Figure;
  private ground: Uniforms;
  private light: Uniforms;
  private swarm: Uniforms;
  private hdr = target(8, 8, { depthBuffer: true, samples: 4 });
  private bloom: Bloom;
  private show: THREE.Mesh;
  private u: Uniforms;
  private open = 0;
  private narrow = 0;
  private trash: { dispose(): void }[] = [];
  private back = new THREE.Color(0.0016, 0.0022, 0.0075);

  constructor(private stage: Stage, body: THREE.BufferGeometry, rig: Rig) {
    const low = stage.tier === "low";
    this.figure = new Figure(body, rig);
    this.scene.add(this.figure.root);
    const add = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor } as const;

    const plain = new THREE.PlaneGeometry(56, 40, low ? 90 : 170, low ? 60 : 120).rotateX(-Math.PI / 2).translate(0, 0, -6);
    this.ground = { uLight: { value: 0 }, uFoot: { value: new THREE.Vector3() } };
    const g = new THREE.Mesh(plain, material(GROUND_VS, GROUND_FS, this.ground));
    g.frustumCulled = false;

    this.light = { uLight: { value: 0 }, uTime: { value: 0 }, uFill: { value: 0 }, uEye: { value: new THREE.Vector2(0, 10) } };
    const pane = new THREE.PlaneGeometry(16, 11).translate(0, 5.5 - 0.02, DOOR.z);
    const l = new THREE.Mesh(pane, material(LIGHT_VS, LIGHT_FS, this.light, add));
    l.renderOrder = 2;

    const n = low ? 7000 : stage.tier === "medium" ? 15000 : 30000;
    const r = mulberry(11);
    const home = new Float32Array(n * 4);
    const seed = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      const along = r() * (DOOR.spring * 2 + Math.PI * DOOR.r);
      const spread = (r() + r() + r() - 1.5) * (r() < 0.2 ? 0.7 : 0.13);
      let x: number, y: number;
      if (along < DOOR.spring * 2) {
        const side = along < DOOR.spring ? -1 : 1;
        y = along % DOOR.spring;
        x = side * (rad(0) + spread);
      } else {
        const a = (along - DOOR.spring * 2) / DOOR.r;
        const q = rad(a) + spread;
        x = Math.cos(a) * q;
        y = DOOR.spring + Math.sin(a) * q;
      }
      home.set([x, y, DOOR.z + (r() - 0.5) * 0.5, r() < 0.06 ? 2.2 : 0.8], i * 4);
      seed.set([r(), r(), r(), r()], i * 4);
    }
    const dots = new THREE.InstancedBufferGeometry();
    dots.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    dots.setIndex([0, 1, 2, 0, 2, 3]);
    dots.setAttribute("aHome", new THREE.InstancedBufferAttribute(home, 4));
    dots.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seed, 4));
    dots.instanceCount = n;
    this.swarm = { uGather: { value: 0 }, uTime: { value: 0 }, uSize: { value: 0.011 }, uFlow: { value: 0 } };
    const s = new THREE.Mesh(dots, material(SWARM_VS, SWARM_FS, this.swarm, add));
    s.frustumCulled = false;
    s.renderOrder = 3;
    this.scene.add(g, l, s);

    this.bloom = new Bloom(low ? 4 : 6);
    this.u = { uHdr: { value: this.hdr.texture }, uBloom: { value: this.bloom.texture }, uWhite: { value: 0 }, uTime: { value: 0 }, uZoom: { value: 0 }, uPaper: { value: new THREE.Vector3(240 / 255, 241 / 255, 250 / 255) } };
    this.show = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material(FULLSCREEN_VS, SHOW_FS, this.u, { depthTest: false, depthWrite: false }));
    this.show.frustumCulled = false;
    this.show.renderOrder = -20;
    stage.scene.add(this.show);
    this.trash.push(plain, pane, dots, g.material as THREE.Material, l.material as THREE.Material, s.material as THREE.Material);
  }

  resize() {
    const { w, h } = engine.size;
    const k = this.stage.dpr;
    this.hdr.setSize(Math.round(w * k), Math.round(h * k));
    this.bloom.resize(Math.round(w * k), Math.round(h * k));
    this.cam.aspect = w / h;
    this.narrow = 1 - range(w / h, 0.5, 1.3);
    this.cam.updateProjectionMatrix();
  }

  update(f: Frame) {
    const p = this.p;
    const on = p < 2.6;
    this.show.visible = on;
    if (!on) return;
    const t = f.time;
    const ptr = engine.pointer;
    this.open = damp(this.open, 1, 0.9, f.dt);
    const back = this.narrow * 5;
    const z = key(p, [[0, 9.4 + back], [1.45, 6.6 + back], [2.62, DOOR.z - 0.4]]);
    const x = key(p, [[0, 0], [1.3, 0.12], [2.5, 0]]);
    const y = key(p, [[0, 1.05], [1.4, 1.35], [2.5, 2.1]]);
    const look = clamp(1 - p / 2.4);
    this.cam.position.set(x + ptr.sx * 0.35 * look, y + ptr.sy * 0.16 * look, z);
    this.cam.rotation.set(key(p, [[0, -0.012], [1.35, 0.0], [2.5, 0]]) + ptr.sy * 0.012 * look, -ptr.sx * 0.02 * look, 0);

    const gather = clamp(this.open * 0.42 + range(p, 0.05, 1.35) * 0.62);
    const light = Math.pow(gather, 2.2) * lerp(0.9, 1.5, range(p, 1.3, 2.4));
    this.light.uFill.value = 0.16 * this.open + 0.84 * ease.inOut(range(gather, 0.45, 1));
    (this.light.uEye.value as THREE.Vector2).set(this.cam.position.x, Math.max(0.6, z - DOOR.z));
    this.ground.uLight.value = this.light.uLight.value = light;
    this.light.uTime.value = this.swarm.uTime.value = t;
    this.swarm.uGather.value = gather;
    this.swarm.uFlow.value = p * 0.5;

    // They look up as the door completes.
    const F = this.figure;
    const up = range(gather, 0.55, 0.95);
    F.pose(REST, 0, {
      head: [-8 - up * 14 + Math.sin(t * 0.6), Math.sin(t * 0.3) * 5 + ptr.sx * 8, 0],
      chest: [-up * 3 + Math.sin(t * 1.1) * 0.8, 0, 0],
      shoulderL: [0, 0, Math.sin(t * 0.8) * 1.2],
      shoulderR: [0, 0, -Math.sin(t * 0.7) * 1.2],
    });
    F.place(FEET.x, 0, FEET.z, 176, 0, 0, 1);
    (this.ground.uFoot.value as THREE.Vector3).set(FEET.x, 0, FEET.z);
    const L = F.u;
    L.uTime.value = t;
    L.uKeyDir.value.set(0.15, 0.35, -0.95).normalize();
    L.uKey.value.set(1.5, 1.7, 2.3).multiplyScalar(light * 0.9);
    L.uRimDir.value.set(0.8, 0.3, -0.5).normalize();
    L.uRim.value.set(0.5, 0.7, 1.7).multiplyScalar(0.55 + light * 0.6);
    L.uRim2Dir.value.set(-0.8, 0.3, -0.5).normalize();
    L.uRim2.value.set(0.5, 0.7, 1.7).multiplyScalar(0.55 + light * 0.6);
    L.uSky.value.set(0.012, 0.018, 0.06);
    L.uGround.value.set(0.004, 0.006, 0.03);
    L.uEnv.value = 0.12;
    L.uFade.value = 1;
    L.uFaceOn.value = 0.6;
    F.mood([[0, 0]], 1, t);

    this.u.uTime.value = t;
    this.u.uZoom.value = clamp(Math.abs(engine.scroll.vSmooth) / engine.size.h / 14, 0, 0.12) + range(p, 1.75, 2.45) * 0.1;
    this.u.uWhite.value = ease.inOut(range(p, 2.02, 2.46));
  }

  prerender(r: THREE.WebGLRenderer) {
    if (!this.show.visible || this.u.uWhite.value >= 1) return;
    r.setRenderTarget(this.hdr);
    r.setClearColor(this.back, 1);
    r.clear(true, true, false);
    r.render(this.scene, this.cam);
    this.bloom.render(r, this.hdr);
  }

  warm() {
    return this.stage.compile(this.scene, this.cam);
  }

  dispose() {
    this.stage.scene.remove(this.show);
    this.show.geometry.dispose();
    (this.show.material as THREE.Material).dispose();
    this.trash.forEach((x) => x.dispose());
    this.figure.dispose();
    this.bloom.dispose();
    this.hdr.dispose();
  }
}
