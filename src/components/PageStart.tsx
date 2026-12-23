"use client";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { assets } from "@/engine/assets";
import { bindEffects } from "@/engine/dom/effects";
import { engine } from "@/engine/engine";
import { initialScroll, routeCommitted } from "@/engine/navigation";
import { refreshTone } from "@/engine/tone";

/**
 * First element of every page. Lives inside the page so that it only touches
 * the DOM after React has hydrated it.
 */
export function PageStart() {
  const path = usePathname();
  useEffect(() => {
    const off = bindEffects(document.getElementById("page")!);
    engine.measure();
    engine.jump(initialScroll());
    refreshTone();
    const id = requestAnimationFrame(() => {
      engine.measure();
      refreshTone();
    });
    engine.emit("route", path);
    // Scenes mount in their own effects, right after this one.
    const settle = setTimeout(async () => {
      await assets.settled();
      engine.emit("ready");
      routeCommitted();
    }, 0);
    return () => {
      clearTimeout(settle);
      cancelAnimationFrame(id);
      off();
    };
  }, [path]);
  return null;
}
