import * as THREE from "three";

export const COMMON = /* glsl */ `
#define PI 3.14159265359
#define sat(x) clamp(x, 0., 1.)
/* pow() with a negative base is undefined, and GPUs do differ about it. */
float sq(float x){ return x * x; }
vec3 sq(vec3 x){ return x * x; }
float hash11(float p){ p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); }
float hash12(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 hash22(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(.1031,.1030,.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
vec3 hash31(float p){ vec3 q = fract(vec3(p) * vec3(.1031,.1030,.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xxy + q.yzz) * q.zyx); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hash12(i), hash12(i+vec2(1,0)), f.x), mix(hash12(i+vec2(0,1)), hash12(i+vec2(1,1)), f.x), f.y); }
mat2 rot(float a){ float s = sin(a), c = cos(a); return mat2(c, s, -s, c); }
vec3 qrot(vec4 q, vec3 v){ return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
float luma(vec3 c){ return dot(c, vec3(.2126,.7152,.0722)); }
vec3 toLinear(vec3 c){ return mix(c / 12.92, pow((c + .055) / 1.055, vec3(2.4)), step(.04045, c)); }
vec3 toSRGB(vec3 c){ c = max(c, 0.); return mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)); }
/* A filmic curve that keeps saturated cobalt saturated. */
vec3 tonemap(vec3 x){
  float peak = max(max(x.r, x.g), max(x.b, 1e-4));
  float mapped = 1. - exp(-peak);
  vec3 hue = x / peak;
  vec3 a = hue * mapped;
  vec3 b = 1. - exp(-x);
  float white = sat((peak - 1.4) / 7.);
  return mix(mix(a, b, .45), vec3(mapped), white * white * .9);
}
vec3 spectrum(float t){
  return sat(vec3(1.5) - abs(4. * vec3(t) - vec3(1., 2., 3.)));
}
float roundedBox(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
`;

/** Studio lighting made of analytic soft boxes; no environment map is loaded. */
export const STUDIO = /* glsl */ `
float softbox(vec3 r, vec3 d, vec3 u, vec2 h, float s){
  float k = dot(r, d);
  if (k <= 0.02) return 0.;
  vec3 p = r / k;
  vec2 q = abs(vec2(dot(p, u), dot(p, cross(d, u)))) - h;
  vec2 e = 1. - smoothstep(vec2(-s), vec2(s), q);
  return e.x * e.y;
}
vec3 studio(vec3 r, float rough){
  float s = .035 + rough * .9;
  float gain = 1. / (1. + rough * 3.2);
  vec3 c = vec3(.010, .011, .014) + vec3(.030,.032,.040) * sat(r.y * .5 + .5);
  c += vec3(1.00,.985,.96) * 5.2 * gain * softbox(r, normalize(vec3(.15, 1., .45)), vec3(1.,0.,0.), vec2(.95,.16), s);
  c += vec3(.86,.92,1.0) * 3.4 * gain * softbox(r, normalize(vec3(-1., .35, .55)), normalize(vec3(.4,0.,.9)), vec2(.13,.95), s);
  c += vec3(1.0,.98,.96) * 2.6 * gain * softbox(r, normalize(vec3(1., .55, .35)), normalize(vec3(-.4,0.,.9)), vec2(.10,.70), s);
  c += vec3(.35,.42,1.0) * .7 * gain * softbox(r, normalize(vec3(.1, -1., .3)), vec3(1.,0.,0.), vec2(1.2,.5), s + .3);
  return c;
}
`;

export const FULLSCREEN_VS = /* glsl */ `
in vec3 position; out vec2 vUv;
void main(){ vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }
`;

type Opts = Omit<THREE.ShaderMaterialParameters, "vertexShader" | "fragmentShader" | "uniforms">;
export type Uniforms = Record<string, THREE.IUniform>;

export function material(vs: string, fs: string, uniforms: Uniforms = {}, opts: Opts = {}) {
  const head = "precision highp float;\nprecision highp int;\nprecision highp sampler2D;\n" + COMMON;
  const matrices = "uniform mat4 projectionMatrix, viewMatrix, modelMatrix, modelViewMatrix; uniform vec3 cameraPosition;\n";
  return new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3,
    vertexShader: head + matrices + vs,
    fragmentShader: head + "uniform mat4 viewMatrix; uniform vec3 cameraPosition;\n" + fs,
    uniforms,
    ...opts,
  });
}

/** Runs a fragment shader over a render target. */
export class Pass {
  private static geometry: THREE.BufferGeometry;
  private static camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  readonly scene = new THREE.Scene();
  readonly mat: THREE.RawShaderMaterial;
  readonly u: Uniforms;
  constructor(fs: string, uniforms: Uniforms = {}, opts: Opts = {}) {
    if (!Pass.geometry) {
      Pass.geometry = new THREE.BufferGeometry();
      Pass.geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    }
    this.mat = material(FULLSCREEN_VS, fs, uniforms, { depthTest: false, depthWrite: false, ...opts });
    this.u = this.mat.uniforms;
    const m = new THREE.Mesh(Pass.geometry, this.mat);
    m.frustumCulled = false;
    this.scene.add(m);
  }
  render(r: THREE.WebGLRenderer, target: THREE.WebGLRenderTarget | null) {
    r.setRenderTarget(target);
    r.render(this.scene, Pass.camera);
  }
  dispose() {
    this.mat.dispose();
  }
}

export function target(w: number, h: number, opts: THREE.RenderTargetOptions = {}) {
  return new THREE.WebGLRenderTarget(Math.max(1, Math.round(w)), Math.max(1, Math.round(h)), {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    type: THREE.HalfFloatType,
    depthBuffer: false,
    generateMipmaps: false,
    ...opts,
  });
}
