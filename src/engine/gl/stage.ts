import * as THREE from "three";
import { engine, ORDER, type Frame } from "../engine";
import { damp } from "../math";
import { Fluid } from "./fluid";
import { Pass, target } from "./glsl";

// Shaders on this site do their own colour maths, so colours stay as written.
THREE.ColorManagement.enabled = false;

export type Tier = "high" | "medium" | "low";

/** Anything that lives on the canvas. */
export interface Actor {
  /** Move things. Called every frame, before any drawing. */
  update?(f: Frame): void;
  /** Draw private render targets. */
  prerender?(r: THREE.WebGLRenderer, f: Frame): void;
  resize?(): void;
  dispose?(): void;
}

/**
 * One fixed canvas behind the document, alive across routes.
 *
 * `scene` is measured in CSS pixels: the origin is the middle of the viewport,
 * y points up and one unit at z = 0 is one pixel, so meshes line up with DOM
 * boxes while still being able to turn and bend in perspective.
 */
export class Stage {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(50, 1, 10, 6000);
  readonly fluid = new Fluid();
  readonly background = new THREE.Color(0xf0f1fa);
  readonly tier: Tier;
  readonly software: boolean;
  dpr = 1;
  private scale = 1;
  private composite: THREE.WebGLRenderTarget;
  private actors: Actor[] = [];
  private slow = 0;
  private fast = 0;
  private avg = 1 / 60;
  private samples: number;
  /** 0..1, how strongly the pointer wake bends the picture. */
  wake = 1;
  private final = new Pass(
    /* glsl */ `
    in vec2 vUv; out vec4 o;
    uniform sampler2D uScene, uFluid; uniform float uWake, uTime; uniform vec2 uRes;
    void main(){
      vec4 f = texture(uFluid, vUv);
      vec2 v = f.xy * f.z * uWake;
      float m = length(v);
      vec3 c;
      if (m < .004) c = texture(uScene, vUv).rgb;
      else {
        vec2 off = -v * .075;
        float j = hash12(gl_FragCoord.xy + fract(uTime) * 61.) - .5;
        vec3 acc = vec3(0.), w = vec3(0.);
        for (int i = 0; i < 9; i++) {
          float t = (float(i) + .5 + j * .9) / 9.;
          vec3 s = spectrum(t) + .02;
          acc += texture(uScene, vUv + off * (.45 + t * .9)).rgb * s; w += s;
        }
        c = acc / w;
        // thin film on the crest of the wake
        float film = smoothstep(.02, .5, m) * smoothstep(1.6, .3, m);
        c += (spectrum(fract(m * 1.4 + f.z * .8)) - .5) * .045 * film;
      }
      c += (hash12(gl_FragCoord.xy + fract(uTime) * 113.) - .5) / 255.;
      o = vec4(c, 1.);
    }`,
    { uScene: { value: null }, uFluid: { value: null }, uWake: { value: 1 }, uTime: { value: 0 }, uRes: { value: new THREE.Vector2() } },
  );

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, stencil: false, depth: false, powerPreference: "high-performance" });
    const r = this.renderer;
    r.autoClear = false;
    r.outputColorSpace = THREE.LinearSRGBColorSpace; // every shader writes its own encoding
    r.toneMapping = THREE.NoToneMapping;
    r.setClearColor(0x000000, 1);
    const gl = r.getContext();
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    const name = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "";
    this.software = /swiftshader|llvmpipe|software|basic render/i.test(name);
    this.tier = this.pickTier();
    this.samples = this.tier === "low" ? 2 : 4;
    this.composite = target(1, 1, { type: THREE.UnsignedByteType, depthBuffer: true, samples: this.samples });
    engine.onResize(this.resize);
    engine.add(this.tick, ORDER.render);
    canvas.addEventListener("webglcontextlost", (e) => {
      e.preventDefault(); // without this the browser never offers it back
      this.lost = true;
      this.wait();
    });
    canvas.addEventListener("webglcontextrestored", () => {
      this.lost = false;
      clearTimeout(this.patience);
      this.resize();
    });
  }

  /** Phones take the graphics context from pages in the background. */
  private lost = false;
  private patience = 0;
  private wait() {
    clearTimeout(this.patience);
    this.patience = window.setTimeout(() => {
      if (!this.lost) return;
      if (document.hidden) return this.wait();
      // It is not coming back: start again once, and after that do without.
      const before = sessionStorage.getItem(GAVE_UP);
      sessionStorage.setItem(GAVE_UP, before ? "still" : "once");
      location.reload();
    }, 5000);
  }

  private pickTier(): Tier {
    const forced = new URLSearchParams(location.search).get("q");
    if (forced === "high" || forced === "medium" || forced === "low") return forced;
    if (this.software) return "low";
    const cores = navigator.hardwareConcurrency || 4;
    const coarse = matchMedia("(pointer: coarse)").matches;
    if (coarse || engine.size.mobile) return cores >= 6 ? "medium" : "low";
    return cores >= 6 ? "high" : "medium";
  }

  resize = () => {
    const { w, h } = engine.size;
    const forced = Number(new URLSearchParams(location.search).get("dpr"));
    const cap = this.tier === "high" ? 1.75 : this.tier === "medium" ? 1.5 : 1;
    this.dpr = forced || Math.min(devicePixelRatio || 1, cap) * this.scale;
    this.renderer.setPixelRatio(this.dpr);
    this.renderer.setSize(w, h, false);
    this.composite.setSize(Math.round(w * this.dpr), Math.round(h * this.dpr));
    this.fluid.resize(w, h);
    // A long lens: perspective on bent planes without distorting flat ones.
    const dist = Math.max(w, h) * 1.15;
    this.camera.fov = (2 * Math.atan(h / 2 / dist) * 180) / Math.PI;
    this.camera.aspect = w / h;
    this.camera.near = dist * 0.05;
    this.camera.far = dist * 6;
    this.camera.position.set(0, 0, dist);
    this.camera.updateProjectionMatrix();
    this.final.u.uRes.value.set(w, h);
    for (const a of this.actors) a.resize?.();
  };

  add(a: Actor) {
    this.actors.push(a);
    a.resize?.();
    return () => {
      this.actors = this.actors.filter((x) => x !== a);
      a.dispose?.();
    };
  }

  private adapt(dt: number) {
    if (engine.qa) return;
    this.avg = damp(this.avg, dt, 1.2, dt);
    this.slow = this.avg > 1 / 44 ? this.slow + dt : 0;
    this.fast = this.avg < 1 / 57 ? this.fast + dt : 0;
    if (this.slow > 1.6 && this.scale > 0.5) {
      this.scale = Math.max(0.5, this.scale - 0.14);
      this.slow = 0;
      this.resize();
    } else if (this.fast > 9 && this.scale < 1) {
      this.scale = Math.min(1, this.scale + 0.1);
      this.fast = 0;
      this.resize();
    }
  }

  private tick = (f: Frame) => {
    const r = this.renderer;
    this.adapt(f.dt);
    for (const a of this.actors) a.update?.(f);
    if (engine.dry || engine.covered || this.lost) return;
    this.fluid.update(r, f);
    for (const a of this.actors) a.prerender?.(r, f);
    r.setRenderTarget(this.composite);
    r.setClearColor(this.background, 1);
    r.clear(true, true, false);
    r.render(this.scene, this.camera);
    const u = this.final.u;
    u.uScene.value = this.composite.texture;
    u.uFluid.value = this.fluid.texture;
    u.uWake.value = this.wake;
    u.uTime.value = f.time;
    this.final.render(r, null);
  };

  /** Compiles shaders without blocking, so the first scroll does not hitch. */
  async compile(scene: THREE.Object3D, camera: THREE.Camera) {
    try {
      await this.renderer.compileAsync(scene, camera);
    } catch {
      /* compiled on first use instead */
    }
  }

  get measured() {
    return { fps: 1 / this.avg, dpr: this.dpr, tier: this.tier };
  }
}

const GAVE_UP = "vizrn:context";

export let stage: Stage | null = null;

export function createStage(canvas: HTMLCanvasElement) {
  if (stage) return stage;
  try {
    const probe = document.createElement("canvas").getContext("webgl2");
    if (!probe || new URLSearchParams(location.search).has("nowebgl") || sessionStorage.getItem(GAVE_UP) === "still") return null;
    probe.getExtension("WEBGL_lose_context")?.loseContext();
    stage = new Stage(canvas);
  } catch {
    stage = null;
  }
  return stage;
}
