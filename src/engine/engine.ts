import gsap from "gsap";
import Lenis from "lenis";
import { clamp, damp } from "./math";

export type Frame = { time: number; dt: number };
type Updater = (f: Frame) => void;

/** Update order inside the one frame loop. */
export const ORDER = { page: 0, dom: 10, scenes: 20, render: 100 } as const;

/**
 * The single source of truth for time, scroll, pointer and viewport.
 *
 * Everything that moves subscribes here. There is exactly one
 * requestAnimationFrame on the site; Lenis and GSAP are both stepped from it.
 */
class Engine {
  readonly size = { w: 1, h: 1, lvh: 1, mobile: false };
  readonly scroll = { y: 0, max: 1, v: 0, vSmooth: 0, dir: 1, progress: 0 };
  /** x/y in CSS pixels, nx/ny in -1..1 with y up, v in pixels per second. */
  readonly pointer = { x: -1e4, y: -1e4, nx: 0, ny: 0, sx: 0, sy: 0, vx: 0, vy: 0, active: false, fine: true, still: 0 };
  readonly prefs = { reduced: false, staticMode: false };
  time = 0;
  frame = 0;
  lenis: Lenis | null = null;
  started = false;
  qa = false;
  /** QA only: advance everything without drawing. */
  dry = false;
  /** Set while the loader hides everything: nothing is drawn that cannot be seen. */
  covered = false;

  private updaters: { fn: Updater; order: number }[] = [];
  private resizers = new Set<() => void>();
  private listeners = new Map<string, Set<(detail?: unknown) => void>>();
  private raf = 0;
  private last = 0;
  private lastY = 0;
  private lastPointer = { x: 0, y: 0 };
  private locks = new Set<string>();
  private visible = true;

  start() {
    if (this.started) return;
    this.started = true;
    const params = new URLSearchParams(location.search);
    this.qa = params.has("qa");
    this.prefs.reduced = matchMedia("(prefers-reduced-motion: reduce)").matches || params.has("reduced");
    this.pointer.fine = matchMedia("(pointer: fine)").matches;
    history.scrollRestoration = "manual";

    // GSAP is stepped by hand so there is never a second loop.
    gsap.ticker.remove(gsap.updateRoot);

    this.lenis = new Lenis({
      autoRaf: false,
      lerp: 0.092,
      wheelMultiplier: 1,
      smoothWheel: !this.prefs.reduced,
      syncTouch: false,
      prevent: (node) => node.closest?.("[data-native-scroll]") != null,
    });

    addEventListener("resize", this.measure, { passive: true });
    addEventListener("pointermove", this.onPointer, { passive: true });
    addEventListener("pointerdown", this.onPointer, { passive: true });
    document.addEventListener("pointerleave", () => (this.pointer.active = false));
    document.addEventListener("visibilitychange", () => {
      this.visible = !document.hidden;
      this.emit("visibility", this.visible);
      if (this.visible) this.wake();
      else cancelAnimationFrame(this.raf);
    });
    new ResizeObserver(this.measure).observe(document.body);
    this.measure();
    if (!this.qa) this.wake();
  }

  private wake() {
    if (this.qa) return;
    cancelAnimationFrame(this.raf);
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.loop);
  }

  private loop = (now: number) => {
    this.raf = requestAnimationFrame(this.loop);
    const dt = clamp((now - this.last) / 1000, 0.001, 0.05);
    this.last = now;
    this.step(dt);
  };

  /** Advances the whole site by `dt` seconds. Called by rAF, or by hand in QA mode. */
  step(dt: number) {
    this.time += dt;
    this.frame++;
    gsap.updateRoot(this.time);
    this.lenis?.raf(this.time * 1000);
    this.readScroll(dt);
    this.readPointer(dt);
    const f = { time: this.time, dt };
    for (const u of this.updaters.slice()) u.fn(f);
  }

  private readScroll(dt: number) {
    const s = this.scroll;
    const y = clamp(window.scrollY, 0, s.max);
    s.v = (y - this.lastY) / dt;
    if (Math.abs(s.v) > 20000) s.v = 0; // a jump, not a gesture
    if (Math.abs(y - this.lastY) > 0.5) s.dir = y > this.lastY ? 1 : -1;
    s.vSmooth = damp(s.vSmooth, s.v, 9, dt);
    s.y = this.lastY = y;
    s.progress = s.max > 0 ? y / s.max : 0;
  }

  private onPointer = (e: PointerEvent) => {
    const p = this.pointer;
    if (e.pointerType === "touch" && e.type === "pointermove") return;
    if (!p.active) {
      this.lastPointer.x = e.clientX;
      this.lastPointer.y = e.clientY;
    }
    p.active = true;
    p.x = e.clientX;
    p.y = e.clientY;
  };

  private readPointer(dt: number) {
    const p = this.pointer;
    if (!p.active) {
      p.vx = damp(p.vx, 0, 8, dt);
      p.vy = damp(p.vy, 0, 8, dt);
      p.still += dt;
      return;
    }
    const dx = p.x - this.lastPointer.x;
    const dy = p.y - this.lastPointer.y;
    p.still = Math.abs(dx) + Math.abs(dy) > 0.5 ? 0 : p.still + dt;
    p.vx = damp(p.vx, dx / dt, 18, dt);
    p.vy = damp(p.vy, dy / dt, 18, dt);
    this.lastPointer.x = p.x;
    this.lastPointer.y = p.y;
    p.nx = (p.x / this.size.w) * 2 - 1;
    p.ny = 1 - (p.y / this.size.h) * 2;
    p.sx = damp(p.sx, p.nx, 5, dt);
    p.sy = damp(p.sy, p.ny, 5, dt);
  }

  measure = () => {
    const w = document.documentElement.clientWidth;
    const h = window.innerHeight;
    const s = this.size;
    const changed = w !== s.w || h !== s.h;
    s.w = w;
    s.h = h;
    // Large viewport height: stable while a mobile address bar collapses.
    s.lvh = Math.max(h, document.getElementById("lvh")?.offsetHeight ?? h);
    s.mobile = w < 812;
    this.scroll.max = Math.max(0, document.documentElement.scrollHeight - h);
    if (changed) document.documentElement.style.setProperty("--vw", `${w / 100}px`);
    this.resizers.forEach((fn) => fn());
  };

  add(fn: Updater, order: number = ORDER.dom) {
    const u = { fn, order };
    this.updaters.push(u);
    this.updaters.sort((a, b) => a.order - b.order);
    return () => {
      this.updaters = this.updaters.filter((x) => x !== u);
    };
  }

  onResize(fn: () => void) {
    this.resizers.add(fn);
    fn();
    return () => void this.resizers.delete(fn);
  }

  on(name: string, fn: (detail?: unknown) => void) {
    if (!this.listeners.has(name)) this.listeners.set(name, new Set());
    this.listeners.get(name)!.add(fn);
    return () => void this.listeners.get(name)?.delete(fn);
  }

  emit(name: string, detail?: unknown) {
    this.listeners.get(name)?.forEach((fn) => fn(detail));
  }

  /** Scroll locks are named so that a menu closing cannot release a preloader. */
  lock(name: string) {
    this.locks.add(name);
    this.lenis?.stop();
    document.documentElement.classList.add("is-locked");
  }

  unlock(name: string) {
    this.locks.delete(name);
    if (this.locks.size) return;
    this.lenis?.start();
    document.documentElement.classList.remove("is-locked");
  }

  jump(y: number) {
    this.measure();
    const to = clamp(y, 0, this.scroll.max);
    this.lenis?.resize();
    this.lenis?.scrollTo(to, { immediate: true, force: true });
    window.scrollTo(0, to);
    this.lastY = this.scroll.y = to;
    this.scroll.v = this.scroll.vSmooth = 0;
  }

  scrollTo(target: number | HTMLElement | string, duration = 1.4) {
    if (this.prefs.reduced) {
      const y = typeof target === "number" ? target : ((typeof target === "string" ? document.querySelector(target) : target)?.getBoundingClientRect().top ?? 0) + scrollY;
      this.jump(y);
      return;
    }
    this.lenis?.scrollTo(target, { duration, easing: (t) => 1 - (1 - t) ** 4 });
  }
}

export const engine = new Engine();
if (typeof window !== "undefined") (window as unknown as { __viznr: Engine }).__viznr = engine;
