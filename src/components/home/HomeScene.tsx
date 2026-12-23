"use client";
import { useEffect } from "react";
import { assets } from "@/engine/assets";
import { engine } from "@/engine/engine";
import { stage } from "@/engine/gl/stage";
import { mountHome } from "./mount";

export function HomeScene() {
  useEffect(() => {
    let off: (() => void) | undefined;
    let dead = false;
    // One tick later, so an effect that is undone at once never starts.
    const ready = Promise.resolve().then(async () => {
      if (dead) return;
      const fn = await mountHome();
      if (dead) fn();
      else off = fn;
    });
    void assets.track(ready, 160_000).catch((e) => {
      // Without its scene the page falls back to stills and stays readable.
      console.warn("Home scene unavailable", e);
      document.documentElement.classList.add("no-gl");
      document.documentElement.classList.remove("has-gl");
      if (stage) stage.renderer.domElement.style.display = "none";
      engine.emit("static");
    });
    return () => {
      dead = true;
      off?.();
    };
  }, []);
  return null;
}
