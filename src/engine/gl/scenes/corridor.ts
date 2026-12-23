import * as THREE from "three";
import { material, type Uniforms } from "../glsl";

/**
 * A cobalt arcade with cusped, many-lobed arches, after the ones in Delhi's
 * forts. Daylight comes through each opening and lands on the floor and the
 * far wall as the shape of the arch it passed.
 */
const LEN = 6.4;
const HALF = 2.5;
const TOP = 4.1;
const ARCH = { w: 1.32, h: 1.5, lobes: 5, amp: 0.2, peak: 0.24 };

function archRadius(a: number) {
  const k = 1 - Math.abs(a) / (Math.PI / 2);
  return ARCH.w * (1 + ARCH.peak * Math.pow(Math.max(0, k), 1.7)) + ARCH.amp * Math.abs(Math.sin((a / Math.PI + 0.5) * ARCH.lobes * Math.PI));
}

const SHARED = /* glsl */ `
uniform float uTwist, uTravel, uTime;
float archRadius(float a){ float k = 1. - abs(a) / (PI * .5); return ${ARCH.w.toFixed(3)} * (1. + ${ARCH.peak.toFixed(3)} * pow(max(k, 0.), 1.7)) + ${ARCH.amp.toFixed(3)} * abs(sin((a / PI + .5) * ${ARCH.lobes.toFixed(1)} * PI)); }
/* Signed "insideness" of the opening: negative inside. q.x along the wall, q.y up. */
float arch(vec2 q){
  if (q.y < ${ARCH.h.toFixed(3)}) return max(abs(q.x) - ${ARCH.w.toFixed(3)}, -q.y);
  vec2 p = vec2(q.x, q.y - ${ARCH.h.toFixed(3)});
  return length(p) - archRadius(atan(p.x, p.y));
}
float cell(float z){ return mod(z + ${(LEN / 2).toFixed(3)}, ${LEN.toFixed(3)}) - ${(LEN / 2).toFixed(3)}; }
`;

const VS = /* glsl */ `
${SHARED}
in vec3 position, normal; in vec3 iPos; in float iSide;
out vec3 vP, vN, vV; 
void main(){
  vec3 p = position, n = normal;
  if (iSide < 0.) { p.x = -p.x; n.x = -n.x; }
  p += iPos;
  vP = p; vN = n;
  // the whole arcade is wrung like a cloth and unwinds as it settles
  float a = uTwist * (p.z + uTravel) * .1;
  vec2 c = vec2(0., 1.75);
  p.xy = rot(a) * (p.xy - c) + c;
  vV = p;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}`;

const FS = /* glsl */ `
${SHARED}
in vec3 vP, vN, vV; out vec4 o; uniform vec3 uFoot; uniform float uFootOn, uFlood;
/* Oversized chevrons, diamonds and bars: the V of the mark, let loose. */
float bar(vec2 p, vec2 a, vec2 b, float w){ vec2 d = b - a; float t = sat(dot(p - a, d) / dot(d, d)); return length(p - a - d * t) - w; }
float chevron(vec2 p, float s, float w){ p.x = abs(p.x); return bar(p, vec2(0., -s * .55), vec2(s * .62, s * .55), w); }
float shape(vec2 f, float pick){
  if (pick < .30) return abs(abs(f.x) + abs(f.y) - .36) * .7071 - .062;
  if (pick < .74) return chevron(f, .66, .072);
  if (pick < .90) return min(chevron(f - vec2(0., .17), .52, .056), chevron(f + vec2(0., .17), .52, .056));
  return min(abs(length(f) - .33) - .062, length(f) - .10);
}
float motif(vec2 uv){
  // each tile holds one large mark, or four small ones, never both
  vec2 q = uv / 2.5, id = floor(q), f = fract(q) - .5; vec2 h = hash22(id + 3.);
  float size = 2.5;
  if (h.y > .62) { f = fract(q * 2.) - .5; h = hash22(floor(q * 2.) + 57.); size = 1.25; if (h.y > .8) return 9.; }
  f = rot(floor(h.y * 40.) * PI * .5) * f;
  return shape(f, h.x) * size;
}
float openings(vec3 p, vec3 n){
  float s = 0.;
  for (int i = -1; i <= 1; i++) for (int j = 0; j < 2; j++) {
    float side = j == 0 ? -1. : 1.;
    vec3 c = vec3(side * ${HALF.toFixed(2)}, 1.35, (floor(p.z / ${LEN.toFixed(3)} + .5) + float(i)) * ${LEN.toFixed(3)});
    vec3 d = c - p; float l2 = dot(d, d); d /= sqrt(l2);
    s += sat(dot(n, d)) * sat(-side * -d.x * 1.0 + .25) / (1. + l2 * .42);
  }
  return s;
}
/* Sunlight entering an opening from the given side. */
float patchLight(vec3 p, float side){
  vec3 L = normalize(vec3(side * 1., 1.9, .30));
  float t = (side * ${HALF.toFixed(2)} - p.x) / L.x;
  if (t < .02) return 0.;
  vec3 q = p + L * t;
  return 1. - smoothstep(-.015, .025 + t * .02, arch(vec2(cell(q.z), q.y)));
}
void main(){
  vec3 n = normalize(vN), p = vP;
  if (abs(n.z) > .9 && abs(cell(p.z)) > ${(LEN / 2 - 0.02).toFixed(3)}) discard; // where two bays touch
  // unfold the cross-section so the pattern runs over the edges
  vec2 uv; float edge;
  if (abs(n.y) > .7) { uv = vec2(p.x + (n.y > 0. ? 0. : 11.), p.z); edge = ${HALF.toFixed(2)} - abs(p.x); }
  else if (abs(n.x) > .5) { uv = vec2(sign(p.x) * (${HALF.toFixed(2)} + p.y), p.z); edge = min(p.y, ${TOP.toFixed(2)} - p.y); }
  else { uv = vec2(p.x * 3. + 40., p.y); edge = 1.; }
  float reveal = step(${(HALF + 0.03).toFixed(3)}, abs(p.x));
  float m = motif(uv); float aa = fwidth(m) + .003;
  float ink = (1. - smoothstep(-aa, aa, m)) * (1. - reveal);
  vec3 cobalt = vec3(.010,.016,.72), pale = vec3(.36,.37,.44);
  vec3 base = mix(cobalt, pale, ink);
  float ao = mix(.38, 1., smoothstep(0., 1.1, edge)) * (.75 + .25 * smoothstep(0., .1, abs(m)));
  float amb = openings(p, n);
  float sun = patchLight(p, -1.) * .9 + patchLight(p, 1.) * .9;
  if (reveal > .5) { amb = .62; sun = .10; }
  vec3 c = base * (vec3(.30,.33,.52) * ao + vec3(.86,.92,1.) * amb * 2.3 * ao);
  c += mix(vec3(.30,.36,1.), vec3(1.), .55 + .45 * ink) * sun * (abs(n.y) > .7 ? 1.25 : .8);
  // polished floor picks up the bright openings
  if (n.y > .7) {
    vec3 v = normalize(vV - cameraPosition); vec3 r = reflect(v, vec3(0., 1., 0.));
    float side = sign(r.x); float t = (side * ${HALF.toFixed(2)} - p.x) / (abs(r.x) < 1e-3 ? 1e-3 : r.x);
    vec3 q = p + r * t;
    float hit = 1. - smoothstep(-.1, .16, arch(vec2(cell(q.z), q.y)));
    c += vec3(.5,.64,1.) * hit * .42 * pow(1. - sat(-v.y), 3.) * smoothstep(3.6, .2, t);
  }
  float d = length((p.xz - uFoot.xz) * vec2(1., .8));
  if (n.y > .7) c *= 1. - uFootOn * .72 * exp(-d * d * 4.);
  float dist = length(vV - cameraPosition);
  c = mix(c, vec3(.30,.40,1.45), 1. - exp(-max(dist - 7., 0.) * .042));
  c = mix(c, vec3(1.6), uFlood);
  o = vec4(c, 1.);
}`;

const SKY_FS = /* glsl */ `
${SHARED}
in vec3 vP, vN, vV; out vec4 o; uniform float uFlood;
void main(){ o = vec4(mix(vec3(3.2), vec3(.55,.80,2.4), smoothstep(1.7, 3.6, vP.y)), 1.); }`;

function instanced(source: THREE.BufferGeometry, at: number[][]) {
  const g = new THREE.InstancedBufferGeometry();
  g.index = source.index;
  g.setAttribute("position", source.getAttribute("position"));
  g.setAttribute("normal", source.getAttribute("normal"));
  g.setAttribute("iPos", new THREE.InstancedBufferAttribute(new Float32Array(at.flatMap((a) => a.slice(0, 3))), 3));
  g.setAttribute("iSide", new THREE.InstancedBufferAttribute(new Float32Array(at.map((a) => a[3])), 1));
  g.instanceCount = at.length;
  return g;
}

export class Corridor {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(62, 1.6, 0.05, 90);
  readonly u: Uniforms;
  static readonly LEN = LEN;

  constructor(modules: number) {
    this.u = { uTwist: { value: 0 }, uTravel: { value: 0 }, uTime: { value: 0 }, uFoot: { value: new THREE.Vector3() }, uFootOn: { value: 0 }, uFlood: { value: 0 } };
    // wall panel with the arch cut out, extruded so the opening has depth
    const wall = new THREE.Shape();
    const hw = LEN / 2;
    // Bays overlap by a hair so no light leaks between them.
    const lap = 0.012;
    wall.moveTo(-hw - lap, -0.05).lineTo(hw + lap, -0.05).lineTo(hw + lap, TOP + 0.05).lineTo(-hw - lap, TOP + 0.05).closePath();
    const hole = new THREE.Path();
    hole.moveTo(-ARCH.w, 0.001);
    const n = 84;
    for (let i = 0; i <= n; i++) {
      const a = -Math.PI / 2 + (i / n) * Math.PI;
      const r = archRadius(a);
      hole.lineTo(Math.sin(a) * r, ARCH.h + Math.cos(a) * r);
    }
    hole.lineTo(ARCH.w, 0.001);
    hole.closePath();
    wall.holes.push(hole);
    const side = new THREE.ExtrudeGeometry(wall, { depth: 0.62, bevelEnabled: false, curveSegments: 1 });
    side.rotateY(Math.PI / 2);
    side.translate(HALF, 0, 0);
    // ExtrudeGeometry puts the inner face at x = HALF, facing the corridor
    side.computeVertexNormals();

    const slab = new THREE.PlaneGeometry(HALF * 2 + 0.04, LEN + 0.024, 10, 14);
    const floor = slab.clone().rotateX(-Math.PI / 2);
    const roof = slab.clone().rotateX(Math.PI / 2).translate(0, TOP, 0);
    const beyond = new THREE.PlaneGeometry(LEN, TOP + 1.2).rotateY(-Math.PI / 2).translate(HALF + 1.5, TOP / 2, 0);

    const cells = Array.from({ length: modules }, (_, i) => (2 - i) * LEN);
    const both = cells.flatMap((z) => [[0, 0, z, 1], [0, 0, z, -1]]);
    const mat = material(VS, FS, this.u, { side: THREE.DoubleSide });
    const sky = material(VS, SKY_FS, this.u, { side: THREE.DoubleSide });
    for (const [g, at, m] of [[side, both, mat], [floor, cells.map((z) => [0, 0, z, 1]), mat], [roof, cells.map((z) => [0, 0, z, 1]), mat], [beyond, both, sky]] as const) {
      const mesh = new THREE.Mesh(instanced(g, at as number[][]), m);
      mesh.frustumCulled = false;
      this.scene.add(mesh);
    }
  }

  dispose() {
    this.scene.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.geometry.dispose();
        (o.material as THREE.Material).dispose();
      }
    });
  }
}
