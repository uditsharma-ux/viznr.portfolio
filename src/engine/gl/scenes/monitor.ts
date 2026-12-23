import * as THREE from "three";
import { mulberry } from "../../math";
import { material, STUDIO, type Uniforms } from "../glsl";

/**
 * The corridor turns out to be a picture on a screen. The glass in front of it
 * is cut into shards ahead of time; each shard follows a ballistic path that
 * depends only on the shatter clock, so scrolling back puts the pane together.
 */
const SHARD_VS = /* glsl */ `
in vec3 position, normal; in vec3 aCentre, aSeed; in float aEdge, aReach;
uniform float uBreak, uCrack, uScale; uniform vec2 uHit;
out vec3 vN, vP; out float vEdge, vShow, vFree; out vec3 vSeed;
void main(){
  float delay = aReach * .42 + aSeed.x * .10;
  float t = max(uBreak - delay, 0.) * 1.35;
  vec2 dir = normalize(aCentre.xy - uHit + (aSeed.yz - .5) * .02 + 1e-4);
  float force = mix(1.25, .35, smoothstep(0., .9, aReach)) * (.22 + aSeed.y * aSeed.y * 1.25);
  vec3 vel = vec3(dir * (.35 + aSeed.z * .6) * force, (1.1 + aSeed.x * 2.6) * force);
  vec3 axis = normalize(aSeed - .5 + vec3(dir.y, -dir.x, 0.) * .8);
  float a = t * (1.2 + aSeed.y * 5.5) * (aSeed.z > .5 ? 1. : -1.);
  vec4 q = vec4(axis * sin(a * .5), cos(a * .5));
  // before it lets go, a cracked shard shifts by a hair
  float loose = smoothstep(aReach - .05, aReach + .1, uCrack * 1.25);
  vec3 p = qrot(q, position) + aCentre + vec3(dir * .0025, .004) * loose;
  p += vel * t * uScale + vec3(0., -1.05, 0.) * t * t * uScale;
  vN = qrot(q, normal); vEdge = aEdge; vShow = loose; vFree = smoothstep(0., .08, t); vSeed = aSeed;
  vec4 w = modelMatrix * vec4(p, 1.); vP = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const SHARD_FS = /* glsl */ `
${STUDIO}
in vec3 vN, vP, vSeed; in float vEdge, vShow, vFree; out vec4 o; uniform float uDim;
void main(){
  vec3 n = normalize(vN), v = normalize(cameraPosition - vP); if (dot(n, v) < 0.) n = -n;
  float nv = sat(dot(n, v)); vec3 r = reflect(-v, n);
  float w = fwidth(vEdge);
  float line = smoothstep(1. - w * 1.15 - .0015, 1. - w * .2, vEdge);
  // light only finds some of each crack
  float glint = pow(noise(vP.xy * 5.5 + vSeed.xy * 2.), 2.) * 1.5 + .08;
  // dichroic coating: teal through violet with the viewing angle
  float ph = nv * 1.15 + vSeed.x * .55 + r.x * .2;
  vec3 film = mix(vec3(.02,.42,.50), vec3(.30,.06,.75), .5 + .5 * sin(ph * 6.283));
  film = mix(film, vec3(.10,.22,1.), .35 + .3 * sin(ph * 11.));
  film *= mix(.25, 1.1, vSeed.y);
  vec3 c = film * (.16 + .75 * pow(1. - nv, 1.4)) + studio(r, .04) * (.04 + .55 * pow(1. - nv, 4.));
  float a = mix(0., .16 + .42 * pow(1. - nv, 1.2) + vSeed.y * .16, vFree);
  c = mix(vec3(0.), c, vFree) + vec3(.62,.78,1.2) * line * mix(glint, mix(.12, 1.5, step(.82, vSeed.z)), vFree) * vShow;
  a = max(a, line * vShow * mix(glint * .7, .35, vFree)) * uDim;
  if (a < .004) discard;
  o = vec4(c * uDim, a);
}`;

const SCREEN_FS = /* glsl */ `
in vec2 vUv; out vec4 o; uniform sampler2D uMap; uniform float uOn, uOff; uniform vec2 uHit, uSize;
void main(){
  vec2 uv = vUv; vec3 c = texture(uMap, uv).rgb;
  o = vec4(c * uOn, 1.);
}`;
const PLANE_VS = /* glsl */ `in vec3 position; in vec2 uv; out vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;

const BODY_VS = /* glsl */ `in vec3 position, normal; out vec3 vN, vP; void main(){ vN = mat3(modelMatrix) * normal; vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const BODY_FS = /* glsl */ `
${STUDIO}
in vec3 vN, vP; out vec4 o; uniform vec3 uBase; uniform float uGlow, uRough;
void main(){
  vec3 n = normalize(vN), v = normalize(cameraPosition - vP), r = reflect(-v, n);
  float f = .04 + .96 * pow(1. - sat(dot(n, v)), 5.);
  vec3 c = uBase * (.10 + .75 * sat(dot(n, normalize(vec3(.2,.5,1.))))) + studio(r, uRough) * mix(f, 1., .12) * .30;
  c += vec3(.03,.05,.55) * uGlow * (.25 + .75 * sat(n.z)) * .10;
  o = vec4(c, 1.);
}`;

const GLOW_FS = /* glsl */ `
in vec2 vUv; out vec4 o; uniform float uGlow; uniform vec2 uSize;
void main(){ vec2 p = (vUv - .5) * uSize * 3.2; float d = max(roundedBox(p, uSize * .5, .05), 0.); o = vec4(vec3(.02,.03,.62) * exp(-d * 2.2) * uGlow * .32, 1.); }`;

function fracture(w: number, h: number, hx: number, hy: number, rays: number) {
  const r = mulberry(5);
  const radii = [0, 0.03, 0.07, 0.12, 0.185, 0.27, 0.38, 0.54, 0.76, 1.06, 1.6].map((x) => x * w * 0.62);
  const angles: number[][] = radii.map((_, k) => {
    const n = k < 2 ? 9 : k < 7 ? rays : Math.round(rays * 0.8);
    return Array.from({ length: n }, (_, i) => ((i + (r() - 0.5) * 0.72) / n) * Math.PI * 2);
  });
  const clip = (x: number, y: number) => [Math.max(-w / 2, Math.min(w / 2, x)), Math.max(-h / 2, Math.min(h / 2, y))];
  // jitter is a function of the angle, so neighbours share their edge exactly
  const wob = (a: number, k: number) => 1 + 0.16 * Math.sin(a * 5 + k * 2.1) + 0.09 * Math.sin(a * 11 + k * 4.7);
  const cells: number[][][] = [];
  for (let k = 0; k < radii.length - 1; k++) {
    const cut = angles[k + 1];
    for (let i = 0; i < cut.length; i++) {
      const a0 = cut[i];
      let a1 = cut[(i + 1) % cut.length];
      if (a1 <= a0) a1 += Math.PI * 2;
      const mids = angles[Math.min(k + 2, angles.length - 1)].map((a) => (a < a0 ? a + Math.PI * 2 : a)).filter((a) => a > a0 && a < a1).sort((p, q) => p - q);
      const at = (a: number, ring: number) => clip(hx + Math.cos(a) * radii[ring] * (ring ? wob(a, ring) : 0), hy + Math.sin(a) * radii[ring] * (ring ? wob(a, ring) : 0));
      const poly = [at(a0, k), at(a0, k + 1), ...mids.map((a) => at(a, k + 1)), at(a1, k + 1), at(a1, k)];
      const clean = poly.filter((p, j) => {
        const q = poly[(j + 1) % poly.length];
        return Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-3;
      });
      if (clean.length >= 3) cells.push(clean);
    }
  }
  return cells;
}

export class Monitor {
  readonly group = new THREE.Group();
  readonly shards: THREE.Mesh;
  readonly u: Uniforms;
  readonly screen: THREE.Mesh;
  private body: THREE.RawShaderMaterial;
  private stand: THREE.RawShaderMaterial;
  private glow: THREE.Mesh;

  /** w and h are the size of the visible picture. */
  constructor(w: number, h: number, map: THREE.Texture, rays: number) {
    const hit = new THREE.Vector2(0.0, h * 0.06);
    this.u = { uBreak: { value: 0 }, uCrack: { value: 0 }, uScale: { value: h * 0.42 }, uHit: { value: hit }, uDim: { value: 1 } };
    this.screen = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material(PLANE_VS, SCREEN_FS, { uMap: { value: map }, uOn: { value: 1 }, uOff: { value: 0 }, uHit: { value: hit }, uSize: { value: new THREE.Vector2(w, h) } }, { depthWrite: false, depthTest: false }));
    // Drawn over the case, so the inside walls of the bezel never eat into the picture.
    this.screen.renderOrder = -7;
    this.glow = new THREE.Mesh(new THREE.PlaneGeometry(w * 3.2, h * 3.2), material(PLANE_VS, GLOW_FS, { uGlow: { value: 0 }, uSize: { value: new THREE.Vector2(w, h) } }, { depthWrite: false, depthTest: false }));
    this.glow.position.z = -0.12;
    this.glow.renderOrder = -12;

    this.body = material(BODY_VS, BODY_FS, { uBase: { value: new THREE.Vector3(0.006, 0.006, 0.008) }, uGlow: { value: 0 }, uRough: { value: 0.28 } });
    this.stand = material(BODY_VS, BODY_FS, { uBase: { value: new THREE.Vector3(0.24, 0.25, 0.29) }, uGlow: { value: 0 }, uRough: { value: 0.5 } });
    const t = h * 0.034;
    const d = h * 0.05;
    const add = (sx: number, sy: number, sz: number, x: number, y: number, z: number, m = this.body) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), m);
      mesh.position.set(x, y, z);
      mesh.renderOrder = -8;
      this.group.add(mesh);
      return mesh;
    };
    // Flush with the glass, so nothing shows while the picture fills the window.
    const back = -d / 2;
    add(w + t * 2, t, d, 0, h / 2 + t / 2, back);
    add(w + t * 2, t, d, 0, -h / 2 - t / 2, back);
    add(t, h + t * 2, d, -w / 2 - t / 2, 0, back);
    add(t, h + t * 2, d, w / 2 + t / 2, 0, back);
    const neck = add(h * 0.42, h * 0.52, h * 0.03, 0, -h / 2 - t - h * 0.24, -d * 1.6, this.stand);
    neck.renderOrder = -9;
    add(h * 0.86, h * 0.028, h * 0.5, 0, -h / 2 - t - h * 0.51, -d * 1.2, this.stand);

    const cells = fracture(w, h, hit.x, hit.y, rays);
    const pos: number[] = [], nor: number[] = [], cen: number[] = [], sed: number[] = [], edg: number[] = [], rea: number[] = [];
    const r = mulberry(9);
    const thick = h * 0.006;
    for (const cell of cells) {
      const cx = cell.reduce((a, p) => a + p[0], 0) / cell.length;
      const cy = cell.reduce((a, p) => a + p[1], 0) / cell.length;
      const s = [r(), r(), r()];
      const reach = Math.hypot(cx - hit.x, cy - hit.y) / (w * 0.6);
      const put = (x: number, y: number, z: number, n: number[], e: number) => {
        pos.push(x - cx, y - cy, z);
        nor.push(...n);
        cen.push(cx, cy, 0);
        sed.push(...s);
        edg.push(e);
        rea.push(reach);
      };
      cell.forEach((p, i) => {
        const q = cell[(i + 1) % cell.length];
        put(cx, cy, thick, [0, 0, 1], 0);
        put(p[0], p[1], thick, [0, 0, 1], 1);
        put(q[0], q[1], thick, [0, 0, 1], 1);
        const nx = q[1] - p[1], ny = p[0] - q[0], l = Math.hypot(nx, ny) || 1;
        for (const [a, z] of [[p, 0], [q, 0], [q, thick], [p, 0], [q, thick], [p, thick]] as [number[], number][]) put(a[0], a[1], z, [nx / l, ny / l, 0], 0.9);
      });
    }
    // Splinters: too small to see as cracks, they only exist once the glass goes.
    for (let i = 0; i < rays * 14; i++) {
      const a = r() * 6.283, far = Math.sqrt(r()) * 0.62, size = h * (0.006 + r() ** 3 * 0.034);
      const cx = Math.max(-w / 2, Math.min(w / 2, hit.x + Math.cos(a) * far * h));
      const cy = Math.max(-h / 2, Math.min(h / 2, hit.y + Math.sin(a) * far * h * 0.8));
      const s = [r(), r(), r()];
      const turn = r() * 6.283;
      for (let k = 0; k < 3; k++) {
        const b = turn + k * 2.094 + (r() - 0.5);
        pos.push(Math.cos(b) * size * (0.6 + r()), Math.sin(b) * size * (0.6 + r()), 0);
        nor.push(0, 0, 1);
        cen.push(cx, cy, 0.01);
        sed.push(...s);
        edg.push(0.4);
        rea.push((far * h) / (w * 0.6));
      }
    }
    const g = new THREE.BufferGeometry();
    const f = (a: number[], n: number) => new THREE.BufferAttribute(new Float32Array(a), n);
    g.setAttribute("position", f(pos, 3));
    g.setAttribute("normal", f(nor, 3));
    g.setAttribute("aCentre", f(cen, 3));
    g.setAttribute("aSeed", f(sed, 3));
    g.setAttribute("aEdge", f(edg, 1));
    g.setAttribute("aReach", f(rea, 1));
    this.shards = new THREE.Mesh(g, material(SHARD_VS, SHARD_FS, this.u, { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }));
    this.shards.position.z = 0.02;
    this.shards.frustumCulled = false;
    this.shards.renderOrder = 6;
    this.group.add(this.glow, this.screen, this.shards);
  }

  set light(v: number) {
    this.body.uniforms.uGlow.value = v;
    this.stand.uniforms.uGlow.value = v * 1.6;
    // The picture is what lights the stand; once the glass is gone it sinks into the dark.
    (this.stand.uniforms.uBase.value as THREE.Vector3).set(0.24, 0.25, 0.29).multiplyScalar(0.05 + 0.95 * Math.min(1, v));
    this.stand.uniforms.uRough.value = 0.5 + 0.5 * (1 - Math.min(1, v));
    (this.glow.material as THREE.RawShaderMaterial).uniforms.uGlow.value = v;
  }
  set picture(v: number) {
    (this.screen.material as THREE.RawShaderMaterial).uniforms.uOn.value = v;
  }

  dispose() {
    this.group.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.geometry.dispose();
        (o.material as THREE.Material).dispose();
      }
    });
  }
}
