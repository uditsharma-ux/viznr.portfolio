"use client";
import { useEffect, useRef, useState } from "react";
import { profile } from "@/content/profile";
import { engine, ORDER } from "@/engine/engine";
import { clamp, damp } from "@/engine/math";
import { navigate, navigating } from "@/engine/navigation";
import { Go } from "./Go";
import { Arrow, Crosses, Split } from "./Text";

export function CopyEmail({ className = "", children = "Copy email" }: { className?: string; children?: string }) {
  const [state, setState] = useState<"idle" | "done" | "failed">("idle");
  useEffect(() => {
    if (state === "idle") return;
    const id = setTimeout(() => setState("idle"), 2400);
    return () => clearTimeout(id);
  }, [state]);
  return (
    <>
      <button
        type="button"
        className={className}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(profile.email);
            setState("done");
          } catch {
            setState("failed");
          }
        }}
      >
        {state === "done" ? "Copied" : state === "failed" ? "Select it" : children}
      </button>
      <span className="sr" role="status">
        {state === "done" ? "Email address copied" : state === "failed" ? "Copying is blocked in this browser. The address is in the link beside this button." : ""}
      </span>
    </>
  );
}

export function Footer({ next, resume }: { next: { href: string; name: string; kicker?: string }; resume: string | null }) {
  return (
    <>
      <footer className="foot" data-tone="light" id="contact">
        <div className="foot__cols">
          <address style={{ fontStyle: "normal" }}>
            <Split lines={["Delhi,", "India"]} fx="stagger" as="p" />
          </address>
          <dl>
            <div>
              <dt className="sr">Profiles</dt>
              {profile.links.map((l) => (
                <dd key={l.href}>
                  <a href={l.href} target="_blank" rel="noreferrer">
                    {l.label}
                  </a>
                </dd>
              ))}
            </div>
            <div>
              <dt>Email</dt>
              <dd>
                <a href={`mailto:${profile.email}`}>{profile.email}</a>
              </dd>
            </div>
            {resume && (
              <div>
                <dt className="sr">Résumé</dt>
                <dd>
                  <a href={resume} download>
                    Download résumé
                  </a>
                </dd>
              </div>
            )}
          </dl>
          <div>
            <Split as="h2" lines={["Available for product design,", "internships and collaborations"]} fx="stagger" />
            <div className="foot__mail">
              <a href={`mailto:${profile.email}`}>{profile.email}</a>
              <CopyEmail>Copy</CopyEmail>
            </div>
          </div>
        </div>
        <FootBase />
      </footer>
      <NextPage {...next} />
    </>
  );
}

export function FootBase() {
  return (
    <div className="foot__base">
      <p>©2026 {profile.name}</p>
      <p>Designed and built by VIZRN</p>
      <button className="up" type="button" aria-label="Back to top" onClick={() => engine.scrollTo(0, 2.2)}>
        <Arrow dir="up" />
      </button>
    </div>
  );
}

/**
 * The band at the end of every page. Pushing on past the bottom fills the bar;
 * letting go drains it. It takes a deliberate second gesture, so an ordinary
 * flick to the end of the page never changes route.
 */
export function NextPage({ href, name, kicker = "Keep scrolling\nto learn more" }: { href: string; name: string; kicker?: string }) {
  const fill = useRef<HTMLElement>(null);
  useEffect(() => {
    let charge = 0;
    let shown = 0;
    let settled = 0;
    let touchY = 0;
    let idle = 0;
    const atEnd = () => engine.scroll.max > 0 && engine.scroll.y > engine.scroll.max - 3;
    const push = (px: number) => {
      if (px <= 0) charge = Math.max(0, charge + px / 500);
      else if (settled > 0.35) {
        charge = Math.min(1, charge + px / 1700);
        idle = 0;
      }
    };
    const onWheel = (e: WheelEvent) => {
      if (atEnd() && !e.ctrlKey) push(clamp(e.deltaY * (e.deltaMode === 1 ? 30 : 1), -240, 240));
    };
    const onStart = (e: TouchEvent) => (touchY = e.touches[0].clientY);
    const onMove = (e: TouchEvent) => {
      const y = e.touches[0].clientY;
      if (atEnd()) push((touchY - y) * 3.4);
      touchY = y;
    };
    addEventListener("wheel", onWheel, { passive: true });
    addEventListener("touchstart", onStart, { passive: true });
    addEventListener("touchmove", onMove, { passive: true });
    const off = engine.add((f) => {
      settled = atEnd() ? settled + f.dt : 0;
      idle += f.dt;
      if (idle > 0.45 || !atEnd()) charge = Math.max(0, charge - f.dt * 1.5);
      shown = damp(shown, charge, 11, f.dt);
      if (fill.current) fill.current.style.transform = `scaleX(${shown.toFixed(4)})`;
      if (shown > 0.985 && !navigating()) {
        charge = 0;
        void navigate(href);
      }
    }, ORDER.dom);
    return () => {
      off();
      removeEventListener("wheel", onWheel);
      removeEventListener("touchstart", onStart);
      removeEventListener("touchmove", onMove);
    };
  }, [href]);
  return (
    <Go href={href} className="next on-dark" data-tone="dark">
      <span className="next__kicker">
        {kicker.split("\n").map((l) => (
          <span key={l} style={{ display: "block" }}>
            {l}
          </span>
        ))}
      </span>
      <span className="next__row">
        <span className="next__name">{name}</span>
        <span className="next__bar">
          <span>Next page</span>
          <i aria-hidden="true">
            <b ref={fill} />
          </i>
          <Arrow />
        </span>
      </span>
      <Crosses />
    </Go>
  );
}
