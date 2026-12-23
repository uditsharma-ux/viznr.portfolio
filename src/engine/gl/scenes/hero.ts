import * as THREE from "three";
import { engine, type Frame } from "../../engine";
import { clamp, damp, lerp } from "../../math";
import { Bloom } from "../bloom";
import { material, STUDIO, target } from "../glsl";
import type { Actor, Stage } from "../stage";
import { Solver } from "./solver";

export type Box = { x: number; y: number; w: number; h: number };

const VS = /* glsl */ `
in vec3 position, normal; in float ao; in vec4 iPos, iRot, iNearA, iNearB, iNearC; in vec3 iLook;
flat out vec4 vNearA, vNearB, vNearC;
out vec3 vN, vP, vL, vLook; out float vAo; flat out vec4 vQ; invariant gl_Position;
void main(){
  vec3 p = qrot(iRot, position * iPos.w) + iPos.xyz;
  vN = qrot(iRot, normal); vP = p; vL = position; vAo = ao; vLook = iLook; vQ = iRot; vNearA = iNearA; vNearB = iNearB; vNearC = iNearC;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}`;

/** The room the pieces hang in: black, with one cold pool of light behind them. */
const ROOM = /* glsl */ `
uniform vec2 uRes; uniform float uTime;
vec3 room(vec2 frag){
  vec2 q = frag / uRes - .5; q.x *= uRes.x / uRes.y;
  float pool = exp(-dot((q - vec2(.10, .10)) * vec2(.95, 1.5), (q - vec2(.10, .10)) * vec2(.95, 1.5)) * 3.4);
  float shaft = exp(-sq((q.x - q.y * .62 + .46) / .30)) * smoothstep(-.55, .7, q.y);
  return vec3(.0032,.0036,.0052) + vec3(.0085,.0125,.044) * pool + vec3(.020,.019,.018) * shaft * .55;
}`;

const FS = /* glsl */ `
${STUDIO}
${ROOM}
in vec3 vN, vP, vL, vLook; in float vAo; flat in vec4 vQ, vNearA, vNearB, vNearC; out vec4 o;
uniform vec4 uBodies[COUNT]; uniform float uHues[COUNT]; uniform sampler2D uShadow; uniform mat4 uLight; uniform vec3 uSun; uniform float uFog, uTurn, uFar;
const vec3 ARM[4] = vec3[4](vec3(.68200, .73135, 0.), vec3(-.68200, .73135, 0.), vec3(0., -.73135, .68200), vec3(0., -.73135, -.68200));
float shadow(vec3 p, vec3 n){
  vec4 q = uLight * vec4(p + n * .035, 1.); vec3 c = q.xyz * .5 + .5;
  if (any(lessThan(c.xy, vec2(0.))) || any(greaterThan(c.xy, vec2(1.)))) return 1.;
  float a = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) * 6.283, s = 0.;
  for (int i = 0; i < TAPS; i++) {
    float r = sqrt((float(i) + .5) / float(TAPS)) * .0095; float t = a + float(i) * 2.39996;
    s += step(c.z - .0016, texture(uShadow, c.xy + r * vec2(cos(t), sin(t))).r);
  }
  return s / float(TAPS);
}
/* Obsidian, anodised cobalt, porcelain, titanium, glass: how each looks from across the room. */
vec3 tone(int h){ return h == 0 ? vec3(.012,.013,.017) : h == 1 ? vec3(.018,.028,.62) : h == 2 ? vec3(.62,.61,.58) : h == 3 ? vec3(.36,.29,.21) : vec3(.010,.020,.40); }
vec3 lights(vec3 r, float rough){ r.xz = rot(uTurn) * r.xz; return studio(r, rough); }
/* Only the dozen nearest pieces matter to any one of them; the solver keeps the list. */
int near(int k){ vec4 v = k < 4 ? vNearA : k < 8 ? vNearB : vNearC; return int(v[k % 4] + .5); }
/* One pass over them gathers both the shade they cast and what they look like in a mirror. */
float crowd(vec3 p, vec3 n, vec3 r, out vec4 seen){
  float a = 1., best = 1e3; seen = vec4(0.);
  for (int k = 0; k < 12; k++) {
    int i = near(k); vec3 d = uBodies[i].xyz - p; float l = length(d), R = uBodies[i].w; float h = max(l / (R * .62), 1.);
    a *= 1. - sat(dot(n, d / l) * .55 + .42) * sat(1. / (h * h)) * .62;
#ifdef MIRROR
    float b = dot(d, r), e = R * .52, m2 = l * l - b * b;
    if (b > 0. && m2 < e * e * 1.7 && b < best) {
      best = b; vec3 q = r * (b - sqrt(max(e * e - m2, 0.))) - d; vec3 qn = normalize(q);
      vec3 c = tone(int(uHues[i] + .5)) * (vec3(1.9,1.85,1.75) * max(dot(qn, uSun), 0.) + vec3(.10,.12,.20)) + pow(1. - abs(dot(qn, r)), 4.) * vec3(.10,.13,.24);
      seen = vec4(c, (1. - smoothstep(.62, 1.7, m2 / (e * e))) * exp(-b * .28));
    }
#endif
  }
  return a;
}
float cut(float x, float at, float w){ float g = (x - at) / w; return abs(g) < 1. ? g : 0.; }
/* A groove keeps its weight when it is thinner than a pixel, instead of breaking into dots. */
float line(float x, float at, float w, float px){ return (1. - smoothstep(max(w - px * .5, 0.), w + px * 1.1, abs(x - at))) * min(1., w * 1.8 / px); }
float lobe(float nh, float a2){ return a2 / (PI * pow(nh * nh * (a2 - 1.) + 1., 2.)); }
void main(){
  vec3 n = normalize(vN), v = normalize(cameraPosition - vP);
  int hue = int(vLook.x + .5); float seed = vLook.z;
  // which of the four arms this point belongs to, and how far along it
  vec3 ax = ARM[0]; float x = -9.; for (int i = 0; i < 4; i++) { float d = dot(vL, ARM[i]); if (d > x) { x = d; ax = ARM[i]; } }
  vec3 out_ = vL - ax * x; float rad = length(out_), px = fwidth(x) + 1e-5; vec3 axis = qrot(vQ, ax);
  bool bore = rad < .150 && x > .56;
  float fine = 1. - smoothstep(.006, .022, px);
  // turned on a lathe: two grooves and a shoulder near the end of every arm
  float g = cut(x, .795, .018) + cut(x, .735, .009), groove = max(line(x, .795, .014, px), line(x, .735, .006, px)) * (bore ? 0. : 1.);
  if (!bore) n = normalize(n - axis * g * (1. - g * g) * 2.0 * fine);
  float rim = smoothstep(.935, .985, x) * (bore ? 0. : 1.);

  vec3 base = vec3(0.), f0 = vec3(.04), coatN = n; float rough = .4, coat = 0., thick = 0.;
  if (bore) { // every bore is sleeved in another material
    if (hue == 1 || hue == 4) { base = vec3(.55,.54,.52); rough = .30; }
    else { f0 = vec3(.035,.060,.86); base = vec3(.002,.004,.10); rough = .20; }
    n = normalize(n + axis * sin(x * 260.) * .10 * fine);
  } else if (hue == 0) { // obsidian under a thick clear glaze
    base = vec3(.0042,.0044,.0058); rough = .34; coat = 1.;
    vec2 w = vec2(noise(vL.xy * 5. + seed), noise(vL.yz * 5. - seed)) - .5; coatN = normalize(n + (axis * w.x + cross(axis, n) * w.y) * .035);
  } else if (hue == 1) { // blasted, anodised, then the edges cut back to bare metal
    float grit = hash12(floor(vL.xy * 260.) + floor(vL.z * 260.)) - .5; n = normalize(n + (axis + cross(axis, n)) * grit * .10 * fine);
    float bare = max(smoothstep(.955 - px, .970 + px, x), groove * .55);
    f0 = mix(vec3(.022,.040,.80), vec3(.82,.83,.86), bare); base = mix(vec3(.002,.004,.115), vec3(.0), bare); rough = mix(.40, .20, bare);
  } else if (hue == 2) { // porcelain, dipped: matte clay in the middle, glaze on the arms
    float tide = .46 + .035 * sin(atan(out_.x + out_.y, out_.z) * 2. + seed) ; float dip = smoothstep(tide - .008, tide + .008, x);
    vec3 cell = floor(vL * 46.); float fleck = step(.975, hash12(cell.xy + cell.z * 17.3)) * smoothstep(.5, .25, length(fract(vL * 46.) - .5));
    base = mix(vec3(.37,.35,.315), vec3(.56,.55,.52), dip) * (1. - fleck * .55); rough = mix(.78, .46, dip); coat = dip;
    base *= 1. + .5 * exp(-sq((x - tide) / .012)) * .18;
  } else if (hue == 3) { // titanium straight off the lathe
    float turn = noise(vec2(x * 130., seed * 7.)) - .5; n = normalize(n + axis * turn * .24 * (1. - smoothstep(.003, .010, px)));
    f0 = mix(vec3(.66,.545,.41), vec3(.86,.78,.68), rim); base = f0 * .13; rough = mix(.30, .16, rim);
    // heat has left a little colour near the ends
    f0 *= mix(vec3(1.), .78 + .34 * cos(6.283 * (vec3(.0, .22, .55) + (x - .60) * 1.5)), smoothstep(.62, .90, x) * .22);
  } else { // solid cobalt glass
    base = vec3(.0); rough = .05; coat = 0.; thick = .55 + .45 * smoothstep(1., .2, x);
  }

  vec3 r = reflect(-v, n); vec4 seen; float occ = vAo * crowd(vP, n, coat > 0. ? reflect(-v, coatN) : r, seen);
  if (bore) occ *= mix(1., .16, smoothstep(.99, .62, x));
  occ *= 1. - groove * .72;
  float ndl = dot(n, uSun), sh = shadow(vP, normalize(vN)) * smoothstep(-.02, .14, ndl);
  float nv = sat(dot(n, v)), edge = 1. - nv, nh = sat(dot(n, normalize(uSun + v)));
  // a big soft key from the upper left, almost nothing in front, a cold light behind on the right
  vec3 key = vec3(1., .955, .885) * 2.8, backDir = normalize(vec3(.86, .16, -.62));
  float back = sat(dot(n, backDir) * .75 + .25) * pow(edge, 1.6);
  vec3 light = key * max(ndl, 0.) * sh + vec3(.42,.50,.95) * (.5 + .5 * dot(n, normalize(vec3(.7, -.2, .5)))) * .085 * occ + vec3(.030,.033,.050) * occ + vec3(.30,.48,1.5) * back * 1.3 * occ;
  float so = sat(pow(nv + occ, exp2(-6. * rough - 1.)) - 1. + occ) * mix(.45, 1., sh);
  vec3 fr = f0 + (max(vec3(1. - rough), f0) - f0) * pow(edge, 5.);
  vec3 env = lights(r, rough) * 1.5; if (coat < .5) env = mix(env, seen.rgb * 1.3, seen.a * (1. - rough * .8));
  float a2 = pow(rough + .04, 4.);
  vec3 c = base * light + env * fr * so + key * min(lobe(nh, a2), 40.) * fr * .085 * sh * occ + vec3(.30,.48,1.5) * back * fr * 1.5 * occ;
  if (coat > 0.) {
    vec3 cr = reflect(-v, coatN); float cn = sat(dot(coatN, v)), fc = (.045 + .955 * pow(1. - cn, 5.)) * coat, ch = sat(dot(coatN, normalize(uSun + v)));
    vec3 mirror = mix(lights(cr, .02) * 1.55, seen.rgb * 1.5, seen.a);
    c = c * (1. - fc) + (mirror * so + key * min(lobe(ch, 2e-4), 90.) * .030 * sh) * fc;
  }
  if (hue == 4 && !bore) {
    // light enters, bends, is stained on the way through and leaves by the far wall
    vec3 t = refract(-v, n, .67); vec4 through; crowd(vP - n * .3, -n, t, through);
    vec3 inside = mix(room(gl_FragCoord.xy + t.xy * uRes.y * .12) * 5. + lights(t, .10) * .9, through.rgb * 2.2, through.a * .8);
    vec3 stain = exp(-vec3(3.4, 2.5, .22) * thick * (1. + .6 * nv));
    float caustic = pow(sat(dot(t, uSun)), 6.) * sh;
    c = inside * stain * (1. - fr) + vec3(.012,.030,.55) * (caustic * 2.6 + max(-dot(n, uSun), 0.) * .22 * occ) + env * fr * 1.25 + vec3(.02,.05,.75) * pow(edge, 2.2) * .5 * occ;
  }
  float depth = smoothstep(uFar - 2., uFar + 4.2, length(cameraPosition - vP));
  c = mix(c, room(gl_FragCoord.xy) * 1.15, depth * depth * uFog);
  o = vec4(c, 1.);
}`;

const ROOM_VS = /* glsl */ `in vec3 position; void main(){ gl_Position = vec4(position.xy * 2., .9999, 1.); }`;
const ROOM_FS = /* glsl */ `${ROOM} out vec4 o; void main(){ o = vec4(room(gl_FragCoord.xy), 1.); }`;

const PLANE_FS = /* glsl */ `
in vec2 vUv; out vec4 o; uniform sampler2D uMap, uBloom; uniform vec4 uRect; uniform float uRadius, uExposure, uGlow, uTime;
void main(){
  vec2 p = (vUv - .5) * uRect.zw; float d = roundedBox(p, uRect.zw * .5, uRadius);
  float a = 1. - smoothstep(-.6, .6, d);
  if (a < .003) discard;
  vec2 q = vUv - .5; float far = dot(q, q);
  // a trace of the lens: colour parts slightly toward the corners
  vec3 c = vec3(texture(uMap, vUv - q * far * .010).r, texture(uMap, vUv).g, texture(uMap, vUv + q * far * .010).b);
  c += texture(uBloom, vUv).rgb * uGlow; c *= 1. - far * 1.05;
  c = tonemap(c * uExposure); c = mix(c, c * c * (3. - 2. * c), .28);
  c = toSRGB(c) + (hash12(gl_FragCoord.xy + fract(uTime) * 61.) - .5) * .018;
  o = vec4(c, a);
}`;

export const RECT_VS = /* glsl */ `
in vec3 position; in vec2 uv; out vec2 vUv; uniform vec4 uRect;
void main(){ vUv = uv; gl_Position = projectionMatrix * viewMatrix * vec4(uRect.xy + position.xy * uRect.zw, 0., 1.); }`;

/** The interlocking cluster inside the rounded hero window. */
export class Hero implements Actor {
  readonly solver: Solver;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(27, 2, 1, 40);
  /** Layout box in CSS pixels, top-left origin, already offset by scroll. */
  box: Box = { x: 0, y: 0, w: 1, h: 1 };
  radius = 20;
  /** 0 while the preloader mark covers the page, 1 once the camera has settled. */
  intro = 1;
  /** 0..1 as the hero leaves the viewport. */
  leave = 0;
  private rt: THREE.WebGLRenderTarget;
  private shadowRt: THREE.WebGLRenderTarget;
  private light = new THREE.OrthographicCamera(-6, 6, 6, -6, 1, 24);
  private mesh: THREE.Mesh;
  private depthMat: THREE.RawShaderMaterial;
  private firstMat: THREE.RawShaderMaterial;
  private mat: THREE.RawShaderMaterial;
  private room: THREE.Mesh;
  private bloom: Bloom;
  private plane: THREE.Mesh;
  private pos: THREE.InstancedBufferAttribute;
  private rot: THREE.InstancedBufferAttribute;
  private bodies: THREE.Vector4[];
  private near: THREE.InstancedBufferAttribute[];
  private order: number[];
  private gap: Float32Array;
  private acc = 0;
  private void = new THREE.Color(0.0078, 0.0082, 0.0098);
  private z = 8.6;
  visible = true;

  constructor(private stage: Stage, geometry: THREE.BufferGeometry) {
    const n = stage.tier === "high" ? 36 : stage.tier === "medium" ? 28 : 22;
    this.solver = new Solver(n);
    const g = new THREE.InstancedBufferGeometry();
    g.index = geometry.index;
    for (const k of ["position", "normal", "ao"]) g.setAttribute(k, geometry.getAttribute(k));
    g.instanceCount = n;
    this.pos = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.rot = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage);
    const look = new Float32Array(n * 3);
    // Mostly dark, so the few bright pieces are worth looking at.
    const order = [0, 1, 3, 2, 0, 4, 3, 1, 0, 2, 0, 3];
    const hues = Array.from({ length: n }, (_, i) => order[i % order.length]);
    hues.forEach((h, i) => look.set([h, 0, i], i * 3));
    g.setAttribute("iPos", this.pos);
    g.setAttribute("iRot", this.rot);
    g.setAttribute("iLook", new THREE.InstancedBufferAttribute(look, 3));
    this.bodies = Array.from({ length: n }, () => new THREE.Vector4());
    this.near = ["iNearA", "iNearB", "iNearC"].map((k) => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(k, a);
      return a;
    });
    this.order = Array.from({ length: n }, (_, i) => i);
    this.gap = new Float32Array(n);

    this.light.position.set(4.5, 9, 7.5);
    this.light.lookAt(0, 0, 0);
    this.light.updateMatrixWorld();
    this.light.updateProjectionMatrix();
    const size = stage.tier === "high" ? 1536 : stage.tier === "medium" ? 1024 : 512;
    this.shadowRt = target(size, size, { depthBuffer: true, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, type: THREE.UnsignedByteType });
    this.shadowRt.depthTexture = new THREE.DepthTexture(size, size, THREE.UnsignedIntType);
    this.rt = target(8, 8, { depthBuffer: true, samples: stage.tier === "low" ? 2 : 4 });

    const defines: Record<string, number> = { COUNT: n, TAPS: stage.tier === "high" ? 18 : stage.tier === "medium" ? 10 : 6 };
    if (stage.tier !== "low") defines.MIRROR = 1;
    this.bloom = new Bloom(stage.tier === "high" ? 5 : 4);
    this.mat = material(VS, FS, {
      uBodies: { value: this.bodies },
      uShadow: { value: this.shadowRt.depthTexture },
      uLight: { value: new THREE.Matrix4().multiplyMatrices(this.light.projectionMatrix, this.light.matrixWorldInverse) },
      uSun: { value: this.light.position.clone().normalize() },
      uFog: { value: 1 },
      uHues: { value: hues },
      uTurn: { value: 0 },
      uFar: { value: 8.6 },
      uRes: { value: new THREE.Vector2(1, 1) },
      uTime: { value: 0 },
    }, { defines });
    const room = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material(ROOM_VS, ROOM_FS, { uRes: this.mat.uniforms.uRes, uTime: this.mat.uniforms.uTime }, { depthWrite: false, depthTest: false }));
    room.frustumCulled = false;
    room.renderOrder = -1;
    this.room = room;
    this.scene.add(room);
    this.depthMat = material(VS, "out vec4 o; void main(){ o = vec4(1.); }", {}, { colorWrite: false, side: THREE.DoubleSide });
    this.firstMat = material(VS, "out vec4 o; void main(){ o = vec4(1.); }", {}, { colorWrite: false });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
    this.scene.add(this.mesh);

    this.plane = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      material(RECT_VS, PLANE_FS, { uMap: { value: this.rt.texture }, uRect: { value: new THREE.Vector4() }, uRadius: { value: 20 }, uExposure: { value: 1.1 }, uBloom: { value: this.bloom.texture }, uGlow: { value: 0.09 }, uTime: { value: 0 } }, { transparent: true, depthTest: false, depthWrite: false }),
    );
    this.plane.frustumCulled = false;
    this.plane.renderOrder = 1;
    stage.scene.add(this.plane);
    // Let the cluster gather before anyone sees it.
    for (let i = 0; i < 220; i++) this.solver.step(1 / 60, i / 60);
    this.sync();
  }

  private sync() {
    const s = this.solver;
    for (let i = 0; i < s.n; i++) {
      this.bodies[i].set(s.p[i * 3], s.p[i * 3 + 1], s.p[i * 3 + 2], s.s[i]);
      this.pos.array.set([s.p[i * 3], s.p[i * 3 + 1], s.p[i * 3 + 2], s.s[i]], i * 4);
    }
    for (let i = 0; i < s.n; i++) {
      for (let j = 0; j < s.n; j++) this.gap[j] = i === j ? 1e9 : (s.p[i * 3] - s.p[j * 3]) ** 2 + (s.p[i * 3 + 1] - s.p[j * 3 + 1]) ** 2 + (s.p[i * 3 + 2] - s.p[j * 3 + 2]) ** 2;
      this.order.sort((a, b) => this.gap[a] - this.gap[b]);
      for (let k = 0; k < 12; k++) this.near[k >> 2].array[i * 4 + (k & 3)] = this.order[k];
    }
    for (const a of this.near) a.needsUpdate = true;
    this.rot.array.set(s.q);
    this.pos.needsUpdate = this.rot.needsUpdate = true;
  }

  update(f: Frame) {
    const { h, w } = engine.size;
    const b = this.box;
    this.visible = b.y < h && b.y + b.h > 0 && b.w > 1;
    this.plane.visible = this.visible;
    if (!this.visible) return;
    const s = this.solver;
    const cam = this.camera;
    const aspect = b.w / b.h;
    cam.aspect = aspect;
    // Portrait windows look in from further away so the cluster still reads.
    // They also use a wider lens, so the nearest pieces loom.
    const tall = 1 - clamp((aspect - 0.5) / 0.7);
    const dist = lerp(8.6, 9.6, tall);
    cam.fov = lerp(27, 41, tall);
    this.mat.uniforms.uFar.value = dist;
    this.z = damp(this.z, lerp(dist * 0.46, dist, this.intro) - this.leave * 1.4, 4.5, f.dt);
    const p = engine.pointer;
    cam.position.set(p.sx * 0.9, p.sy * 0.55 + this.leave * 1.2, this.z);
    cam.lookAt(0, this.leave * 0.5, 0);
    cam.rotation.z += (1 - this.intro) * 0.55;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();

    const halfH = Math.tan((cam.fov * Math.PI) / 360) * this.z;
    const inside = p.active && p.fine && p.x > b.x && p.x < b.x + b.w && p.y > b.y && p.y < b.y + b.h;
    const m = s.pointer;
    m.on = inside && this.intro > 0.9;
    m.r = damp(m.r, inside ? 1.05 : 0, 6, f.dt);
    m.x = (((p.x - b.x) / b.w) * 2 - 1) * halfH * aspect;
    m.y = (1 - ((p.y - b.y) / b.h) * 2) * halfH;
    const unit = (halfH * 2) / b.h;
    m.vx = clamp(p.vx * unit, -26, 26);
    m.vy = clamp(-p.vy * unit, -26, 26);
    s.wind = clamp(engine.scroll.vSmooth * 0.0042, -9, 9);
    const wide = clamp((aspect - 0.6) / 1.4);
    s.pull[0] = lerp(2.1, 0.27, wide);
    s.pull[1] = lerp(0.75, 1.7, wide);
    this.acc = Math.min(this.acc + f.dt, 0.05);
    while (this.acc >= 1 / 60) {
      s.step(1 / 60, f.time);
      this.acc -= 1 / 60;
    }
    this.sync();
    const u = (this.plane.material as THREE.RawShaderMaterial).uniforms;
    u.uRect.value.set(b.x + b.w / 2 - w / 2, h / 2 - b.y - b.h / 2, b.w, b.h);
    u.uRadius.value = this.radius;
    u.uTime.value = f.time;
    // The lights drift, and follow the hand a little: highlights slide along every edge.
    this.mat.uniforms.uTurn.value = Math.sin(f.time * 0.13) * 0.32 + p.sx * 0.38 + this.leave * 0.9;
    this.mat.uniforms.uTime.value = f.time;
  }

  prerender(r: THREE.WebGLRenderer) {
    if (!this.visible) return;
    const k = this.stage.dpr;
    const W = Math.max(2, Math.round(this.box.w * k));
    const H = Math.max(2, Math.round(this.box.h * k));
    if (this.rt.width !== W || this.rt.height !== H) {
      this.rt.setSize(W, H);
      this.bloom.resize(W, H);
      this.mat.uniforms.uRes.value.set(W, H);
    }
    this.room.visible = false;
    this.mesh.material = this.depthMat;
    r.setRenderTarget(this.shadowRt);
    r.clear(true, true, false);
    r.render(this.scene, this.light);
    r.setRenderTarget(this.rt);
    r.setClearColor(this.void, 1);
    r.clear(true, true, false);
    // Depth first, so each pixel is lit once and not once for every piece behind it.
    this.mesh.material = this.firstMat;
    r.render(this.scene, this.camera);
    this.mesh.material = this.mat;
    this.room.visible = true;
    r.render(this.scene, this.camera);
    this.bloom.render(r, this.rt);
  }

  dispose() {
    this.stage.scene.remove(this.plane);
    this.rt.dispose();
    this.bloom.dispose();
    this.room.geometry.dispose();
    (this.room.material as THREE.Material).dispose();
    this.shadowRt.depthTexture?.dispose();
    this.shadowRt.dispose();
    this.mat.dispose();
    this.depthMat.dispose();
    this.firstMat.dispose();
    this.mesh.geometry.dispose();
    this.plane.geometry.dispose();
    (this.plane.material as THREE.Material).dispose();
  }
}
