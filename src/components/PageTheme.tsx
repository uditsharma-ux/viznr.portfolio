"use client";
import { useEffect } from "react";
import { stage } from "@/engine/gl/stage";

/** Paints the canvas behind a page in that page's own colour. */
export function PageTheme({ bg }: { bg: string }) {
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty("--page", bg);
    stage?.background.set(bg);
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", bg);
    return () => {
      root.style.removeProperty("--page");
      stage?.background.set("#f0f1fa");
      document.querySelector('meta[name="theme-color"]')?.setAttribute("content", "#f0f1fa");
    };
  }, [bg]);
  return null;
}
