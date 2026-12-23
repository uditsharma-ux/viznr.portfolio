"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { assets } from "@/engine/assets";
import { engine } from "@/engine/engine";
import { createStage } from "@/engine/gl/stage";
import { setupNavigation } from "@/engine/navigation";
import { startTone } from "@/engine/tone";
import { sound } from "@/engine/sound";
import { Loader } from "./Loader";

/** Everything that outlives a route: canvas, loader, curtain, engine start. */
export function Shell() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const curtain = useRef<SVGSVGElement>(null);
  const router = useRouter();

  useEffect(() => {
    engine.start();
    const root = document.documentElement;
    const stage = createStage(canvas.current!);
    engine.prefs.staticMode = engine.prefs.reduced || !stage;
    root.classList.toggle("has-gl", !!stage && !engine.prefs.reduced);
    root.classList.toggle("no-gl", !stage || engine.prefs.reduced);
    root.classList.toggle("is-static", engine.prefs.staticMode);
    assets.track(document.fonts.ready, 90_000);
    sound.init();
    const a = setupNavigation((href) => router.push(href, { scroll: false }), curtain.current!);
    const b = startTone();
    return () => {
      a();
      b();
    };
  }, [router]);

  return (
    <>
      <div id="lvh" aria-hidden="true" />
      <canvas id="stage" ref={canvas} aria-hidden="true" />
      <Loader />
      <svg ref={curtain} aria-hidden="true" style={{ position: "fixed", inset: 0, width: "100%", height: "100%", zIndex: 70, visibility: "hidden" }}>
        <path />
      </svg>
    </>
  );
}
