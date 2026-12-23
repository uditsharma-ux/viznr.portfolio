"use client";
import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { Horizontal as Rail } from "@/engine/dom/horizontal";

const useIso = typeof window === "undefined" ? useEffect : useLayoutEffect;

export function Horizontal({ children, className = "", label }: { children: ReactNode; className?: string; label?: string }) {
  const root = useRef<HTMLElement>(null);
  const rail = useRef<Rail | null>(null);
  // Before anything else measures the page, so a restored position has its full height to land in.
  useIso(() => {
    const r = new Rail(root.current!);
    rail.current = r;
    return () => r.stop();
  }, []);
  useEffect(() => rail.current?.start(), []);
  return (
    <section ref={root} className={`h ${className}`} data-h aria-label={label}>
      <div className="h__pin">
        <div className="h__track">{children}</div>
      </div>
    </section>
  );
}
