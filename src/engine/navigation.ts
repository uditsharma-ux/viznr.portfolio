import { engine, ORDER } from "./engine";
import { clamp, ease } from "./math";

/**
 * Page changes. A curtain in the destination's own colour rises over the old
 * page, the route swaps underneath it, and it leaves upward. The curtain has a
 * curved leading edge that flattens as it slows. History entries remember their
 * scroll position, so Back returns to the same frame.
 */
type Push = (href: string) => void;
let push: Push = () => {};
let busy = false;
let index = 0;
let restore: number | null = null;
let curtain: SVGPathElement | null = null;
let layer: SVGSVGElement | null = null;
let arrived: (() => void) | null = null;

const key = (i: number) => `vz:scroll:${i}`;
const colour = (path: string) => {
  if (path.startsWith("/contact")) return "#04050a";
  if (path.startsWith("/about")) return "#04050a";
  const m = path.match(/^\/projects\/([\w-]+)/);
  if (m) return document.documentElement.dataset[`bg${m[1]}`] ?? "#121416";
  return "#f0f1fa";
};

function draw(edge: number, bow: number, up: boolean) {
  const { w, h } = engine.size;
  const y = edge * h;
  const b = bow * h;
  curtain?.setAttribute(
    "d",
    up ? `M0 ${h + 2}V${y}Q${w / 2} ${y - b} ${w} ${y}V${h + 2}Z` : `M0 0V${y}Q${w / 2} ${y - b} ${w} ${y}V0Z`,
  );
}

function animate(seconds: number, fn: (t: number) => void) {
  return new Promise<void>((done) => {
    let t = 0;
    const off = engine.add((f) => {
      t = clamp(t + f.dt / seconds);
      fn(t);
      if (t >= 1) {
        off();
        done();
      }
    }, ORDER.page);
  });
}

export function setupNavigation(fn: Push, svg: SVGSVGElement) {
  push = fn;
  layer = svg;
  curtain = svg.querySelector("path");
  index = Number(history.state?.vz ?? 0);
  const saved = sessionStorage.getItem(key(index));
  if (history.state?.vz !== undefined && saved && !location.hash) restore = Number(saved);
  mark();
  const onPop = (e: PopStateEvent) => {
    save();
    index = Number(e.state?.vz ?? 0);
    restore = Number(sessionStorage.getItem(key(index)) ?? 0);
  };
  const save = () => sessionStorage.setItem(key(index), String(Math.round(engine.scroll.y)));
  addEventListener("popstate", onPop);
  addEventListener("pagehide", save);
  return () => {
    removeEventListener("popstate", onPop);
    removeEventListener("pagehide", save);
  };
}

const mark = () => history.replaceState({ ...history.state, vz: index }, "");

/** Called after React has committed a new route. */
export function routeCommitted() {
  mark();
  arrived?.();
  arrived = null;
}

/** Where the new page should start: a remembered position, a hash, or the top. */
export function initialScroll() {
  if (restore !== null) {
    const y = restore;
    restore = null;
    return y;
  }
  if (location.hash) {
    const el = document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (el) return el.getBoundingClientRect().top + scrollY;
  }
  return 0;
}

export async function navigate(href: string) {
  const url = new URL(href, location.href);
  if (busy) return;
  if (url.pathname === location.pathname) {
    if (url.hash) {
      history.replaceState(history.state, "", url.hash);
      engine.scrollTo(url.hash);
    } else engine.scrollTo(0);
    engine.emit("menu", false);
    return;
  }
  busy = true;
  engine.emit("menu", false);
  engine.emit("leave", url.pathname);
  sessionStorage.setItem(key(index), String(Math.round(engine.scroll.y)));
  const go = async () => {
    const wait = new Promise<void>((r) => (arrived = r));
    index++;
    push(url.pathname + url.search + url.hash);
    // Never strand someone behind the curtain if a route fails to load.
    await Promise.race([wait, new Promise((r) => setTimeout(r, 8000))]);
  };
  if (engine.prefs.reduced) {
    await go();
    busy = false;
    engine.emit("uncover");
    return;
  }
  engine.lock("route");
  layer!.style.visibility = "visible";
  curtain!.setAttribute("fill", colour(url.pathname));
  await animate(0.8, (t) => {
    const e = ease.inOut3(t);
    draw(1 - e * 1.001, Math.sin(Math.PI * Math.min(1, e * 1.02)) * 0.16, true);
  });
  await go();
  // Two settled frames so the first uncovered frame is already drawn.
  await animate(0.12, () => draw(0, 0, true));
  engine.unlock("route");
  engine.emit("uncover");
  await animate(0.85, (t) => {
    const e = ease.inOut3(t);
    draw(1 - e, Math.sin(Math.PI * e) * 0.16, false);
  });
  layer!.style.visibility = "hidden";
  busy = false;
}

export const navigating = () => busy;
