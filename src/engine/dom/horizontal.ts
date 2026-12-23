import { engine, ORDER } from "../engine";
import { clamp } from "../math";

/**
 * A pinned section whose vertical scroll is spent moving a track sideways.
 * Scroll position stays the only clock, so it reverses exactly and Back
 * restores the same frame. On small windows and in static mode the panels are
 * an ordinary vertical page.
 */
const all = new Map<HTMLElement, Horizontal>();
export const horizontalOf = (el: Element) => all.get(el.closest<HTMLElement>("[data-h]")!) ?? null;

export class Horizontal {
  /** Pixels the track has moved to the left. */
  x = 0;
  active = false;
  travel = 0;
  top = 0;
  readonly pin: HTMLElement;
  private track: HTMLElement;
  private offs: (() => void)[] = [];

  constructor(readonly root: HTMLElement) {
    this.pin = root.firstElementChild as HTMLElement;
    this.track = this.pin.firstElementChild as HTMLElement;
    all.set(root, this);
    this.measure();
  }

  measure = () => {
    const w = document.documentElement.clientWidth;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches || engine.prefs.reduced;
    this.active = w >= 812 && !reduced;
    // The script at the top of the page makes the same choice before the first paint.
    document.documentElement.classList.toggle("is-wide", this.active);
    if (!this.active) {
      this.x = this.travel = 0;
      this.track.style.transform = this.root.style.height = "";
      return;
    }
    this.travel = Math.max(0, this.track.scrollWidth - w);
    this.root.style.height = `${this.travel + innerHeight}px`;
    this.top = this.root.getBoundingClientRect().top + scrollY;
    this.move();
  };

  private move = () => {
    if (!this.active) return;
    this.x = clamp(engine.scroll.y - this.top, 0, this.travel);
    this.track.style.transform = `translate3d(${-this.x.toFixed(2)}px,0,0)`;
  };

  /** Tabbing to something off to the side brings it into view. */
  private focus = (e: FocusEvent) => {
    if (!this.active) return;
    this.pin.scrollLeft = 0;
    const r = (e.target as HTMLElement).getBoundingClientRect();
    if (r.left > 0 && r.right < engine.size.w) return;
    engine.scrollTo(this.top + clamp(r.left + this.x - engine.size.w * 0.3, 0, this.travel), 0.9);
  };

  start() {
    this.offs.push(engine.onResize(this.measure), engine.add(this.move, ORDER.dom - 5));
    this.root.addEventListener("focusin", this.focus);
  }

  stop() {
    this.offs.forEach((f) => f());
    this.root.removeEventListener("focusin", this.focus);
    all.delete(this.root);
  }
}
