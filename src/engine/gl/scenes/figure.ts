import * as THREE from "three";
import { ease, type EaseName } from "../../math";
import { material, STUDIO } from "../glsl";
import { compilePoses } from "./poses";

export type Rig = { bones: string[]; parent: number[]; pivot: number[][] };
export type PoseKey = readonly (number | string)[]; // [time, pose, easing?]

const VS = /* glsl */ `
in vec3 position, normal; in vec2 tag; in float ao;
uniform mat4 uBones[17];
out vec3 vN, vP, vL; out float vAo; flat out int vBone, vMat;
void main(){
  mat4 m = modelMatrix * uBones[int(tag.x + .5)];
  vec4 p = m * vec4(position, 1.);
  vN = mat3(m) * normal; vP = p.xyz; vL = position; vAo = ao; vBone = int(tag.x + .5); vMat = int(tag.y + .5);
  gl_Position = projectionMatrix * viewMatrix * p;
}`;

const FS = /* glsl */ `
${STUDIO}
in vec3 vN, vP, vL; in float vAo; flat in int vBone, vMat; out vec4 o;
uniform vec3 uKeyDir, uKey, uRimDir, uRim, uRim2Dir, uRim2, uSky, uGround, uFog; uniform float uEnv, uFogAmt, uTime, uFace, uFaceOn, uFade, uIrid;
/* Panel lines are drawn per pixel, so they stay sharp however close the camera is. */
float ring(float y, float at){ float w = fwidth(y) * .7; return 1. - smoothstep(.0011, .0011 + w + .0004, abs(y - at)); }
float seams(vec3 p){
  float s = 0.;
  if (vBone == 4) { s = max(ring(p.x, 0.) * step(p.z, -.02), ring(p.y, .152) * step(p.z, .045)); }
  else if (vBone == 2) { s = max(max(ring(p.x, 0.) * step(p.z, 0.), ring(p.y + abs(p.x) * .42, .206) * step(0., p.z)), ring(p.y - abs(p.x) * .25, .070)); }
  else if (vBone == 0) s = ring(p.y - abs(p.x) * .5, -.045);
  else if (vBone == 5 || vBone == 8) s = max(ring(p.y, -.105), ring(p.y, -.205));
  else if (vBone == 6 || vBone == 9) s = max(ring(p.y, -.085), ring(p.y, -.195));
  else if (vBone == 7 || vBone == 10) s = ring(p.y, -.088);
  else if (vBone == 11 || vBone == 14) s = max(ring(p.y, -.120), ring(p.y - p.z * .3, -.335));
  else if (vBone == 12 || vBone == 15) s = max(ring(p.y, -.125), ring(p.y, -.330));
  else if (vBone == 13 || vBone == 16) s = ring(p.y + p.z * .5, -.022);
  return s;
}
float seg(vec2 p, vec2 a, vec2 b){ vec2 q = p - a, d = b - a; return length(q - d * sat(dot(q, d) / dot(d, d))); }
float arc(vec2 p, float r, float half_){ float a = atan(p.x, p.y); a = clamp(a, -half_, half_); return length(p - r * vec2(sin(a), cos(a))); }
/* The face shows where the story is: a question, an interaction, a product. */
float glyph(vec2 p, int which, float t){
  float w = .075;
  if (which == 0) { // two resting eyes that blink
    float blink = smoothstep(.0, .06, abs(fract(t * .23) - .5) ) ;
    float h = mix(.02, .15, blink);
    return min(seg(p, vec2(-.30, .08 - h), vec2(-.30, .08 + h)), seg(p, vec2(.30, .08 - h), vec2(.30, .08 + h))) - w;
  }
  if (which == 1) { // question mark
    vec2 q = p - vec2(0., .20);
    vec2 r = rot(.55) * q;
    float d = arc(r, .26, 2.05) - .068;
    d = min(d, seg(p, vec2(.0, -.06), vec2(.0, -.18)) - .068);
    return min(d, length(p - vec2(0., -.44)) - .088);
  }
  if (which == 2) { // pointer
    vec2 q = (p - vec2(-.24, .42)) * vec2(1., -1.);
    float d = max(-q.x, max((q.x - q.y) * .7071 + .0, q.y - .86 + q.x * .55));
    d = max(d, -max(q.y - 2. , .0));
    vec2 k = q - vec2(.24, .62); k = rot(-.40) * k;
    float tail = max(abs(k.x) - .075, abs(k.y) - .30);
    float head = max(max(-q.x, (q.x - q.y) * .7071), q.y * .83 + q.x * .56 - .72);
    return min(head, tail);
  }
  // smile
  float d = min(arc(p - vec2(-.32, .02), .15, 1.15), arc(p - vec2(.32, .02), .15, 1.15)) - .062;
  return min(d, arc((p - vec2(0., .10)) * vec2(1., -1.), .44, .80) - .062);
}
void main(){
  vec3 n = normalize(vN), v = normalize(cameraPosition - vP), r = reflect(-v, n);
  float nv = sat(dot(n, v)), seam = vMat == 0 ? seams(vL) : 0.;
  vec3 base; float rough, spec = 1.;
  if (vMat == 0) { base = vec3(.74,.75,.78); rough = .30; }
  else if (vMat == 1) { base = vec3(.020,.021,.025); rough = .34; }
  else if (vMat == 2) { base = vec3(.010,.013,.62); rough = .16; }
  else { base = vec3(.003); rough = .035; spec = 2.2; }
  base *= 1. - seam * .86; spec *= 1. - seam;
  float occ = vAo;
  float key = dot(n, uKeyDir), wrap = sat((key + .18) / 1.18);
  vec3 light = uKey * wrap * wrap * mix(.35, 1., occ) + mix(uGround, uSky, n.y * .5 + .5) * occ;
  float rim = pow(1. - nv, 2.6);
  vec3 rims = uRim * sat(dot(n, uRimDir) * .8 + .2) + uRim2 * sat(dot(n, uRim2Dir) * .8 + .2);
  light += rims * (.35 + rim * 1.6) * mix(.4, 1., occ);
  vec3 c = base * light;
  float fr = .04 + .96 * pow(1. - nv, 5.);
  vec3 h = normalize(uKeyDir + v);
  float a2 = pow(rough, 4.) + 1e-4, nh = sat(dot(n, h));
  float ggx = a2 / (PI * pow(nh * nh * (a2 - 1.) + 1., 2.));
  c += (studio(r, rough) * uEnv * fr * spec + uKey * min(ggx, 30.) * .035 * spec + rims * fr * spec * 1.6) * mix(.25, 1., occ);
  if (vMat == 3) {
    // coated glass: a faint blue-violet film plus the display behind it
    vec3 film = .5 + .5 * cos(6.283 * (vec3(0., .33, .62) + nv * 1.3 + r.y * .2));
    c += film * vec3(.35,.4,1.) * pow(1. - nv, 1.5) * .30 * (uEnv + luma(rims)) + studio(r, .02) * uEnv * .10;
    vec2 p = vec2(vL.x / .076, (vL.y - .123) / .082) * .92;
    int g = int(floor(uFace)); float m = fract(uFace);
    float d = mix(glyph(p, g, uTime), glyph(p, min(g + 1, 3), uTime), smoothstep(.15, .85, m));
    float aa = fwidth(p.y) + .008;
    float on = (1. - smoothstep(-aa, aa, d)) * uFaceOn;
    float scan = .86 + .14 * sin(vL.y * 5200.);
    c += vec3(.82,.90,1.) * (on * 2.6 * scan + exp(-max(d, 0.) * 9.) * .05 * uFaceOn) * step(0., n.z * 0. + 1.);
  }
  if (uIrid > 0.) c += (.5 + .5 * cos(6.283 * (vec3(0., .33, .67) + nv * 1.5 + vP.y * .4))) * vec3(.5,.55,1.) * uIrid * rim;
  c = mix(c, uFog, uFogAmt);
  o = vec4(c * uFade, 1.);
}`;

/** The jointed lay figure. Pose with `pose()`, place with `root`. */
export class Figure {
  readonly root = new THREE.Group();
  readonly mesh: THREE.Mesh;
  readonly u: Record<string, THREE.IUniform>;
  private world: THREE.Matrix4[];
  private offset: THREE.Vector3[];
  private lib: Record<string, THREE.Quaternion[]>;
  private q: THREE.Quaternion[];
  private m = new THREE.Matrix4();
  private one = new THREE.Vector3(1, 1, 1);
  private tmp = new THREE.Quaternion();
  private eul = new THREE.Euler();
  readonly index: Record<string, number>;
  /** How far the lower foot is from the floor in the current pose. */
  lift = 0;

  constructor(geometry: THREE.BufferGeometry, private rig: Rig) {
    this.world = rig.bones.map(() => new THREE.Matrix4());
    this.offset = rig.pivot.map((p, i) => {
      const o = new THREE.Vector3(...(p as [number, number, number]));
      if (rig.parent[i] >= 0) o.sub(new THREE.Vector3(...(rig.pivot[rig.parent[i]] as [number, number, number])));
      return o;
    });
    this.index = Object.fromEntries(rig.bones.map((b, i) => [b, i]));
    this.lib = compilePoses(rig.bones);
    this.q = rig.bones.map(() => new THREE.Quaternion());
    const v = (x: number, y: number, z: number) => ({ value: new THREE.Vector3(x, y, z) });
    const mat = material(VS, FS, {
      uBones: { value: this.world },
      uKeyDir: { value: new THREE.Vector3(-0.5, 0.75, 0.45).normalize() },
      uKey: v(2, 2, 2.1),
      uRimDir: { value: new THREE.Vector3(0.9, 0.2, -0.5).normalize() },
      uRim: v(0.2, 0.3, 0.6),
      uRim2Dir: { value: new THREE.Vector3(-0.9, 0.1, -0.5).normalize() },
      uRim2: v(0, 0, 0),
      uSky: v(0.05, 0.06, 0.08),
      uGround: v(0.01, 0.01, 0.02),
      uFog: v(0, 0, 0),
      uFogAmt: { value: 0 },
      uEnv: { value: 1 },
      uTime: { value: 0 },
      uFace: { value: 0 },
      uFaceOn: { value: 1 },
      uFade: { value: 1 },
      uIrid: { value: 0 },
    });
    this.u = mat.uniforms;
    this.mesh = new THREE.Mesh(geometry, mat);
    this.mesh.frustumCulled = false;
    this.root.add(this.mesh);
  }

  /** Blends between keyed poses, then adds `extra` rotations in degrees. */
  pose(track: readonly PoseKey[], t: number, extra?: Record<string, [number, number, number]>) {
    let i = 1;
    while (i < track.length - 1 && (track[i][0] as number) < t) i++;
    const a = track[i - 1], b = track[i];
    const k = Math.min(1, Math.max(0, (t - (a[0] as number)) / ((b[0] as number) - (a[0] as number))));
    const e = ease[(b[2] as EaseName) ?? "inOut"](k);
    const A = this.lib[a[1] as string], B = this.lib[b[1] as string];
    const { bones, parent } = this.rig;
    for (let j = 0; j < bones.length; j++) {
      const q = this.q[j].slerpQuaternions(A[j], B[j], e);
      const x = extra?.[bones[j]];
      if (x) q.multiply(this.tmp.setFromEuler(this.eul.set((x[0] * Math.PI) / 180, (x[1] * Math.PI) / 180, (x[2] * Math.PI) / 180, "ZYX")));
      this.m.compose(this.offset[j], q, this.one);
      if (parent[j] < 0) this.world[j].copy(this.m);
      else this.world[j].multiplyMatrices(this.world[parent[j]], this.m);
    }
    const y = (n: string) => this.world[this.index[n]].elements[13] - this.rig.pivot[this.index[n]][1];
    this.lift = Math.min(y("footL"), y("footR"));
  }

  private c = new THREE.Vector3(0, 0.95, 0);
  private v = new THREE.Vector3();
  /** Stands the figure at `feet` and turns it about its own middle, in degrees. */
  place(x: number, feet: number, z: number, yaw: number, pitch: number, roll: number, plant = 0) {
    const r = Math.PI / 180;
    this.root.rotation.set(pitch * r, yaw * r, roll * r, "ZXY");
    this.v.copy(this.c).applyEuler(this.root.rotation);
    this.root.position.set(x - this.v.x, feet + this.c.y - this.v.y - this.lift * plant, z - this.v.z);
  }

  /** World position of a joint after posing. */
  joint(name: string, out = new THREE.Vector3()) {
    this.root.updateMatrixWorld();
    return out.setFromMatrixPosition(this.world[this.index[name]]).applyMatrix4(this.root.matrixWorld);
  }

  dispose() {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}
