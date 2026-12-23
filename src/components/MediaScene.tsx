"use client";
import { useEffect } from "react";
import { engine } from "@/engine/engine";
import { Cards } from "@/engine/gl/scenes/planes";
import { stage } from "@/engine/gl/stage";

/** Draws every [data-media] box of a page on the canvas. */
export function MediaScene({ flat = false }: { flat?: boolean }) {
  useEffect(() => {
    if (!stage || engine.prefs.staticMode) return;
    return stage.add(new Cards(stage, [...document.querySelectorAll<HTMLElement>("[data-media]")], flat));
  }, [flat]);
  return null;
}
