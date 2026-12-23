"use client";
import { useEffect, useRef, useState } from "react";
import { assets } from "@/engine/assets";
import { engine, ORDER } from "@/engine/engine";
import { clamp, damp, ease, lerp, range } from "@/engine/math";

/**
 * The V mark: two bars that meet at one corner. While loading it sways; when
 * everything is ready it becomes the window through which the page appears.
 */
const BARS = [
  [[-0.62, -0.92], [-0.24, -0.92], [0.0, 0.0], [-0.27, 0.0]],
  [[0.0, 0.0], [0.27, 0.0], [0.62, -0.62], [0.24, -0.62]],
];
const FOCUS = [-0.3, -0.5];

export function Loader() {
  const root = useRef<HTMLDivElement>(null);
  const [gone, setGone] = useState(false);

  useEffect(() => {
    const el = root.current!;
    const hole = el.querySelector<SVGPathElement>(".hole")!;
    const ink = el.querySelector<SVGPathElement>(".ink")!;
    const digits = [...el.querySelectorAll<HTMLElement>(".loader__count > span")];
    const skip = el.querySelector<HTMLButtonElement>(".loader__skip")!;
    let shown = 0;
    let t = 0;
    let out = -1;
    let forced = false;
    let ready = false;
    let announced = false;
    engine.lock("loader");
    engine.covered = true;
    // Drawing starts while the count runs out, so the first heavy frames stay hidden.
    const offReady = engine.on("ready", () => {
      ready = true;
      engine.covered = false;
    });
    skip.onclick = () => (forced = true);

    const draw = (scale: number, turn: number, cx: number, cy: number) => {
      const { w, h } = engine.size;
      const c = Math.cos(turn), s = Math.sin(turn);
      const d = BARS.map((bar) => "M" + bar.map(([x, y]) => `${(cx + (x * c - y * s) * scale).toFixed(1)} ${(cy + (x * s + y * c) * scale).toFixed(1)}`).join("L") + "Z").join("");
      hole.setAttribute("d", `M0 0H${w}V${h}H0Z${d}`);
      ink.setAttribute("d", d);
    };

    const quick = engine.prefs.reduced;
    const off = engine.add((f) => {
      t += f.dt;
      const { w, h } = engine.size;
      const real = ready ? 1 : Math.min(0.99, assets.progress * 0.96);
      // The number follows the real total; it only smooths the steps in it.
      shown = ready ? Math.min(1, damp(shown, 1.02, 9, f.dt)) : damp(shown, real, 8, f.dt);
      const n = Math.min(100, Math.floor(shown * 100 + 0.001));
      const value = shown * 100;
      const roll = [n >= 100 ? 1 : 0, value / 10, value];
      const leave = out < 0 ? 0 : ease.in3(range(out, 0.12, 0.72));
      digits.forEach((dg, i) => {
        const v = i === 2 ? n % 10 : i === 1 ? Math.floor(n / 10) % 10 : roll[0];
        const at = Number(dg.dataset.at ?? 0);
        // wrap forward so 9 rolls on to 0
        let goal = v;
        while (goal < at - 0.5) goal += 10;
        let next = damp(at, goal, 16, f.dt);
        if (next >= 10) next -= 10;
        dg.dataset.at = String(next);
        dg.style.transform = `translate3d(0,${(-next + leave * (1.1 + i * 0.12)).toFixed(3)}em,0)`;
      });
      if (t > 9 && out < 0) skip.classList.add("is-on");
      if (out < 0 && ((ready && n >= 100 && t > 0.5) || forced)) {
        out = 0;
        engine.covered = false;
        engine.emit("reveal");
      }
      const size = clamp(h * 0.085, 54, 92);
      const sway = Math.sin(t * 2.3) * 0.075 * (out < 0 ? 1 : 1 - range(out, 0, 0.3));
      if (out < 0) {
        draw(size, sway, w / 2 - size * 0.02, h / 2 + size * 0.4);
        return;
      }
      out += f.dt / (quick ? 0.35 : 1);
      const k = range(out, 0.16, 1.18);
      const grow = k ** 3.1;
      const scale = lerp(size, Math.max(w, h) * 9, grow);
      const turn = sway + ease.inOut(k) * 0.66;
      const c = Math.cos(turn), s = Math.sin(turn);
      // Travel into the middle of the left bar while it grows.
      const travel = ease.inOut(range(k, 0, 0.8));
      const fx = (FOCUS[0] * c - FOCUS[1] * s) * scale;
      const fy = (FOCUS[0] * s + FOCUS[1] * c) * scale;
      const cx = lerp(w / 2 - size * 0.02, w / 2 - fx, travel);
      const cy = lerp(h / 2 + size * 0.4, h / 2 - fy, travel);
      draw(scale, turn, cx, cy);
      ink.style.opacity = String(1 - ease.inOut(range(k, 0.3, 0.72)));
      if (k > 0.45 && !announced) {
        announced = true;
        engine.emit("intro");
      }
      if (k >= 1) {
        off();
        engine.unlock("loader");
        engine.emit("loaded");
        setGone(true);
      }
    }, ORDER.page);
    return () => {
      off();
      offReady();
      engine.covered = false;
      engine.unlock("loader");
    };
  }, []);

  if (gone) return null;
  return (
    <div className="loader" ref={root} role="status" aria-label="Loading VIZRN">
      <svg className="mask" aria-hidden="true">
        <path className="hole" fillRule="evenodd" fill="#000" d="M0 0H9999V9999H0Z" />
        <path className="ink" fill="#fff" />
      </svg>
      <div className="loader__count" aria-hidden="true">
        {[0, 1, 2].map((c) => (
          <span key={c}>
            {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map((n, i) => (
              <i key={i}>{n}</i>
            ))}
          </span>
        ))}
      </div>
      <button className="loader__skip" type="button">
        Enter without waiting
      </button>
    </div>
  );
}
