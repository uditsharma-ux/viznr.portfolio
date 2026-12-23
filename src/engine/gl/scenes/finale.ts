import * as THREE from "three";
import { mulberry } from "../../math";
import { material, type Uniforms } from "../glsl";

/** Die-cut stickers slap onto the glass of the camera, bokeh drifts behind. */
const STICKER_VS = /* glsl */ `
in vec3 position; in vec2 uv; in vec4 iAt, iInfo; uniform float uIn, uTime; uniform vec2 uView, uPointer; uniform float uRise, uFront;
out vec2 vUv, vP; out float vPop, vTilt; flat out float vCell;
void main(){
  // iAt: x, y (fraction of half view), depth, size    iInfo: cell, delay, angle, seed
  float t = sat((uIn - iInfo.y * .72) / .20);
  float pop = t <= 0. ? 0. : 1. + 2.7 * pow(t - 1., 3.) + 1.7 * pow(t - 1., 2.);
  float a = iInfo.z + (1. - t) * (iInfo.w - .5) * 5. + sin(uTime * (.5 + iInfo.w * .5) + iInfo.w * 20.) * .055;
  vec2 q = position.xy * pop; float k = iAt.w * min(uView.x * .62, uView.y);
  // the sheet curls while it lands
  float curl = (1. - t) * 1.4 + .05; float z = curl * (q.x * q.x + q.y * .3) * k * .8;
  vec2 at = iAt.xy * uView + uPointer * (.02 + iAt.z * .07) * vec2(uView.y);
  at.y += uRise * (.12 + iAt.z * .55) * uView.y + sin(uTime * .7 + iInfo.w * 30.) * uView.y * .008;
  vec2 p = rot(a) * q * k;
  vUv = uv; vP = position.xy; vPop = step(.001, pop) * (uFront > .5 ? step(.5, iAt.z) : step(iAt.z, .5)); vCell = iInfo.x; vTilt = a + uPointer.x * .8 + z * 2.;
  gl_Position = projectionMatrix * vec4(at + p, -1. + z * .02, 1.);
}`;
const STICKER_FS = /* glsl */ `
in vec2 vUv, vP; in float vPop, vTilt; flat in float vCell; out vec4 o; uniform sampler2D uMap;
void main(){
  if (vPop < .5) discard;
  vec2 cell = vec2(mod(vCell, 4.), 2. - floor(vCell / 4.));
  vec4 t = texture(uMap, (cell + vUv) / vec2(4., 3.));
  if (t.a < .004) discard;
  vec3 c = toLinear(t.rgb);
  // vinyl sheen travelling with the pointer
  float s = smoothstep(.16, .0, abs(vP.x + vP.y * .55 - sin(vTilt * 1.3) * .55));
  c += (vec3(.10) + .05 * cos(6.283 * (vec3(0., .33, .67) + vP.y * 1.4))) * s;
  o = vec4(c * .94 * t.a, t.a);
}`;

const BOKEH_VS = /* glsl */ `
in vec3 position; in vec4 iAt; uniform float uIn, uTime, uRise; uniform vec2 uPointer; out vec2 vP; out float vS, vA;
void main(){
  vec3 c = iAt.xyz; float s = iAt.w;
  c.y += mod(uTime * (.05 + s * .07) + s * 9. + 2.6, 5.2) - 2.6 + uRise * .9;
  c.x += sin(uTime * .3 + s * 40.) * .16;
  vec4 v = viewMatrix * modelMatrix * vec4(c, 1.);
  v.xy += position.xy * (.05 + .17 * s * s) + uPointer * .05 * v.z * -.2;
  float tw = .5 + .5 * sin(uTime * (.7 + s * 1.7) + s * 60.);
  vP = position.xy; vS = s; vA = uIn * (.18 + .82 * tw * tw);
  gl_Position = projectionMatrix * v;
}`;
const BOKEH_FS = /* glsl */ `
in vec2 vP; in float vS, vA; out vec4 o;
void main(){
  float r = length(vP) * 2.; if (r > 1.) discard;
  float disc = smoothstep(1., .82, r) * (.20 + .8 * smoothstep(.55, .98, r));
  vec3 c = mix(vec3(.55,.70,1.), vec3(.55,1.,.92), step(.62, fract(vS * 7.)));
  // a slightly squeezed aperture splits at the rim
  c *= .8 + .5 * spectrum(fract(atan(vP.y, vP.x) / 6.283 + vS));
  float hot = step(.86, fract(vS * 13.)) * exp(-r * 5.) * 5.;
  o = vec4(c * (disc * .5 + hot) * vA, 1.);
}`;

const LAYOUT: [number, number, number, number, number, number][] = [
  // cell, x, y, depth, size, angle      (x, y as fractions of half the view)
  [8, -0.86, 0.80, 0.9, 0.42, 0.16],
  [6, -0.36, 0.62, 0.5, 0.30, -0.18],
  [3, 0.24, 0.72, 0.35, 0.40, 0.12],
  [0, 0.86, 0.76, 0.85, 0.46, 0.30],
  [4, -0.93, 0.05, 0.7, 0.44, -0.20],
  [5, 0.60, 0.20, 0.55, 0.32, 0.05],
  [9, 0.94, -0.02, 0.8, 0.36, -0.14],
  [11, -0.78, -0.62, 0.95, 0.52, 0.18],
  [1, -0.36, -0.60, 0.4, 0.28, -0.26],
  [7, 0.30, -0.52, 0.45, 0.36, -0.10],
  [2, 0.80, -0.62, 0.9, 0.52, 0.14],
  [10, 0.30, -0.95, 0.6, 0.34, 0.1],
];

export class Finale {
  readonly stickers = new THREE.Group();
  readonly bokeh: THREE.Mesh;
  readonly u: Uniforms;
  readonly b: Uniforms;

  constructor(map: THREE.Texture, dots: number) {
    const r = mulberry(14);
    const plane = new THREE.PlaneGeometry(1, 1, 10, 10);
    const g = new THREE.InstancedBufferGeometry();
    g.index = plane.index;
    g.setAttribute("position", plane.getAttribute("position"));
    g.setAttribute("uv", plane.getAttribute("uv"));
    const order = [7, 2, 0, 9, 4, 6, 10, 5, 1, 3, 8, 11];
    g.setAttribute("iAt", new THREE.InstancedBufferAttribute(new Float32Array(LAYOUT.flatMap(([, x, y, d, s]) => [x, y, d, s])), 4));
    g.setAttribute("iInfo", new THREE.InstancedBufferAttribute(new Float32Array(LAYOUT.flatMap(([c, , , , , a], i) => [c, order[i] / 12, a, r()])), 4));
    g.instanceCount = LAYOUT.length;
    this.u = { uMap: { value: map }, uIn: { value: 0 }, uTime: { value: 0 }, uView: { value: new THREE.Vector2(1, 1) }, uPointer: { value: new THREE.Vector2() }, uRise: { value: 0 } };
    // Half of them sit behind the figure, half in front of it.
    for (const front of [0, 1]) {
      const m = new THREE.Mesh(g, material(STICKER_VS, STICKER_FS, { ...this.u, uFront: { value: front } }, { transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor }));
      m.frustumCulled = false;
      m.renderOrder = front ? 8 : -2;
      this.stickers.add(m);
    }

    const q = new THREE.PlaneGeometry(1, 1);
    const h = new THREE.InstancedBufferGeometry();
    h.index = q.index;
    h.setAttribute("position", q.getAttribute("position"));
    const at: number[] = [];
    for (let i = 0; i < dots; i++) {
      // mostly on the right, thinning toward the figure
      const x = r() < 0.72 ? 0.7 + r() * 3.4 : -0.7 - r() * 3.2;
      at.push(x, (r() - 0.5) * 0.6, -1.2 - r() * 3.6, r());
    }
    h.setAttribute("iAt", new THREE.InstancedBufferAttribute(new Float32Array(at), 4));
    h.instanceCount = dots;
    this.b = { uIn: { value: 0 }, uTime: { value: 0 }, uRise: { value: 0 }, uPointer: { value: new THREE.Vector2() } };
    this.bokeh = new THREE.Mesh(h, material(BOKEH_VS, BOKEH_FS, this.b, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.bokeh.frustumCulled = false;
    this.bokeh.renderOrder = -3;
  }

  dispose() {
    for (const m of [...(this.stickers.children as THREE.Mesh[]), this.bokeh]) {
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    }
  }
}
