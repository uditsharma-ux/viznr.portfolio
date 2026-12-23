"use client";
import { useEffect } from "react";
import { assets } from "@/engine/assets";
import { engine, ORDER } from "@/engine/engine";
import type { Rig } from "@/engine/gl/scenes/figure";
import { Journey } from "@/engine/gl/scenes/journey";
import { loadMedia } from "@/engine/gl/scenes/planes";
import { stage } from "@/engine/gl/stage";
import { ease, range } from "@/engine/math";
import { overrideTone } from "@/engine/tone";

/** The last beat of the home page's long shot, held: the same figure, waving. */
export function ContactScene() {
  useEffect(() => {
    const s = stage;
    if (!s || engine.prefs.staticMode) return;
    const undo: (() => void)[] = [];
    let dead = false;
    let t = 0;
    let open = false;
    const go = () => (open = true);
    undo.push(engine.on("reveal", go), engine.on("uncover", go));
    const late = setTimeout(go, 9000);
    undo.push(() => clearTimeout(late));
    const letters = [...document.querySelectorAll<HTMLElement>(".hello__title .ch")];
    const parts = [...document.querySelectorAll<HTMLElement>("[data-hello]")];
    const crosses = [...document.querySelectorAll<HTMLElement>(".hello .cross")];

    const small = s.tier !== "high";
    let journey: Journey | null = null;
    const ready = (async () => {
      const [body, rig, stickers] = await Promise.all([
        assets.mesh(small ? "figure-lite" : "figure", small ? 501572 : 1458848),
        assets.bytes("/models/figure-rig.json", 600).then((b) => JSON.parse(new TextDecoder().decode(b)) as Rig),
        assets.track(loadMedia("/textures/stickers.webp"), 96000),
      ]);
      if (dead) return;
      journey = new Journey(s, { figure: body, rig, stickers: stickers.map });
      journey.s = 45.45;
      journey.zoom = 1;
      undo.push(s.add(journey));
      await journey.warm(false);
    })();
    void assets.track(ready, 120_000).catch((e) => console.warn("Contact scene unavailable", e));

    undo.push(
      engine.add((f) => {
        if (open) t += f.dt;
        const p = engine.scroll.y / engine.size.h;
        const k = ease.out3(range(t, 0.05, 2.3));
        if (journey) journey.s = 45.45 + k * 1.3 + Math.min(1, p) * 0.9;
        const out = range(p, 0.25, 0.95);
        const n = letters.length;
        letters.forEach((el, i) => {
          const at = 0.55 + (i / n) * 0.55 + ((i * 7) % 5) * 0.05;
          const a = ease.out3(range(t, at, at + 0.9));
          const lag = (((i * 5) % n) / n) * 0.55;
          const o = ease.in2(range(out, lag, lag + 0.4));
          el.style.transform = `translate3d(0,${((1 - a) * 112 - o * 112).toFixed(2)}%,0)`;
        });
        parts.forEach((el) => (el.style.opacity = String(range(t, 1.3, 1.9) * (1 - range(p, 0.1, 0.5)))));
        crosses.forEach((el, i) => {
          const r = ease.out3(range(t, 1 + i * 0.08, 1.6 + i * 0.08));
          el.style.transform = `rotate(${((1 - r) * 180).toFixed(1)}deg) scale(${r.toFixed(3)})`;
        });
      }, ORDER.dom),
      overrideTone(() => (engine.scroll.y + 72 < engine.size.h ? true : null)),
    );
    return () => {
      dead = true;
      undo.forEach((f) => f());
    };
  }, []);
  return null;
}
