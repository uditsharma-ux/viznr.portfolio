"use client";
import { useEffect } from "react";
import { assets } from "@/engine/assets";
import { engine, ORDER } from "@/engine/engine";
import { AboutWorld } from "@/engine/gl/scenes/about";
import type { Rig } from "@/engine/gl/scenes/figure";
import { stage } from "@/engine/gl/stage";
import { clamp, damp, ease, range } from "@/engine/math";
import { overrideTone } from "@/engine/tone";

export function AboutScene() {
  useEffect(() => {
    const undo: (() => void)[] = [];
    let dead = false;
    const root = document.querySelector<HTMLElement>("[data-about]")!;
    const mark = root.querySelector<SVGElement>("[data-mark]")!;
    const first = root.querySelector<HTMLElement>("[data-first]")!;
    const say = root.querySelector<HTMLElement>("[data-say]")!;
    const still = engine.prefs.staticMode;
    let world: AboutWorld | null = null;

    let pull = 0;
    if (!still)
      undo.push(
        engine.add((f) => {
          const h = engine.size.h;
          const p = engine.scroll.y / h;
          // The wordmark is pulled like a lens by the speed of the scroll.
          pull = damp(pull, clamp(engine.scroll.vSmooth / 2600, -1, 1), 7, f.dt);
          const gone = range(p, 0.35, 1.25);
          mark.style.transform = `translate3d(0,${(-ease.in2(gone) * 40).toFixed(2)}vh,0) scale(${(1 + Math.abs(pull) * 0.03).toFixed(4)},${(1 + Math.abs(pull) * 0.85 + gone * 1.1).toFixed(4)})`;
          mark.style.opacity = String(1 - range(p, 0.75, 1.2));
          say.style.opacity = String(1 - range(p, 1.56, 1.8));
          first.style.opacity = String(1 - range(p, 0.1, 0.45));
          if (world) world.p = p;
        }, ORDER.dom),
        overrideTone(() => {
          const p = engine.scroll.y / engine.size.h;
          return p < 2.26 ? true : p < 3.25 ? false : null;
        }),
      );

    const s = stage;
    if (s && !still) {
      const ready = (async () => {
        const small = s.tier !== "high";
        const [body, rig] = await Promise.all([
          assets.mesh(small ? "figure-lite" : "figure", small ? 501572 : 1458848),
          assets.bytes("/models/figure-rig.json", 600).then((b) => JSON.parse(new TextDecoder().decode(b)) as Rig),
        ]);
        if (dead) return;
        world = new AboutWorld(s, body, rig);
        undo.push(s.add(world));
        await world.warm();
      })();
      void assets.track(ready, 120_000).catch((e) => console.warn("About scene unavailable", e));
    }
    return () => {
      dead = true;
      undo.forEach((f) => f());
    };
  }, []);
  return null;
}
