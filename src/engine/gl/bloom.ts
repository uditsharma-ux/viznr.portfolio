import * as THREE from "three";
import { Pass, target } from "./glsl";

/** Wide glow built from a chain of half-size copies. */
export class Bloom {
  private chain: THREE.WebGLRenderTarget[];
  private down = new Pass(
    /* glsl */ `in vec2 vUv; out vec4 o; uniform sampler2D uMap; uniform vec2 uPx; uniform float uKnee;
    // Alpha 0 marks flat print (the stickers), which must not glow.
    vec3 s(vec2 d){ vec4 t = texture(uMap, vUv + d * uPx); return min(t.rgb, vec3(40.)) * (uKnee > 0. ? sat(t.a) : 1.); }
    void main(){
      vec3 a = s(vec2(-1.,-1.)), b = s(vec2(1.,-1.)), c = s(vec2(-1.,1.)), d = s(vec2(1.,1.)), e = s(vec2(0.));
      // weight by brightness so one hot pixel cannot flicker
      vec3 r = vec3(0.); float w = 0.;
      vec3 l[5] = vec3[5](a, b, c, d, e);
      for (int i = 0; i < 5; i++) { float k = 1. / (1. + luma(l[i]) * uKnee); r += l[i] * k; w += k; }
      r /= w;
      if (uKnee > 0.) { float m = max(r.r, max(r.g, r.b)); r *= smoothstep(.35, 1.5, m); }
      o = vec4(r, 1.);
    }`,
    { uMap: { value: null }, uPx: { value: new THREE.Vector2() }, uKnee: { value: 1 } },
  );
  private up = new Pass(
    /* glsl */ `in vec2 vUv; out vec4 o; uniform sampler2D uMap; uniform vec2 uPx; uniform float uGain;
    void main(){
      vec3 r = texture(uMap, vUv).rgb * 4.;
      r += (texture(uMap, vUv + vec2(uPx.x, 0.)).rgb + texture(uMap, vUv - vec2(uPx.x, 0.)).rgb + texture(uMap, vUv + vec2(0., uPx.y)).rgb + texture(uMap, vUv - vec2(0., uPx.y)).rgb) * 2.;
      r += texture(uMap, vUv + uPx).rgb + texture(uMap, vUv - uPx).rgb + texture(uMap, vUv + vec2(uPx.x, -uPx.y)).rgb + texture(uMap, vUv + vec2(-uPx.x, uPx.y)).rgb;
      o = vec4(r / 16. * uGain, 1.);
    }`,
    { uMap: { value: null }, uPx: { value: new THREE.Vector2() }, uGain: { value: 1 } },
    { blending: THREE.AdditiveBlending, transparent: true },
  );

  constructor(levels: number) {
    this.chain = Array.from({ length: levels }, () => target(2, 2));
  }

  resize(w: number, h: number) {
    this.chain.forEach((t, i) => t.setSize(Math.max(2, Math.round(w / 2 ** (i + 1))), Math.max(2, Math.round(h / 2 ** (i + 1)))));
  }

  render(r: THREE.WebGLRenderer, source: THREE.WebGLRenderTarget) {
    let from = source;
    this.chain.forEach((t, i) => {
      this.down.u.uMap.value = from.texture;
      this.down.u.uPx.value.set(1 / from.width, 1 / from.height);
      this.down.u.uKnee.value = i === 0 ? 1 : 0;
      this.down.render(r, t);
      from = t;
    });
    for (let i = this.chain.length - 1; i > 0; i--) {
      const a = this.chain[i];
      this.up.u.uMap.value = a.texture;
      this.up.u.uPx.value.set(1 / a.width, 1 / a.height);
      this.up.u.uGain.value = 0.85;
      this.up.render(r, this.chain[i - 1]);
    }
  }

  get texture() {
    return this.chain[0].texture;
  }
  /** A small, already soft copy, used for streaks. */
  get soft() {
    return this.chain[Math.min(2, this.chain.length - 1)].texture;
  }

  dispose() {
    this.chain.forEach((t) => t.dispose());
    this.down.dispose();
    this.up.dispose();
  }
}
