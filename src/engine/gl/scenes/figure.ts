import * as THREE from "three";
import { ease, type EaseName } from "../../math";
import { material, STUDIO } from "../glsl";
import { compilePoses } from "./poses";

export type Rig = { bones: string[]; parent: number[]; pivot: number[][] };
export type PoseKey = readonly (number | string)[]; // [time, pose, easing?]

const VS = /* glsl */ `
in vec3 position, normal; in vec2 tag; in float ao;
uniform mat4 uBones[17];
out vec3 vN, vP, vL; out float vAo; flat out int vBone, vMat; flat out vec3 vHead, vBody;
void main(){
  mat4 m = modelMatrix * uBones[int(tag.x + .5)];
  vec4 p = m * vec4(position, 1.);
  vN = mat3(m) * normal; vP = p.xyz; vL = position; vAo = ao; vBone = int(tag.x + .5); vMat = int(tag.y + .5);
  vHead = (modelMatrix * uBones[4] * vec4(0., .20, 0., 1.)).xyz; vBody = (modelMatrix * uBones[2] * vec4(0., .15, 0., 1.)).xyz;
  gl_Position = projectionMatrix * viewMatrix * p;
}`;

const FS = /* glsl */ `
${STUDIO}
in vec3 vN, vP, vL; in float vAo; flat in int vBone, vMat; flat in vec3 vHead, vBody; out vec4 o;
uniform vec3 uKeyDir, uKey, uRimDir, uRim, uRim2Dir, uRim2, uSky, uGround, uFog, uFace; uniform vec2 uLook; uniform float uEnv, uFogAmt, uTime, uFaceOn, uFade, uBlink, uLamp;
/* Panel lines are drawn per pixel, so they stay sharp however close the camera is. */
float ring(float y, float at){ float w = fwidth(y) * .7; return 1. - smoothstep(.0009, .0009 + w + .0004, abs(y - at)); }
float seams(vec3 p){
  if (vBone == 2) return max(ring(p.y - abs(p.x) * .16, .055), ring(p.x, 0.) * step(p.z, -.02));
  if (vBone == 4) return ring(p.x, 0.) * step(p.z, -.02) * step(p.y, .10);
  if (vBone == 0) return ring(p.y + abs(p.x) * .42, .012);
  if (vBone == 5 || vBone == 8) return ring(p.y, -.108);
  if (vBone == 7 || vBone == 10) return ring(p.y, -.034);
  if (vBone == 11 || vBone == 14) return ring(p.y + p.z * .22, -.150);
  if (vBone == 12 || vBone == 15) return ring(p.y, -.248);
  return 0.;
}
float seg(vec2 p, vec2 a, vec2 b){ vec2 q = p - a, d = b - a; return length(q - d * sat(dot(q, d) / dot(d, d))); }
float arc(vec2 p, float r, float half_){ float a = clamp(atan(p.x, p.y), -half_, half_); return length(p - r * vec2(sin(a), cos(a))); }
float arrow(vec2 p){ // a pointer, drawn as an eye
  vec2 q = rot(-.10) * (p - vec2(-.21, .40)) * vec2(1., -1.);
  float head = max(max(-q.x, (q.x - q.y) * .7071), q.y * .83 + q.x * .56 - .66);
  vec2 k = rot(-.42) * (q - vec2(.25, .60)); return min(head, max(abs(k.x) - .075, abs(k.y) - .26)) - .03;
}
/* Eyes first: every expression keeps two of them in the same place, so one melts into the next. */
float eyes(vec2 p, int e, float open){
  vec2 l = p + vec2(.80, 0.), r = p - vec2(.80, 0.);
  if (e == 1) return min(min(seg(l, vec2(0., -.26 * open), vec2(0., .30 * open)) - .175, seg(r, vec2(0., -.16 * open), vec2(0., .10 * open)) - .175), seg(r, vec2(-.24, .52), vec2(.22, .66)) - .058); // curious: a raised brow
  if (e == 2) return min(seg(l, vec2(0., -.24 * open), vec2(0., .24 * open)) - .175, arrow(r)); // ready to act
  if (e == 3) return min(min(arc(l + vec2(0., .22), .34, 1.05), arc(r + vec2(0., .22), .34, 1.05)) - .115, arc((p + vec2(0., .02)) * vec2(1., -1.), .46, .62) - .062); // delighted
  if (e == 4) return min(min(length(l) - .34 * max(open, .3), length(r) - .34 * max(open, .3)), length((p + vec2(0., .58)) * vec2(1., 1.15)) - .11); // startled
  if (e == 5) return min(seg(l, vec2(-.20, .07), vec2(.20, -.05)), seg(r, vec2(-.20, -.05), vec2(.20, .07))) - .095; // concentrating
  return min(seg(l, vec2(0., -.24 * open), vec2(0., .24 * open)), seg(r, vec2(0., -.24 * open), vec2(0., .24 * open))) - .175;
}
float ball(vec3 p, vec3 l, vec3 c, float r){ vec3 q = c - p; float b = dot(q, l); return mix(1., smoothstep(r * .62, r * 1.45, length(q - l * b)), step(0., b)); }
float lobe(float nh, float rough){ float a2 = pow(rough, 4.) + 1e-4; return a2 / (PI * pow(nh * nh * (a2 - 1.) + 1., 2.)); }
void main(){
  vec3 n = normalize(vN), v = normalize(cameraPosition - vP), r = reflect(-v, n);
  float nv = sat(dot(n, v)), seam = vMat == 0 ? seams(vL) : 0.;
  vec3 base, f0 = vec3(.04); float rough, coat = 0., occ = vAo;
  if (vMat == 0) { base = vec3(.79,.78,.755); rough = .52; coat = 1.; }
  else if (vMat == 1) { // ribbed rubber: soft, and never quite black
    float rib = sin(vL.y * 1500.), w = fwidth(vL.y * 1500.); base = vec3(.026,.027,.032) * (1. + .35 * rib * (1. - smoothstep(.8, 2.4, w))); rough = .56; f0 = vec3(.03);
  }
  else if (vMat == 2) { base = vec3(.003,.005,.15); f0 = vec3(.030,.065,.92); rough = .24; }
  else { base = vec3(.0025); rough = .03; }
  base *= 1. - seam * .82;
  // the head and the chest throw soft shadows on the rest of the body
  float thrown = 1.; if (vBone != 4) thrown *= mix(.22, 1., ball(vP, uKeyDir, vHead, .17)); if (vBone > 4) thrown *= mix(.35, 1., ball(vP, uKeyDir, vBody, .14));
  float key = dot(n, uKeyDir), wrap = sat((key + .22) / 1.22); wrap *= wrap;
  vec3 direct = uKey * wrap * thrown * mix(.35, 1., occ);
  // light bleeds a little warmer where the shell turns away from it
  if (vMat == 0) direct *= mix(vec3(1.14, 1., .93), vec3(1.), smoothstep(.0, .55, wrap));
  vec3 light = direct + mix(uGround, uSky, n.y * .5 + .5) * occ;
  float edge = 1. - nv, rim = pow(edge, 2.6);
  vec3 rims = uRim * sat(dot(n, uRimDir) * .8 + .2) + uRim2 * sat(dot(n, uRim2Dir) * .8 + .2);
  light += rims * (.30 + rim * 1.7) * mix(.35, 1., occ);
  vec3 c = base * light;
  vec3 fr = f0 + (1. - f0) * pow(edge, 5.);
  float nh = sat(dot(n, normalize(uKeyDir + v))), so = mix(.18, 1., occ) * (1. - seam);
  c += (studio(r, rough) * uEnv + uKey * min(lobe(nh, rough), 24.) * .05 * thrown + rims * 1.5) * fr * so;
  if (coat > 0.) { // glaze over the ceramic: a second, much sharper reflection
    float fc = .04 + .96 * pow(edge, 5.);
    c = c * (1. - fc * .6) + (studio(r, .07) * uEnv * 1.1 + uKey * min(lobe(nh, .13), 60.) * .045 * thrown + rims * 1.1) * fc * so;
  }
  if (vMat == 4) { float beat = .72 + .28 * sin(uTime * 1.7); c = vec3(.60, 1., .015) * (uLamp * beat * (1.4 + 3.2 * pow(nv, 3.)) + .10); }
  if (vMat == 3) {
    // the visor: coated glass with a display a few millimetres behind it
    vec3 filmc = .5 + .5 * cos(6.283 * (vec3(.05, .30, .60) + nv * 1.1 + r.y * .25));
    c += filmc * vec3(.30,.36,1.) * pow(edge, 1.6) * .26 * (uEnv + luma(rims)) + studio(r, .015) * uEnv * .13 + vec3(.0035,.005,.016) * (1. + 2. * nv);
    vec2 uv = vec2(atan(vL.x, vL.z + .02) * .155, vL.y - .194) / .068, par = vec2(dot(v, normalize(cross(vec3(0., 1., 0.), n))), v.y - n.y) * .10;
    vec2 p = uv - uLook * vec2(.42, .26) + par;
    float d = mix(eyes(p, int(uFace.x + .5), uBlink), eyes(p, int(uFace.y + .5), uBlink), smoothstep(0., 1., uFace.z));
    float aa = fwidth(p.y) * .8 + .006, on = (1. - smoothstep(-aa, aa, d)) * uFaceOn;
    vec2 dot_ = fract(uv * 21.) - .5; float grid = 1. - .42 * smoothstep(.20, .5, length(dot_)) * (1. - smoothstep(.12, .45, fwidth(uv.x) * 21.));
    c += vec3(.80,.90,1.) * (on * 2.5 * grid + exp(-max(d, 0.) * 5.) * .055 * uFaceOn);
  }
  c = mix(c, uFog, uFogAmt);
  o = vec4(c * uFade, 1.);
}`;

/** The character. Pose with `pose()`, give it a mood with `mood()`, place it with `root`. */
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
      uFace: { value: new THREE.Vector3() },
      uLook: { value: new THREE.Vector2() },
      uBlink: { value: 1 },
      uFaceOn: { value: 1 },
      uLamp: { value: 1 },
      uFade: { value: 1 },
    });
    this.u = mat.uniforms;
    this.mesh = new THREE.Mesh(geometry, mat);
    this.mesh.frustumCulled = false;
    this.root.add(this.mesh);
  }

  /** Blends between keyed poses, then adds `extra` rotations in degrees. */
  pose(track: readonly PoseKey[], t: number, extra?: Record<string, [number, number, number]>, cycle?: { a: string; b: string; k: number; w: number }) {
    let i = 1;
    while (i < track.length - 1 && (track[i][0] as number) < t) i++;
    const a = track[i - 1], b = track[i];
    const k = Math.min(1, Math.max(0, (t - (a[0] as number)) / ((b[0] as number) - (a[0] as number))));
    const e = ease[(b[2] as EaseName) ?? "inOut"](k);
    const A = this.lib[a[1] as string], B = this.lib[b[1] as string];
    const { bones, parent } = this.rig;
    for (let j = 0; j < bones.length; j++) {
      const q = this.q[j].slerpQuaternions(A[j], B[j], e);
      // a loop that keeps its own time, such as a run, laid over the keys
      if (cycle) q.slerp(this.tmp.slerpQuaternions(this.lib[cycle.a][j], this.lib[cycle.b][j], cycle.k), cycle.w);
      const x = extra?.[bones[j]];
      if (x) q.multiply(this.tmp.setFromEuler(this.eul.set((x[0] * Math.PI) / 180, (x[1] * Math.PI) / 180, (x[2] * Math.PI) / 180, "ZYX")));
      this.m.compose(this.offset[j], q, this.one);
      if (parent[j] < 0) this.world[j].copy(this.m);
      else this.world[j].multiplyMatrices(this.world[parent[j]], this.m);
    }
    const y = (n: string) => this.world[this.index[n]].elements[13] - this.rig.pivot[this.index[n]][1];
    this.lift = Math.min(y("footL"), y("footR"));
  }

  /**
   * Which expression the visor shows. Keys are [time, expression]; one melts
   * into the next. `x` and `y` turn the eyes, which always get there before the
   * head does.
   */
  mood(track: readonly (readonly number[])[], t: number, time: number, x = 0, y = 0) {
    let i = 0;
    while (i < track.length - 1 && track[i + 1][0] <= t) i++;
    const was = track[Math.max(0, i - 1)][1];
    this.u.uFace.value.set(was, track[i][1], Math.min(1, Math.max(0, (t - track[i][0]) / 0.28)));
    this.u.uLook.value.set(x, y);
    // two uneven clocks, so the blinks never fall into a rhythm
    const shut = (every: number, at: number) => Math.exp(-(((((time + at) % every) - 0.12) / 0.055) ** 2));
    this.u.uBlink.value = 1 - 0.96 * Math.min(1, shut(4.7, 0) + shut(7.9, 3.1) + shut(7.9, 2.86));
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
