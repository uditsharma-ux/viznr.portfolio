"use client";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { nav, profile } from "@/content/profile";
import { engine, ORDER } from "@/engine/engine";
import { clamp, damp, ease, range } from "@/engine/math";
import { sound } from "@/engine/sound";
import { Go } from "./Go";
import { Arrow, Logo } from "./Text";

export function Header({ resume }: { resume: string | null }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [audible, setAudible] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const head = useRef<HTMLElement>(null);
  const bar = useRef<HTMLDivElement>(null);

  const close = useCallback((focus = true) => {
    setOpen(false);
    if (focus) button.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    const a = engine.on("menu", (v) => setOpen(!!v));
    const b = engine.on("sound", (v) => setAudible(!!v));
    return () => {
      a();
      b();
    };
  }, []);

  // Entrance, sound wave and scroll indicator share the one frame loop.
  useEffect(() => {
    const items = [...head.current!.querySelectorAll<HTMLElement>("[data-in]")];
    const waves = [...document.querySelectorAll<SVGPathElement>("[data-wave]")];
    const thumb = bar.current!.querySelector<HTMLElement>("i")!;
    let t = -1;
    let quiet = 0;
    const off1 = engine.on("intro", () => (t = 0));
    const off2 = engine.on("loaded", () => (t = t < 0 ? 0 : t));
    if (!document.querySelector(".loader")) t = 9;
    const off = engine.add((f) => {
      if (t < 3) {
        if (t >= 0) t += f.dt;
        items.forEach((el, i) => {
          const k = t < 0 ? 0 : engine.prefs.reduced ? 1 : ease.out4(range(t, 0.45 + i * 0.09, 1.35 + i * 0.09));
          el.style.transform = k >= 1 ? "" : `translate3d(0,${((1 - k) * -130).toFixed(1)}%,0)`;
          el.style.visibility = k > 0 ? "visible" : "hidden";
        });
      }
      const amp = sound.level * 4.6;
      if (amp > 0.02 || f.time < 1) {
        let d = "M0 6";
        for (let x = 0; x <= 19; x += 1) d += `L${x} ${(6 + Math.sin(x * 0.78 - f.time * 7) * amp * Math.sin((x / 19) * Math.PI)).toFixed(2)}`;
        waves.forEach((w) => w.setAttribute("d", d));
      }
      quiet = Math.abs(engine.scroll.v) > 8 ? 0 : quiet + f.dt;
      bar.current?.classList.toggle("is-on", quiet < 0.9 && engine.scroll.max > 40 && t > 1);
      thumb.style.transform = `translate3d(0,${(engine.scroll.progress * 144).toFixed(1)}px,0)`;
    }, ORDER.dom + 1);
    return () => {
      off();
      off1();
      off2();
    };
  }, []);

  // Menu cards unfold from the button; position is kept while it is open.
  useEffect(() => {
    document.documentElement.classList.toggle("menu-open", open);
    const el = panel.current!;
    const cards = [...el.querySelectorAll<HTMLElement>(".menu__card, .sound-row")];
    const links = [...el.querySelectorAll<HTMLElement>(".menu__links a > span")];
    let k = Number(el.dataset.k ?? 0);
    if (open) el.classList.add("is-open");
    const off = engine.add((f) => {
      const to = open ? 1 : 0;
      k = engine.prefs.reduced ? to : Math.abs(to - k) < 0.002 ? to : damp(k, to, open ? 6.5 : 13, f.dt);
      el.dataset.k = String(k);
      const phone = engine.size.mobile;
      el.style.clipPath = phone ? `inset(0 0 ${((1 - k) * 100).toFixed(2)}% 0)` : "none";
      cards.forEach((c, i) => {
        const p = ease.out3(clamp(k * (1 + i * 0.18) - i * 0.18));
        c.style.opacity = phone ? "1" : String(range(p, 0, 0.5));
        c.style.transform = phone ? "none" : `translate3d(0,${((1 - p) * (-34 - i * 26)).toFixed(1)}px,0) rotate(${((1 - p) * (5 + i * 3)).toFixed(2)}deg) scale(${(0.9 + p * 0.1).toFixed(3)})`;
      });
      links.forEach((l, i) => {
        const p = ease.out3(range(k, 0.2 + i * 0.07, 0.72 + i * 0.07));
        if (p < 1) l.style.transform = `translate3d(0,${((1 - p) * 120).toFixed(1)}%,0)`;
        else if (l.style.transform) l.style.transform = "";
      });
      if (k === to) {
        off();
        if (!open) el.classList.remove("is-open");
      }
    }, ORDER.dom + 2);
    if (!open) return off;

    if (engine.size.mobile) engine.lock("menu");
    const start = engine.scroll.y;
    const first = requestAnimationFrame(() => el.querySelector<HTMLElement>("a")?.focus({ preventScroll: true }));
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") return close();
      if (e.key !== "Tab") return;
      const all = [button.current!, ...el.querySelectorAll<HTMLElement>("a, button")].filter((n) => n.offsetParent !== null);
      const at = all.indexOf(document.activeElement as HTMLElement);
      const to = e.shiftKey ? (at <= 0 ? all.length - 1 : at - 1) : at === all.length - 1 ? 0 : at + 1;
      e.preventDefault();
      all[to].focus({ preventScroll: true });
    };
    const offScroll = engine.add(() => Math.abs(engine.scroll.y - start) > 140 && close(false), ORDER.dom);
    addEventListener("keydown", onKey);
    return () => {
      off();
      cancelAnimationFrame(first);
      offScroll();
      removeEventListener("keydown", onKey);
      engine.unlock("menu");
    };
  }, [open, close]);

  const isHere = (href: string) => (href.includes("#") ? false : href === "/" ? path === "/" : path.startsWith(href));
  const soundButton = (className: string, label: boolean) => (
    <button type="button" className={className} aria-pressed={audible} aria-label={audible ? "Turn sound off" : "Turn sound on"} onClick={() => void sound.toggle()}>
      {label && <span aria-hidden="true">Sound {audible ? "on" : "off"}</span>}
      <svg viewBox="0 0 19 12" width="19" height="12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
        <path data-wave d="M0 6H19" />
      </svg>
    </button>
  );

  return (
    <>
      <header className="header" ref={head}>
        <Go href="/" className="header__logo" aria-label="VIZRN, home">
          <Logo />
        </Go>
        <div className="header__right">
          <div data-in>{soundButton("sound", false)}</div>
          <div data-in>
            <Go href="/contact" className="pill talk">
              <span>Let&apos;s talk</span>
              <i aria-hidden="true" />
            </Go>
          </div>
          <div data-in>
            <button type="button" ref={button} className="pill menu-btn" aria-expanded={open} aria-controls="menu" onClick={() => (sound.tick(), setOpen((v) => !v))}>
              <span className="roll">
                <span>Menu</span>
                <span aria-hidden={!open}>Close</span>
              </span>
              <span className="dots" aria-hidden="true">
                <i />
                <i />
              </span>
            </button>
          </div>
        </div>
      </header>
      <div className="scrim" onClick={() => close()} aria-hidden="true" />
      <div className="menu" id="menu" ref={panel} data-native-scroll>
        <nav className="menu__card menu__links" aria-label="Main">
          {nav.map((n) => (
            <Go key={n.href} href={n.href} aria-current={isHere(n.href) ? "page" : undefined}>
              <span>{n.label}</span>
            </Go>
          ))}
        </nav>
        <div className="menu__card menu__mail">
          <p>Have a project or a role in mind?</p>
          <a href={`mailto:${profile.email}`}>{profile.email}</a>
          {resume && (
            <a href={resume} download>
              Download résumé
            </a>
          )}
        </div>
        <Go className="menu__card menu__card--night" href="/projects/linguistics">
          <span>Latest: LINGUISTICS</span>
          <Arrow />
        </Go>
        {soundButton("sound-row", true)}
      </div>
      <div className="progress" ref={bar} aria-hidden="true">
        <i />
      </div>
    </>
  );
}
