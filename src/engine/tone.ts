import { engine, ORDER } from "./engine";

/**
 * Decides whether the header sits on something dark. Sections declare
 * [data-tone]; controllers can override the answer while a WebGL scene fills the
 * viewport; the first one with an opinion wins.
 */
let zones: { top: number; bottom: number; dark: boolean }[] = [];
const overrides: (() => boolean | null)[] = [];
let dark: boolean | null = null;

function measure() {
  zones = [...document.querySelectorAll<HTMLElement>("[data-tone]")].map((el) => {
    const r = el.getBoundingClientRect();
    return { top: r.top + scrollY, bottom: r.bottom + scrollY, dark: el.dataset.tone === "dark" };
  });
}

function update() {
  const line = engine.scroll.y + (engine.size.mobile ? 34 : 72);
  let next: boolean | null = null;
  for (const fn of overrides) if ((next = fn()) !== null) break;
  if (next === null) {
    next = false;
    for (const z of zones) if (line >= z.top && line < z.bottom) next = z.dark;
  }
  if (next === dark) return;
  dark = next;
  const root = document.documentElement;
  root.classList.toggle("is-dark", dark);
  root.style.setProperty("--logo", dark ? "#fff" : "#000");
}

export function startTone() {
  const a = engine.onResize(measure);
  const b = engine.add(update, ORDER.dom + 5);
  return () => {
    a();
    b();
  };
}
export const refreshTone = () => {
  dark = null;
  measure();
};
/** Lets a scene answer instead. The returned function only undoes its own claim. */
export const overrideTone = (fn: () => boolean | null) => {
  overrides.push(fn);
  return () => {
    const i = overrides.indexOf(fn);
    if (i >= 0) overrides.splice(i, 1);
  };
};
