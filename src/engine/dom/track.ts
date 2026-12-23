import { engine } from "../engine";
import { horizontalOf, type Horizontal } from "./horizontal";

/**
 * Cached document-space box of an element, so per-frame code never has to ask
 * the browser for layout. Sticky elements are resolved analytically.
 */
export class Track {
  x = 0;
  y = 0;
  w = 0;
  h = 0;
  private off: () => void;
  private pin: { top: number; travel: number } | null = null;
  private rail: Horizontal | null;

  constructor(readonly el: HTMLElement, private sticky?: { box: HTMLElement; parent: HTMLElement }) {
    this.rail = horizontalOf(el);
    this.off = engine.onResize(this.measure);
  }

  measure = () => {
    this.pin = null;
    if (this.rail?.active) {
      const r = this.el.getBoundingClientRect();
      this.pin = { top: this.rail.top, travel: this.rail.travel };
      this.x = r.left + this.rail.x;
      this.y = r.top - this.rail.pin.getBoundingClientRect().top;
      this.w = r.width;
      this.h = r.height;
      return;
    }
    if (this.sticky) {
      const { box, parent } = this.sticky;
      const p = parent.getBoundingClientRect();
      const b = box.getBoundingClientRect();
      const r = this.el.getBoundingClientRect();
      this.pin = { top: p.top + scrollY, travel: Math.max(0, p.height - b.height) };
      this.x = r.left;
      this.y = r.top - b.top;
      this.w = r.width;
      this.h = r.height;
      return;
    }
    const r = this.el.getBoundingClientRect();
    this.x = r.left;
    this.y = r.top + scrollY;
    this.w = r.width;
    this.h = r.height;
  };

  /** Top edge in viewport pixels for the current scroll position. */
  get top() {
    const s = engine.scroll.y;
    if (!this.pin) return this.y - s;
    const local = s - this.pin.top;
    const offset = local < 0 ? -local : local > this.pin.travel ? this.pin.travel - local : 0;
    return this.y + offset;
  }

  get box() {
    return { x: this.rail?.active ? this.x - this.rail.x : this.x, y: this.top, w: this.w, h: this.h };
  }

  get railed() {
    return !!this.rail?.active;
  }

  dispose() {
    this.off();
  }
}
