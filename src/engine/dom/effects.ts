import { engine, ORDER, type Frame } from "../engine";
import { clamp, damp, ease, range } from "../math";

/**
 * Scroll-scrubbed DOM motion.
 *
 * Every effect is a pure function of a 0..1 progress derived from where its
 * element sits in the viewport. The progress is damped, never triggered, so a
 * reversed scroll plays the same motion backwards.
 */
type Fx = {
  el: HTMLElement;
  top: number;
  h: number;
  from: number;
  to: number;
  p: number;
  rate: number;
  apply: (p: number, f: Frame) => void;
};

const GLYPHS = "ABCDEFGHKLMNOPRSTUVXYZ0123456789/+*#";

const builders: Record<string, (el: HTMLElement) => Omit<Fx, "el" | "top" | "h" | "p">> = {
  title(el) {
    const lines = [...el.querySelectorAll<HTMLElement>(".ln")];
    const words = lines.map((l) => [...l.querySelectorAll<HTMLElement>(".wd")]);
    const slide = el.dataset.slide === undefined ? -1 : Number(el.dataset.slide);
    let shift = 0;
    const measure = () => {
      if (slide < 0 || lines.length < 2 || engine.size.mobile) return (shift = 0);
      const width = (ws: HTMLElement[]) => (ws.length ? ws[ws.length - 1].offsetLeft + ws[ws.length - 1].offsetWidth - ws[0].offsetLeft : 0);
      shift = Math.max(...words.map(width)) - width(words[slide]);
      return shift;
    };
    el.addEventListener("vz:measure", measure);
    return {
      from: 1.04,
      to: 0.42,
      rate: 7,
      apply(p) {
        words.forEach((ws, i) =>
          ws.forEach((w, j) => {
            const t = ease.out3(range(p, i * 0.1 + j * 0.055, i * 0.1 + j * 0.055 + 0.42));
            let x = 0;
            if (i === slide) {
              const s = ease.inOut3(range(p, 0.4, 0.98));
              // words leave one after another, so the gap opens and closes again
              const own = ease.inOut3(range(p, 0.38 + (ws.length - 1 - j) * 0.09, 0.86 + (ws.length - 1 - j) * 0.07));
              x = shift * (s * 0.35 + own * 0.65);
            }
            w.style.transform = `translate3d(${x.toFixed(2)}px,${((1 - t) * 112).toFixed(2)}%,0) rotate(${((1 - t) * 5).toFixed(2)}deg)`;
          }),
        );
      },
    };
  },
  stagger(el) {
    const words = [...el.querySelectorAll<HTMLElement>(".wd")];
    return {
      from: 0.98,
      to: 0.72,
      rate: 6,
      apply(p) {
        const n = Math.max(1, words.length - 1);
        words.forEach((w, j) => {
          const a = (j / n) * 0.5;
          const t = ease.out3(range(p, a, a + 0.5));
          w.style.transform = `translate3d(0,${((1 - t) * 108).toFixed(2)}%,0)`;
        });
      },
    };
  },
  copy(el) {
    const words = [...el.querySelectorAll<HTMLElement>(".cw")];
    return {
      from: 0.98,
      to: 0.62,
      rate: 7,
      apply(p) {
        const n = words.length;
        words.forEach((w, i) => (w.style.opacity = String(clamp(p * (n + 9) - i, 0, 9) / 9)));
      },
    };
  },
  rise(el) {
    return {
      from: 1.02,
      to: 0.84,
      rate: 6,
      apply(p) {
        const t = ease.out3(p);
        el.style.opacity = String(range(p, 0, 0.55));
        el.style.transform = `translate3d(0,${((1 - t) * 34).toFixed(2)}px,0) rotate(${((1 - t) * -2.5).toFixed(2)}deg)`;
      },
    };
  },
  crosses(el) {
    const all = [...el.querySelectorAll<HTMLElement>(".cross")];
    return {
      from: 0.985,
      to: 0.86,
      rate: 5,
      apply(p) {
        all.forEach((c, i) => {
          const t = ease.out3(range(p, i * 0.11, i * 0.11 + 0.5));
          c.style.transform = `rotate(${((1 - t) * 180).toFixed(1)}deg) scale(${t.toFixed(3)})`;
        });
      },
    };
  },
  /** Letters settle out of noise, left to right. */
  scramble(el) {
    const node = el.querySelector<HTMLElement>("[data-text]") ?? el;
    const text = node.dataset.text ?? node.textContent ?? "";
    let last = "";
    return {
      from: 0.93,
      to: 0.74,
      rate: 4.5,
      apply(p, f) {
        const head = p * (text.length + 6);
        let out = "";
        for (let i = 0; i < text.length; i++) {
          const c = text[i];
          if (i < head - 6 || c === " " || c === "•") out += i < head ? c : "";
          else if (i < head) out += GLYPHS[Math.floor((f.time * 24 + i * 7.3) % GLYPHS.length)];
        }
        if (out !== last) node.textContent = last = out;
      },
    };
  },
  roll(el) {
    const letters = [...el.querySelectorAll<HTMLElement>(".ch")];
    return {
      from: 0.93,
      to: 0.74,
      rate: 5,
      apply(p) {
        letters.forEach((c, i) => {
          const a = (i % 7) * 0.05 + ((i * 5) % 4) * 0.06;
          const t = ease.out3(range(p, a, a + 0.56));
          c.style.transform = `translate3d(0,${((1 - t) * (i % 2 ? 118 : -118)).toFixed(2)}%,0)`;
        });
      },
    };
  },
};

let items: Fx[] = [];
let off: (() => void) | null = null;

const measure = () => {
  const y = window.scrollY;
  for (const i of items) {
    const r = i.el.getBoundingClientRect();
    i.top = r.top + y;
    i.h = r.height;
    i.el.dispatchEvent(new Event("vz:measure"));
  }
};

const update = (f: Frame) => {
  const { h } = engine.size;
  const y = engine.scroll.y;
  const atEnd = engine.scroll.max - y < 4;
  for (const i of items) {
    const at = (i.top - y) / h;
    // Elements near the bottom of the document can always complete.
    const goal = atEnd && at < 1 ? 1 : range(at, i.from, i.to);
    if (goal === i.p && i.p !== 0 && i.p !== 1) continue;
    if (Math.abs(goal - i.p) < 0.0004) {
      if (goal === i.p) continue;
      i.p = goal;
    } else i.p = damp(i.p, goal, i.rate, f.dt);
    i.apply(i.p, f);
  }
};

/** Finds every [data-fx] under `root`; returns a disposer. */
export function bindEffects(root: HTMLElement) {
  if (engine.prefs.staticMode) return () => {};
  const added: Fx[] = [];
  root.querySelectorAll<HTMLElement>("[data-fx]").forEach((el) => {
    const make = builders[el.dataset.fx!];
    if (!make) return;
    const made = make(el);
    const d = el.dataset;
    const fx: Fx = { el, top: 0, h: 0, p: -1, ...made };
    if (d.from) fx.from = Number(d.from);
    if (d.to) fx.to = Number(d.to);
    added.push(fx);
  });
  items = items.concat(added);
  const offResize = engine.onResize(measure);
  for (const i of added) {
    i.p = range((i.top - scrollY) / engine.size.h, i.from, i.to);
    i.apply(i.p, { time: 0, dt: 0.016 });
  }
  off ??= engine.add(update, ORDER.dom);
  const late = setTimeout(measure, 600);
  return () => {
    clearTimeout(late);
    offResize();
    items = items.filter((i) => !added.includes(i));
  };
}

export const remeasureEffects = measure;
