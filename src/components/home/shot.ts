import * as THREE from "three";
import { engine, ORDER } from "@/engine/engine";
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
  // Three sentences, each cut into the pieces that rise and leave on their own.
  const says = [...lines.querySelectorAll<HTMLElement>(".say")].map((el) => {
    const chars = [...el.querySelectorAll<HTMLElement>(".ch")];
    return { el, rows: [...el.querySelectorAll<HTMLElement>(".ln")], bits: chars.length ? chars : [...el.querySelectorAll<HTMLElement>(".wd")] };
  });
  const end = $("[data-end]");
  const title = end.querySelector<HTMLElement>(".end__title")!;
  const letters = [...title.querySelectorAll<HTMLElement>(".ch")];
  const sub = $("[data-end-sub]");
  const link = end.querySelector<HTMLElement>(".end__link")!;
  const more = $<HTMLButtonElement>("[data-more]");
  const foot = $(".foot");

  let top = 0;
  let footTop = 0;
  const tab = { x: 0, y: 0, w: 1, h: 1 };
  const measure = () => {
    top = goal.getBoundingClientRect().top + scrollY;
    footTop = foot.getBoundingClientRect().top + scrollY;
    Object.assign(tab, { x: tablet.offsetLeft, y: tablet.offsetTop, w: tablet.offsetWidth, h: tablet.offsetHeight });
  };
  const offSize = engine.onResize(measure);

  const m = new THREE.Matrix3();
  let shown = "";
  let parked = false;
  const vis = (el: HTMLElement, on: boolean) => {
    const v = on ? "visible" : "hidden";
    if (el.style.visibility !== v) el.style.visibility = v;
  };

  const update = () => {
    const { w, h, mobile } = engine.size;
    const now = (engine.scroll.y - top) / h;
    if (journey) journey.s = now;
    // Out of sight above: put everything back to its first frame once, then rest.
    if (now < -1.2 && parked) return;
    parked = now < -1.2;
    const s = Math.max(now, -1.2);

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
      ribbon.visible = p < 0.99 && !parked;
      ribbon.head = range(s, -0.42, 0.62) ** 0.9;
      ribbon.flow.copy(m);
    }

    // One sentence at a time, on whichever side the figure has left free.
    vis(lines, s > T.lines[0].in[0] && s < T.lines[2].out[1]);
    says.forEach(({ el, rows, bits }, i) => {
      const cue = T.lines[i];
      const on = s > cue.in[0] && s < cue.out[1];
      vis(el, on);
      if (!on) return;
      const n = bits.length;
      const inn = range(s, cue.in[0], cue.in[1]);
      const out = range(s, cue.out[0], cue.out[1]);
      // the second one answers when it is touched
      const press = i === 1 ? range(s, 8.95, 9.75) : 0;
      bits.forEach((b, j) => {
        const d = n > 1 ? (j / (n - 1)) * 0.5 : 0;
        const y = (1 - ease.out3(range(inn, d, d + 0.5))) * 114 - ease.in2(range(out, d, d + 0.5)) * 114;
        const hop = press > 0 && press < 1 ? Math.max(0, Math.sin((press * 1.9 - (j / n) * 0.9) * Math.PI)) * 9 : 0;
        b.style.transform = `translate3d(0,${(y - hop).toFixed(2)}%,0)`;
      });
      // the last one makes room as the figure falls away between its two lines
      if (i === 2) {
        const part = range(s, 11.4, 14.1);
        rows.forEach((r, k) => (r.style.translate = `0 ${((k ? 1 : -1) * part * 5).toFixed(2)}vh`));
      }
    });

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
      sub.style.opacity = String(range(inn, 0.6, 0.95) * (1 - range(out, 0.35, 0.8)));
      (sub.firstElementChild as HTMLElement).style.transform = `translate3d(0,${((1 - ease.out3(range(inn, 0.6, 1))) * 24).toFixed(1)}px,0)`;
    }

    // On a phone the button takes this corner over.
    const pill = sample(F.button as Track, s) * (mobile ? 1 - range(s, 45.55, 45.9) : 1);
    vis(more, pill > 0.01);
    more.style.opacity = pill.toFixed(3);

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
