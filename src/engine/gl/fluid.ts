import * as THREE from "three";
import { engine, type Frame } from "../engine";
import { Pass, target } from "./glsl";

/**
 * Pointer wake. A small velocity field that is dragged along by itself and by a
 * curl of noise, so strokes curl and dissolve like liquid instead of fading in
 * place. The final pass uses it to bend everything drawn in WebGL.
 */
export class Fluid {
  private a = target(1, 1);
  private b = target(1, 1);
  private from = new THREE.Vector2(-1, -1);
  private to = new THREE.Vector2(-1, -1);
  private pass = new Pass(
    /* glsl */ `
    in vec2 vUv; out vec4 o;
    uniform sampler2D uPrev; uniform vec2 uFrom, uTo, uVel, uTexel; uniform float uAspect, uRadius, uDt, uTime, uOn;
    void main(){
      vec4 c = texture(uPrev, vUv);
      // curl noise keeps the wake alive after the pointer has gone
      vec2 np = vUv * vec2(uAspect, 1.) * 5.; float e = .08;
      float n0 = noise(np + uTime * .22);
      vec2 curl = vec2(noise(np + vec2(0, e) + uTime * .22) - n0, n0 - noise(np + vec2(e, 0) + uTime * .22)) / e;
      vec2 back = vUv - (c.xy * .55 + curl * .0009 * c.z / max(uDt, .008) * uDt * 60. * .016) * uDt * vec2(1. / uAspect, 1.) * 1.6;
      vec4 p = texture(uPrev, back);
      vec4 blur = texture(uPrev, back + vec2(uTexel.x, 0)) + texture(uPrev, back - vec2(uTexel.x, 0)) + texture(uPrev, back + vec2(0, uTexel.y)) + texture(uPrev, back - vec2(0, uTexel.y));
      p = mix(p, blur * .25, .22);
      p.xy *= exp(-uDt * 1.15); p.z *= exp(-uDt * .85);
      vec2 s = vec2(uAspect, 1.);
      vec2 pa = (vUv - uFrom) * s, ba = (uTo - uFrom) * s;
      float h = sat(dot(pa, ba) / max(dot(ba, ba), 1e-8));
      float d = length(pa - ba * h);
      float k = exp(-pow(d / uRadius, 2.) * 2.4) * uOn;
      p.xy = mix(p.xy, uVel, k * .85);
      p.z = mix(p.z, 1., k * sat(length(uVel) * 1.6));
      o = p;
    }`,
    { uPrev: { value: null }, uFrom: { value: this.from }, uTo: { value: this.to }, uVel: { value: new THREE.Vector2() }, uTexel: { value: new THREE.Vector2() }, uAspect: { value: 1 }, uRadius: { value: 0.06 }, uDt: { value: 0.016 }, uTime: { value: 0 }, uOn: { value: 0 } },
  );

  get texture() {
    return this.a.texture;
  }

  resize(w: number, h: number) {
    const k = 6;
    this.a.setSize(Math.ceil(w / k), Math.ceil(h / k));
    this.b.setSize(Math.ceil(w / k), Math.ceil(h / k));
    this.pass.u.uTexel.value.set(k / w, k / h);
    this.pass.u.uAspect.value = w / h;
    this.pass.u.uRadius.value = Math.min(0.085, 62 / h);
  }

  update(r: THREE.WebGLRenderer, f: Frame) {
    const p = engine.pointer;
    const { w, h } = engine.size;
    const u = this.pass.u;
    this.from.copy(this.to);
    this.to.set(p.x / w, 1 - p.y / h);
    const jumped = this.from.distanceTo(this.to) > 0.5;
    if (jumped) this.from.copy(this.to);
    u.uVel.value.set(p.vx / h, -p.vy / h).clampLength(0, 2.4);
    u.uOn.value = p.active && !jumped && p.fine ? 1 : 0;
    u.uDt.value = f.dt;
    u.uTime.value = f.time;
    u.uPrev.value = this.a.texture;
    this.pass.render(r, this.b);
    [this.a, this.b] = [this.b, this.a];
  }

  dispose() {
    this.a.dispose();
    this.b.dispose();
    this.pass.dispose();
  }
}
