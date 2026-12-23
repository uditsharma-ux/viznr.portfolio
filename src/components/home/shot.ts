import * as THREE from "three";
import { engine, ORDER, type Frame } from "@/engine/engine";
import type { Journey } from "@/engine/gl/scenes/journey";
import type { Ribbon } from "@/engine/gl/scenes/ribbon";
import { ease, lerp, range, sample } from "@/engine/math";
import { sound } from "@/engine/sound";
import { overrideTone } from "@/engine/tone";
import T from "@/motion/motion-timeline.json";

const $ = <E extends HTMLElement>(s: string) => document.querySelector<E>(s)!;
type Track = readonly (readonly (number | string)[])[];
const RAD = Math.PI / 180;

/**
 * Drives the document's half of the long shot: the page that is flown into,
 * the words that spread past the camera, the closing title and its button.
 */
export function directShot(journey: Journey | null, ribbon: Ribbon | null) {
  const goal = $("[data-goal]");
  const flow = $("[data-goal-flow]");
  const tablet = $("[data-goal-tablet]");
  const lines = $("[data-lines]");
  const linesIn = lines.querySelector<HTMLElement>(".lines__in")!;
  const rows = [...linesIn.querySelectorAll<HTMLElement>("p")].map((p) => [...p.querySelectorAll<HTMLElement>("span")]);
  const end = $("[data-end]");
  const title = end.querySelector<HTMLElement>(".end__title")!;
  const letters = [...title.querySelectorAll<HTMLElement>(".ch")];
  const sub = $("[data-end-sub]");
  const crosses = [...end.querySelectorAll<HTMLElement>(".cross")];
  const link = end.querySelector<HTMLElement>(".end__link")!;
  const more = $<HTMLButtonElement>("[data-more]");
  const foot = $(".foot");

  let top = 0;
  let footTop = 0;
  const tab = { x: 0, y: 0, w: 1, h: 1 };
  let deltas: number[][] = [];
  const measure = () => {
    top = goal.getBoundingClientRect().top + scrollY;
    footTop = foot.getBoundingClientRect().top + scrollY;
    Object.assign(tab, { x: tablet.offsetLeft, y: tablet.offsetTop, w: tablet.offsetWidth, h: tablet.offsetHeight });
    const span = engine.size.w * (engine.size.mobile ? 1.02 : 0.915);
    deltas = rows.map((ws) => {
      const widths = ws.map((w) => w.offsetWidth);
      const gap = (span - widths.reduce((a, b) => a + b, 0)) / Math.max(1, ws.length - 1);
      let x = (engine.size.w - span) / 2;
      return ws.map((w, i) => {
        const d = x - w.offsetLeft;
        x += widths[i] + gap;
        return d;
      });
    });
  };
  const offSize = engine.onResize(measure);

  const m = new THREE.Matrix3();
  let shown = "";
  const vis = (el: HTMLElement, on: boolean) => {
    const v = on ? "visible" : "hidden";
    if (el.style.visibility !== v) el.style.visibility = v;
  };

  const update = (_: Frame) => {
    const { w, h, mobile } = engine.size;
    const s = (engine.scroll.y - top) / h;
    if (journey) journey.s = s;
    if (s < -1.2) {
      if (ribbon) ribbon.visible = false;
      return;
    }

    // The page glides to a stop with the tablet in the middle, then we fly in.
    const cx = tab.x + tab.w / 2;
    const cy = tab.y + tab.h / 2;
    const rest = cy - h * (mobile ? 0.5 : 0.545);
    const k = 0.09 * h;
    const soft = rest - k * Math.log(1 + Math.exp((rest - s * h) / k));
    const y = Math.max(0, soft) + range(s, 0.9, 2.18) * h * 0.035;
    const p = sample(T.tablet.zoom as Track, s);
    const turn = sample(T.tablet.turn as Track, s) * (mobile ? 0.55 : 1) * RAD;
    const c = Math.cos(turn);
    const sn = Math.sin(turn);
    const iw = tab.w * 0.924;
    const ih = tab.h * 0.9;
    const fill = Math.max((w * Math.abs(c) + h * Math.abs(sn)) / iw, (w * Math.abs(sn) + h * Math.abs(c)) / ih) * 1.12;
    const scale = Math.exp(Math.log(fill) * p);
    const q = p * p * (3 - 2 * p);
    const vx = lerp(cx, w / 2, q);
    const vy = lerp(cy - y, h / 2, q);
    // x' = v + S R (x - centre)
    const a = scale * c;
    const b = scale * sn;
    const tx = vx - a * cx + b * cy;
    const ty = vy - b * cx - a * cy;
    const pin = Math.max(0, -s * h);
    m.set(a, -b, tx, b, a, ty + pin, 0, 0, 1);
    flow.style.transform = `matrix(${a.toFixed(5)},${b.toFixed(5)},${(-b).toFixed(5)},${a.toFixed(5)},${tx.toFixed(2)},${ty.toFixed(2)})`;
    vis(flow, p < 0.995);
    if (journey) {
      journey.zoom = p;
      journey.flow.copy(m);
      Object.assign(journey.tablet, tab);
    }
    if (ribbon) {
      ribbon.visible = p < 0.99;
      ribbon.head = range(s, -0.42, 0.62) ** 0.9;
      ribbon.flow.copy(m);
    }

    // Words: appear together, drift to the edges, then rush past.
    const alpha = sample(T.lines.opacity as Track, s);
    vis(lines, alpha > 0.002);
    if (alpha > 0.002) {
      const spread = sample(T.lines.spread as Track, s);
      const grow = sample(T.lines.scale as Track, s);
      lines.style.opacity = alpha.toFixed(3);
      linesIn.style.transform = `translate3d(0,-50%,0) scale(${grow.toFixed(4)})`;
      rows.forEach((ws, i) => {
        const lead = i === 1 ? 0 : i === 0 ? 0.14 : 0.06;
        const t = ease.inOut(range(spread, lead, lead + 0.84));
        ws.forEach((el, j) => (el.style.transform = `translate3d(${(deltas[i][j] * t).toFixed(2)}px,0,0)`));
      });
    }

    // Closing title: letters rise through their line, and leave the same way.
    const F = T.finale;
    const inn = sample(F.title as Track, s);
    const out = sample(F.titleOut as Track, s);
    vis(title, inn > 0);
    vis(sub, inn > 0);
    link.style.pointerEvents = inn > 0.5 ? "auto" : "none";
    link.tabIndex = inn > 0.5 ? 0 : -1;
    if (inn > 0) {
      const n = letters.length;
      letters.forEach((el, i) => {
        const at = (i / n) * 0.42 + ((i * 7) % 5) * 0.05;
        const r = ease.out3(range(inn, at, at + 0.36));
        const o = ease.in2(range(out, ((i * 5) % n) / n * 0.55, ((i * 5) % n) / n * 0.55 + 0.4));
        el.style.transform = `translate3d(0,${((1 - r) * 112 - o * 112).toFixed(2)}%,0)`;
      });
      sub.style.opacity = String(range(inn, 0.55, 0.95));
      crosses.forEach((el, i) => {
        const r = ease.out3(range(inn, 0.2 + i * 0.07, 0.6 + i * 0.07));
        el.style.transform = `rotate(${((1 - r) * 180).toFixed(1)}deg) scale(${r.toFixed(3)})`;
      });
    } else crosses.forEach((el) => (el.style.transform = "scale(0)"));

    const pill = sample(F.button as Track, s);
    vis(more, pill > 0.01);
    more.style.transform = `translate3d(0,${((1 - pill) * 160).toFixed(1)}%,0)`;

    const scene = s < 2.6 ? "page" : s < 14.8 ? "void" : s < 35.6 ? "tunnel" : s < 44.4 ? "corridor" : s < 48.6 ? "finale" : "page";
    if (scene !== shown) {
      if (scene === "finale" && shown === "corridor") sound.glass();
      shown = scene;
      sound.setScene(scene);
    }
  };

  const go = () => engine.scrollTo(top + 46.75 * engine.size.h, 2.6);
  more.addEventListener("click", go);
  const tone = overrideTone(() => {
    if (!journey) return null;
    const line = engine.size.mobile ? 34 : 72;
    if (engine.scroll.y + line >= footTop) return null;
    return journey.dark;
  });
  const off = engine.add(update, ORDER.dom + 1);
  return () => {
    off();
    offSize();
    tone();
    more.removeEventListener("click", go);
  };
}
