import * as THREE from "three";
import { mulberry } from "../../math";
import { material, type Uniforms } from "../glsl";

/**
 * A frame without a picture: interface scaffolding seen from inside.
 *
 * Nothing here has a stored position. Every beam knows which ring and which
 * node of the ring it joins, and the vertex shader works out where those nodes
 * are for the current travel, twist and shape, so the square corridor can turn
 * into a woven web and back without swapping geometry.
 */
const NODES = 16;
const SPACING = 2.1;

const PATH = /* glsl */ `
uniform float uTravel, uTwist, uMorph, uTime, uRings, uPulse;
const float R = 3.1;
/* Node j (0..16, fractional allowed) on ring r. */
vec3 node(float r, float j, float lift){
  float z = -(r * ${SPACING.toFixed(2)}) + mod(uTravel, ${SPACING.toFixed(2)});
  float id = r + floor(uTravel / ${SPACING.toFixed(2)});
  float a = j / ${NODES}. * 2. * PI + PI * .25;
  vec2 c = vec2(cos(a), sin(a));
  vec2 sq = c / max(abs(c.x), abs(c.y));
  float web = smoothstep(.0, .55, uMorph);
  float sides = 3. + floor(hash11(id * 1.7) * 4.);
  float pa = mod(a, 2. * PI / sides) - PI / sides;
  float poly = cos(PI / sides) / cos(pa);
  vec2 rnd = hash22(vec2(id, mod(j, ${NODES}.))) - .5;
  vec2 p = mix(sq, c * mix(1.16, poly * 1.45, .5 + .5 * sin(id * .9)), web);
  p += rnd * web * .34;
  float breathe = 1. + web * .16 * sin(id * .8 + uTime * .3) + uPulse * .1 * sin(id * .5 - uTime);
  p = rot(uTwist * (id * .085 + .4) + web * sin(id * .21) * .5) * p;
  return vec3(p * (R + lift) * breathe, z + rnd.x * web * 1.1);
}
`;

const BEAM_VS = /* glsl */ `
${PATH}
in vec3 position, normal; in vec4 iA; in vec4 iB;
out vec3 vN, vP; out float vT, vSeed, vCorner;
void main(){
  // iA: ring0, node0, ring1, node1   iB: thickness, lift, kind, seed
  float id = iA.x + floor(uTravel / ${SPACING.toFixed(2)});
  float alive = hash11(iB.w * 91.7 + id * 3.1);
  float web = smoothstep(0., .5, uMorph);
  vec3 a = node(iA.x, iA.y, iB.y), b = node(iA.z, iA.w, iB.y);
  // Opened out, it is a cage: whole rings and a few spokes, with dark between them.
  float loop = step(abs(iA.x - iA.z), .01) * step(.5, mod(id, 2.));
  float grow = iB.z > 1.5 ? step(alive, .52) * smoothstep(alive * 1.2, alive * 1.2 + .3, uMorph) : iB.z > .5 ? mix(step(.24, alive), step(.86, alive), web) : 1. - loop * web;
  // loose ends: most members stop short of the joint
  float s0 = iB.z < .5 ? 0. : hash11(alive * 7.) * .18 * (1. - web), s1 = 1. - (iB.z < .5 ? 0. : hash11(alive * 13.) * .3 * (1. - web));
  vec3 A = mix(a, b, s0), B = mix(a, b, mix(s0, s1, grow));
  vec3 d = B - A; float L = max(length(d), 1e-4); d /= L;
  vec3 u = normalize(cross(d, abs(d.z) > .9 ? vec3(0., 1., 0.) : vec3(0., 0., 1.))), v = cross(d, u);
  float w = iB.x * mix(1., .56, web) * step(.001, grow);
  vec3 p = mix(A, B, position.z + .5) + (u * position.x + v * position.y) * w;
  vN = u * normal.x + v * normal.y + d * normal.z; vP = p; vT = position.z + .5; vSeed = alive;
  vCorner = 1. - smoothstep(0., 1.6, abs(mod(iA.y + 2., 4.) - 2.));
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}`;

const BEAM_FS = /* glsl */ `
in vec3 vN, vP; in float vT, vSeed, vCorner; out vec4 o;
uniform vec3 uA, uB, uTint; uniform float uLight, uCore, uFar, uTime, uMorph;
void main(){
  vec3 n = normalize(vN); float dist = -vP.z;
  // light runs along the four rails, so members near a corner catch it
  float beat = .55 + .45 * noise(vec2(vP.z * .35 + uTime * .5, vSeed * 9.));
  vec2 c = abs(vP.xy) - 2.9; float near = exp(-dot(c, c) * .32);
  vec3 lit = mix(uA, uB, step(.5, fract(vSeed * 7.3))) * (near * 1.7 + .05) * beat;
  vec3 inward = normalize(vec3(-vP.xy, .001));
  lit *= .12 + .88 * pow(sat(dot(n, inward) * .5 + .5), 1.6);
  vec3 coreDir = normalize(vec3(0., 0., -34.) - vP);
  lit += mix(vec3(1.,.45,.62), vec3(.55,.75,1.), step(.7, vSeed)) * uCore * (.10 + 1.3 * sat(dot(n, coreDir))) * smoothstep(0., 34., dist) * 1.9;
  lit += uCore * vec3(1.,.55,.7) * .10 * sat(dot(n, inward));
  // in the web a few members run hot, rose or ice, and the rest stay nearly black
  float web = smoothstep(.3, .95, uMorph) * smoothstep(0., .5, uCore), pick = fract(vSeed * 23.7);
  float pulse = smoothstep(.35, .8, noise(vec2(vT * 2.6 + vSeed * 40., uTime * .45)));
  vec3 hot = pick < .58 ? vec3(1., .13, .34) : pick < .82 ? vec3(.30, .74, 1.) : vec3(1., .82, .95);
  lit = mix(lit, lit * .34 + hot * (.22 + 5.5 * pow(fract(vSeed * 51.3), 5.) + 2.2 * pulse * fract(vSeed * 9.1)), web);
  float grain = (.62 + .38 * noise(vec2(vT * 21., vSeed * 100.))) * (.55 + .45 * smoothstep(.25, .45, noise(vec2(vT * 9., vSeed * 41.))));
  // faces turned to the axis catch the light, their sides stay in shadow
  float face = .30 + .70 * pow(sat(dot(n, inward)), .7);
  vec3 col = (uTint * .035 + lit * .42) * grain * face * uLight;
  col *= exp(-dist * mix(.052, .018, sat(uCore)));
  // the far end burns brighter as the web closes in on it
  col += mix(vec3(1.,.30,.52), vec3(1.,.72,.86), sat(uCore * .6)) * uCore * pow(sat(dist / 46.), 2.6) * (.12 + .88 * grain * grain) * 2.4;
  col *= smoothstep(.15, 1.6, dist);
  o = vec4(col, 1.);
}`;

const BIT_VS = /* glsl */ `
${PATH}
in vec3 position; in vec2 uv; in vec4 iA; in vec4 iB; uniform float uStreak;
out vec2 vUv; out float vSeed, vKind, vDist, vBlink; out vec2 vSize;
void main(){
  // iA: ring, node, along, seed    iB: w, h, spread x, spread y
  float id = iA.x + floor(uTravel / ${SPACING.toFixed(2)});
  float s = hash11(iA.w * 57.3 + id * 7.7);
  float along = fract(iA.z + uTime * .012 * (s - .3));
  vec3 a = node(iA.x, iA.y, 0.), b = node(iA.x + 1., iA.y, 0.);
  vec3 p = mix(a, b, along);
  vec3 inward = normalize(vec3(-p.xy, 0.)), side = vec3(-inward.y, inward.x, 0.);
  float web = smoothstep(0., .6, uMorph);
  p += side * iB.z * mix(1., .6, web) + inward * iB.w;
  // panels lie on the walls of the square tunnel
  vec3 u = normalize(mix(vec3(0., 0., 1.), side, step(.62, s))), v = abs(iB.z) > .1 ? side : inward;
  if (dot(u, side) > .5) v = vec3(0., 0., 1.);
  // whole joints light up together, a few at a time
  float joint = smoothstep(.30, .72, noise(vec2(iA.y * 3.7 + id * .9, uTime * .35)));
  float blink = smoothstep(.36, .62, noise(vec2(s * 60., uTime * .55 + id * .37))) * mix(.42, 1., joint);
  vec2 size = iB.xy * (.6 + s) * vec2(1. + uStreak * (dot(u, vec3(0.,0.,1.)) > .5 ? 1. : .15), 1.);
  p += (u * position.x * size.x + v * position.y * size.y) * step(.12, blink);
  vUv = uv; vSeed = s; vKind = floor(hash11(s * 31.) * 5.); vDist = -p.z; vBlink = blink; vSize = size;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}`;

const BIT_FS = /* glsl */ `
in vec2 vUv, vSize; in float vSeed, vKind, vDist, vBlink; out vec4 o;
uniform vec3 uA, uB; uniform float uLight, uCore, uBits;
void main(){
  // up close the lights turn out to be pieces of interface
  vec2 p = vUv - .5; vec2 px = p * vSize / max(vSize.y, .001);
  float asp = vSize.x / max(vSize.y, .001);
  float m = 1.;
  if (vKind > 3.5) m = max(1. - step(.13, abs(abs(p.y) - .37)), step(.5 - .13 / asp, abs(p.x)));
  else if (vKind > 2.5) m = step(abs(fract(vUv.y * 3.) - .5), .26) * step(vUv.x, .55 + .45 * hash11(floor(vUv.y * 3.) + vSeed * 9.));
  else if (vKind > 1.5) { float d = roundedBox(px, vec2(asp, 1.) * .5, .5); float knob = length(px - vec2(asp * .5 - .5, 0.)) - .32; m = step(d, 0.) * (.35 + .65 * step(knob, 0.)); }
  vec3 c = vSeed < .58 ? uA : uB;
  c = mix(c, vec3(1.), step(.86, vSeed) * .75);
  float hot = pow(vBlink, 2.) * (vSeed > .72 ? 26. : 7.) * mix(1., .16, step(.12, vSize.y / 1.6));
  vec3 col = c * hot * m * uLight * uBits;
  col *= exp(-vDist * mix(.040, .022, sat(uCore))) * smoothstep(.4, 2.2, vDist);
  if (m < .02) discard;
  o = vec4(col, 1.);
}`;

// What burns at the far end. Members in front of it read as silhouettes.
const CORE_VS = /* glsl */ `
in vec3 position; in vec2 uv; out vec2 vUv; uniform float uCore;
void main(){ vUv = uv * 2. - 1.; gl_Position = projectionMatrix * viewMatrix * vec4(position.xy * (9. + 3. * uCore + 3.2 * uCore * uCore), -(uFarZ), 1.); }`;
const CORE_FS = /* glsl */ `
in vec2 vUv; out vec4 o; uniform float uCore, uTime;
void main(){
  float r = length(vUv), a = atan(vUv.y, vUv.x);
  float cell = .45 + .85 * noise(vec2(a * 5.5 + r * 6., r * 16. - uTime * 1.4)) * (.6 + .6 * noise(vUv * 34. + uTime * .2));
  float body = smoothstep(.62, .12, r), halo = pow(sat(1. - r), 2.6);
  vec3 c = mix(vec3(1., .20, .46), vec3(1., .86, .95), sat(body * (uCore * .42 + .12)));
  o = vec4(c * uCore * (body * cell * 1.5 + halo * .45), 1.);
}`;

export class Tunnel {
  readonly group = new THREE.Group();
  readonly u: Uniforms;
  readonly core: THREE.Mesh;

  constructor(rings: number, bits: number) {
    const r = mulberry(21);
    const u: Uniforms = (this.u = {
      uTravel: { value: 0 }, uTwist: { value: 0 }, uMorph: { value: 0 }, uTime: { value: 0 }, uRings: { value: rings }, uPulse: { value: 0 },
      uA: { value: new THREE.Vector3(1, 1, 1) }, uB: { value: new THREE.Vector3(0.5, 1, 0.9) }, uTint: { value: new THREE.Vector3(1, 1, 1) },
      uLight: { value: 1 }, uCore: { value: 0 }, uFar: { value: rings * SPACING }, uStreak: { value: 0 }, uBits: { value: 1 },
    });

    const A: number[] = [];
    const B: number[] = [];
    const beam = (r0: number, n0: number, r1: number, n1: number, w: number, lift: number, kind: number) => {
      A.push(r0, n0, r1, n1);
      B.push(w, lift, kind, r());
    };
    for (let i = -1; i < rings; i++) {
      for (let c = 0; c < 4; c++) {
        const j = c * 4;
        beam(i, j, i + 1, j, 0.085, 0, 0);
        beam(i, j + 0.16, i + 1, j + 0.16, 0.03, 0.16, 0);
        beam(i, j - 0.16, i + 1, j - 0.16, 0.03, 0.16, 0);
        if ((i + c) % 3 === 0) beam(i, j, i + 1, j + (r() < 0.5 ? 4 : -4), 0.04, 0, 1);
        for (let k = 0; k < 5; k++) beam(i, j + (r() - 0.5) * 1.7, i + 1, j + (r() - 0.5) * 1.7, 0.018 + r() * 0.028, r() * 0.5, 1);
      }
      for (let j = 0; j < NODES; j++) {
        if (i % 2 === 0 || r() < 0.28) beam(i, j, i, j + 1, 0.03 + r() * 0.035, 0, r() < 0.6 ? 0 : 1);
        if (r() < 0.34) beam(i, j, i + 1, j, 0.02 + r() * 0.05, r() * 0.35, 1);
        beam(i, j, i + 1, (j + 1) % NODES, 0.014 + r() * 0.024, 0, 2);
        if (r() < 0.7) beam(i, j, i + 2, j + (r() < 0.5 ? 2 : -2), 0.012 + r() * 0.02, 0, 2);
        if (r() < 0.4) beam(i, j, i + 1, j + 3 * (r() < 0.5 ? 1 : -1), 0.018 + r() * 0.02, -r() * 0.5, 2);
      }
    }
    const box = new THREE.BoxGeometry(1, 1, 1);
    const g = new THREE.InstancedBufferGeometry();
    g.index = box.index;
    g.setAttribute("position", box.getAttribute("position"));
    g.setAttribute("normal", box.getAttribute("normal"));
    g.setAttribute("iA", new THREE.InstancedBufferAttribute(new Float32Array(A), 4));
    g.setAttribute("iB", new THREE.InstancedBufferAttribute(new Float32Array(B), 4));
    g.instanceCount = A.length / 4;
    const beams = new THREE.Mesh(g, material(BEAM_VS, BEAM_FS, u));
    beams.frustumCulled = false;

    const C: number[] = [];
    const D: number[] = [];
    for (let i = 0; i < bits; i++) {
      const ring = Math.floor(Math.pow(r(), 0.8) * (rings - 2));
      const corner = Math.floor(r() * 4) * 4;
      // clustered on the rails, with a few strays across the walls
      const spread = (r() + r() + r() - 1.5) * (r() < 0.1 ? 3.4 : 0.72);
      C.push(ring, corner, r(), r());
      const wide = r();
      const panel = r() < 0.05;
      D.push(panel ? 0.24 + r() * 0.3 : 0.022 + wide * wide * 0.13, panel ? 0.12 + r() * 0.1 : 0.014 + r() * 0.034, spread, r() * r() * 0.62 * (r() < 0.6 ? 1 : -0.5));
    }
    const q = new THREE.PlaneGeometry(1, 1);
    const h = new THREE.InstancedBufferGeometry();
    h.index = q.index;
    h.setAttribute("position", q.getAttribute("position"));
    h.setAttribute("uv", q.getAttribute("uv"));
    h.setAttribute("iA", new THREE.InstancedBufferAttribute(new Float32Array(C), 4));
    h.setAttribute("iB", new THREE.InstancedBufferAttribute(new Float32Array(D), 4));
    h.instanceCount = bits;
    const lights = new THREE.Mesh(h, material(BIT_VS, BIT_FS, u, { side: THREE.DoubleSide, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
    lights.frustumCulled = false;
    lights.renderOrder = 3;
    const far = (rings * SPACING * 0.82).toFixed(1);
    const core = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material(CORE_VS.replace("uFarZ", far), CORE_FS, u, { blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
    core.frustumCulled = false;
    core.renderOrder = 2;
    this.core = core;
    this.group.add(beams, core, lights);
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
