import * as THREE from "three";
import { engine } from "../../engine";
import { material, type Uniforms } from "../glsl";
import type { Actor, Stage } from "../stage";

const VS = /* glsl */ `
in vec2 position, aDir; in float aLen; uniform mat3 uFlow; uniform vec2 uView; uniform float uUnit, uHalf; out float vLen, vSide;
void main(){
  vSide = dot(aDir, aDir) > 0. ? sign(float(gl_VertexID % 2) - .5) : 0.; vLen = aLen * uUnit;
  vec2 css = (uFlow * vec3(position * uUnit + aDir * vSide * uHalf, 1.)).xy;
  gl_Position = vec4(css.x / uView.x * 2. - 1., 1. - css.y / uView.y * 2., 0., 1.);
}`;
const FS = /* glsl */ `
in float vLen, vSide; out vec4 o; uniform float uHead, uTotal, uHalf; uniform vec3 uA, uB;
void main(){
  float over = max(vLen - uHead + uHalf, 0.) / uHalf;
  float d = length(vec2(over, vSide)); float aa = fwidth(vSide) * 1.1 + .001;
  float a = 1. - smoothstep(1. - aa, 1., d);
  if (a < .004) discard;
  vec3 c = mix(uA, uB, smoothstep(.05, .75, vLen / uTotal));
  // a satin roll: the edge turned from the light is a shade deeper
  c *= 1. + .07 * vSide + .03 * sin(vLen * .004);
  o = vec4(c, a);
}`;

/** A flat band that draws itself along a path. Units are hundredths of the window width. */
export class Ribbon implements Actor {
  readonly mesh: THREE.Mesh;
  readonly flow = new THREE.Matrix3();
  /** 0..1 of the path already drawn. */
  head = 0;
  visible = false;
  private u: Uniforms;
  private total: number;

  constructor(private stage: Stage, path: number[][], private width: number, colours: [number[], number[]]) {
    const curve = new THREE.CatmullRomCurve3(path.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, "centripetal");
    const n = path.length * 22;
    const pts = curve.getPoints(n);
    const position: number[] = [];
    const dir: number[] = [];
    const len: number[] = [];
    const index: number[] = [];
    let run = 0;
    pts.forEach((p, i) => {
      if (i) run += p.distanceTo(pts[i - 1]);
      const a = pts[Math.max(0, i - 1)];
      const b = pts[Math.min(n, i + 1)];
      const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const nx = -(b.y - a.y) / l;
      const ny = (b.x - a.x) / l;
      for (let k = 0; k < 2; k++) {
        position.push(p.x, p.y);
        dir.push(nx, ny);
        len.push(run);
      }
      if (i) index.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2);
    });
    this.total = run;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(position), 2));
    g.setAttribute("aDir", new THREE.BufferAttribute(new Float32Array(dir), 2));
    g.setAttribute("aLen", new THREE.BufferAttribute(new Float32Array(len), 1));
    g.setIndex(index);
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
    this.u = {
      uFlow: { value: this.flow }, uView: { value: new THREE.Vector2() }, uUnit: { value: 1 }, uHalf: { value: 1 }, uHead: { value: 0 }, uTotal: { value: 1 },
      uA: { value: new THREE.Vector3(...colours[0]) }, uB: { value: new THREE.Vector3(...colours[1]) },
    };
    this.mesh = new THREE.Mesh(g, material(VS, FS, this.u, { transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -5;
    stage.scene.add(this.mesh);
  }

  resize() {
    const unit = engine.size.w / 100;
    this.u.uView.value.set(engine.size.w, engine.size.h);
    this.u.uUnit.value = unit;
    this.u.uHalf.value = (this.width * unit) / 2;
    this.u.uTotal.value = this.total * unit;
  }

  update() {
    this.mesh.visible = this.visible && this.head > 0.001;
    this.u.uHead.value = this.head * (this.u.uTotal.value + this.u.uHalf.value);
  }

  dispose() {
    this.stage.scene.remove(this.mesh);
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}
