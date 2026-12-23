import * as THREE from "three";
import { engine, type Frame } from "../../engine";
import { clamp, damp, lerp } from "../../math";
import { material, STUDIO, target } from "../glsl";
import type { Actor, Stage } from "../stage";
import { Solver } from "./solver";

export type Box = { x: number; y: number; w: number; h: number };

const VS = /* glsl */ `
in vec3 position, normal; in float ao; in vec4 iPos, iRot; in vec3 iLook;
out vec3 vN, vP, vLook; out float vAo; flat out int vId;
void main(){
  vec3 p = qrot(iRot, position * iPos.w) + iPos.xyz;
  vN = qrot(iRot, normal); vP = p; vAo = ao; vLook = iLook; vId = gl_InstanceID;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
}`;

const FS = /* glsl */ `
${STUDIO}
in vec3 vN, vP, vLook; in float vAo; flat in int vId; out vec4 o;
uniform vec4 uBodies[COUNT]; uniform sampler2D uShadow; uniform mat4 uLight; uniform vec3 uSun; uniform float uFog;
float shadow(vec3 p, vec3 n){
  vec4 q = uLight * vec4(p + n * .035, 1.); vec3 c = q.xyz * .5 + .5;
  if (any(lessThan(c.xy, vec2(0.))) || any(greaterThan(c.xy, vec2(1.)))) return 1.;
  float a = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) * 6.283, s = 0.;
  for (int i = 0; i < TAPS; i++) {
    float r = sqrt((float(i) + .5) / float(TAPS)) * .0075; float t = a + float(i) * 2.39996;
    s += step(c.z - .0016, texture(uShadow, c.xy + r * vec2(cos(t), sin(t))).r);
  }
  return s / float(TAPS);
}
float crowd(vec3 p, vec3 n){
  float a = 1.;
  for (int i = 0; i < COUNT; i++) {
    if (i == vId) continue;
    vec3 d = uBodies[i].xyz - p; float l = length(d); float r = uBodies[i].w * .62;
    float h = max(l / r, 1.);
    a *= 1. - sat(dot(n, d / l) * .55 + .42) * sat(1. / (h * h)) * .62;
  }
  return a;
}
void main(){
  vec3 n = normalize(vN), v = normalize(cameraPosition - vP), r = reflect(-v, n);
  int hue = int(vLook.x + .5); float rough = vLook.y;
  vec3 base = hue == 0 ? vec3(.0060,.0062,.0075) : hue == 1 ? vec3(.006,.008,.60) : vec3(.52,.52,.55);
  float occ = vAo * crowd(vP, n);
  float ndl = dot(n, uSun), sh = shadow(vP, n) * smoothstep(-.02, .12, ndl);
  float dif = max(ndl, 0.) * sh;
  float fill = .5 + .5 * dot(n, normalize(vec3(-.7, .35, .6)));
  vec3 light = vec3(1., .985, .96) * dif * 2.7 + vec3(.66,.72,1.) * fill * .16 * occ + vec3(.08,.09,.13) * occ;
  float nv = sat(dot(n, v)), fr = .04 + .96 * pow(1. - nv, 5.);
  fr = mix(fr, fr * .5, rough);
  float so = sat(pow(nv + occ, exp2(-6. * rough - 1.)) - 1. + occ) * mix(.55, 1., sh);
  vec3 c = base * light + studio(r, rough) * fr * so * (hue == 0 ? 3.0 : 1.35);
  // the lacquer: one crisp hit of the key light
  vec3 hv = normalize(uSun + v); float gl = pow(rough + .02, 4.), nh = sat(dot(n, hv));
  c += vec3(1.,.985,.96) * min(gl / (PI * pow(nh * nh * (gl - 1.) + 1., 2.)), 60.) * .05 * sh * occ * (hue == 0 ? 1.6 : 1.);
  // a little light travels through the blue plastic
  if (hue == 1) c += vec3(.01,.012,.16) * pow(1. - nv, 2.5) * occ;
  float depth = smoothstep(6.4, 12.5, length(cameraPosition - vP));
  c = mix(c, vec3(.0078,.0082,.0098), depth * uFog);
  o = vec4(c, 1.);
}`;

const PLANE_FS = /* glsl */ `
in vec2 vUv; out vec4 o; uniform sampler2D uMap; uniform vec4 uRect; uniform float uRadius, uExposure;
void main(){
  vec2 p = (vUv - .5) * uRect.zw; float d = roundedBox(p, uRect.zw * .5, uRadius);
  float a = 1. - smoothstep(-.6, .6, d);
  if (a < .003) discard;
  vec3 c = toSRGB(tonemap(texture(uMap, vUv).rgb * uExposure));
  c += (hash12(gl_FragCoord.xy) - .5) * .012;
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
  private mat: THREE.RawShaderMaterial;
  private plane: THREE.Mesh;
  private pos: THREE.InstancedBufferAttribute;
  private rot: THREE.InstancedBufferAttribute;
  private bodies: THREE.Vector4[];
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
    const order = [2, 1, 0, 2, 0, 1, 1, 2, 0, 0];
    const rough = [0.05, 0.42, 0.09, 0.3, 0.06, 0.05, 0.36, 0.12, 0.3, 0.07];
    for (let i = 0; i < n; i++) look.set([order[i % 10], rough[(i * 3) % 10], i], i * 3);
    g.setAttribute("iPos", this.pos);
    g.setAttribute("iRot", this.rot);
    g.setAttribute("iLook", new THREE.InstancedBufferAttribute(look, 3));
    this.bodies = Array.from({ length: n }, () => new THREE.Vector4());

    this.light.position.set(4.5, 9, 7.5);
    this.light.lookAt(0, 0, 0);
    this.light.updateMatrixWorld();
    this.light.updateProjectionMatrix();
    const size = stage.tier === "high" ? 1536 : stage.tier === "medium" ? 1024 : 512;
    this.shadowRt = target(size, size, { depthBuffer: true, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, type: THREE.UnsignedByteType });
    this.shadowRt.depthTexture = new THREE.DepthTexture(size, size, THREE.UnsignedIntType);
    this.rt = target(8, 8, { depthBuffer: true, samples: stage.tier === "low" ? 2 : 4 });

    const defines = { COUNT: n, TAPS: stage.tier === "high" ? 18 : stage.tier === "medium" ? 10 : 6 };
    this.mat = material(VS, FS, {
      uBodies: { value: this.bodies },
      uShadow: { value: this.shadowRt.depthTexture },
      uLight: { value: new THREE.Matrix4().multiplyMatrices(this.light.projectionMatrix, this.light.matrixWorldInverse) },
      uSun: { value: this.light.position.clone().normalize() },
      uFog: { value: 1 },
    }, { defines });
    this.depthMat = material(VS, "out vec4 o; void main(){ o = vec4(1.); }", {}, { colorWrite: false, side: THREE.DoubleSide });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
    this.scene.add(this.mesh);

    this.plane = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      material(RECT_VS, PLANE_FS, { uMap: { value: this.rt.texture }, uRect: { value: new THREE.Vector4() }, uRadius: { value: 20 }, uExposure: { value: 1.12 } }, { transparent: true, depthTest: false, depthWrite: false }),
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
    const dist = aspect > 1.2 ? 8.6 : lerp(13.5, 8.6, clamp((aspect - 0.5) / 0.7));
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
  }

  prerender(r: THREE.WebGLRenderer) {
    if (!this.visible) return;
    const k = this.stage.dpr;
    this.rt.setSize(Math.max(2, Math.round(this.box.w * k)), Math.max(2, Math.round(this.box.h * k)));
    this.mesh.material = this.depthMat;
    r.setRenderTarget(this.shadowRt);
    r.clear(true, true, false);
    r.render(this.scene, this.light);
    this.mesh.material = this.mat;
    r.setRenderTarget(this.rt);
    r.setClearColor(this.void, 1);
    r.clear(true, true, false);
    r.render(this.scene, this.camera);
  }

  dispose() {
    this.stage.scene.remove(this.plane);
    this.rt.dispose();
    this.shadowRt.depthTexture?.dispose();
    this.shadowRt.dispose();
    this.mat.dispose();
    this.depthMat.dispose();
    this.mesh.geometry.dispose();
    this.plane.geometry.dispose();
    (this.plane.material as THREE.Material).dispose();
  }
}
