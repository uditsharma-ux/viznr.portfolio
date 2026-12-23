import { inr } from "@/content/linguistics/format";
import { engine, ORDER } from "@/engine/engine";
import type { Stage } from "@/engine/gl/stage";
import { loadCut, Wardrobe } from "@/engine/gl/scenes/wardrobe";
import { clamp, ease, lerp, range } from "@/engine/math";
import { overrideTone } from "@/engine/tone";

/** The chapter ends soon after its last change; a still frame should not cost much scrolling. */
const PACE = 0.86;

/** Every moment of the chapter, on its own clock. */
const CUE = {
  name: [-0.02, 0.075, 0.145, 0.2],
  lead: [0.05, 0.09, 0.145, 0.18],
  settle: [0.135, 0.25],
  ask: [[0.215, 0.27, 0.545, 0.585], [0.6, 0.655, 1.02, 1.1]],
  desk: [0.24, 0.29],
  /** The part of the scroll that is a day: ten in the morning to eight at night. */
  day: [0.43, 0.73],
  in: { top: [[0.255, 0.325], [0.605, 0.67]], layer: [[0.29, 0.365], [0.635, 0.71]], shoes: [[0.325, 0.385], [0.625, 0.685]] },
  out: { top: [0.55, 0.61], layer: [0.565, 0.635], shoes: [0.56, 0.615] },
} as const;
type Slot = keyof typeof CUE.in;

export function directFlagship(s: Stage) {
  const root = document.querySelector<HTMLElement>("[data-lx]")!;
  const $ = <E extends HTMLElement>(q: string) => root.querySelector<E>(q)!;
  const name = $(".lx__name");
  const lead = $(".lx__lead");
  const asks = [...root.querySelectorAll<HTMLElement>(".lx__ask")].map((el) => ({ el, bits: [...el.querySelectorAll<HTMLElement>(".wd")] }));
  const desk = $(".lx__desk");
  const total = $("[data-lx-total]");
  const match = $("[data-lx-match]");
  const clockOut = $("[data-lx-clock]");
  const hour = $<HTMLInputElement>("[data-lx-hour]");
  const pin = $(".lx__pin");
  const pieces = root.getElementsByClassName("lx__piece") as HTMLCollectionOf<HTMLElement>;
  const room = new Wardrobe(s);
  let top = 0;
  let span = 1;
  let held = false;
  let night = false;
  let parked = false;

  const measure = () => {
    top = root.getBoundingClientRect().top + scrollY;
    span = root.offsetHeight - engine.size.h;
    room.name.x = name.offsetLeft;
    room.name.y = name.offsetTop + name.offsetHeight / 2;
    const css = getComputedStyle(name);
    const face = css.fontFamily.split(",")[0]; // the fallbacks are local faces that cannot be fetched
    const draw = () => room.letter(name.textContent!.trim(), css.fontFamily, parseFloat(css.fontSize));
    document.fonts.load(`400 80px ${face}`, "Linguistics").then(draw, draw);
  };
  const offSize = engine.onResize(measure);
  const vis = (el: HTMLElement, on: boolean) => {
    const v = on ? "visible" : "hidden";
    if (el.style.visibility !== v) el.style.visibility = v;
  };
  const write = (el: HTMLElement, v: string) => {
    if (el.textContent !== v) el.textContent = v;
  };

  const update = () => {
    const { w, h, mobile } = engine.size;
    const tall = mobile || w / h < 0.95;
    const now = engine.scroll.y - top;
    room.visible = now > -h && now < span + h;
    // Out of sight: settle on the first or last frame once, then rest.
    if (!room.visible && parked) return;
    parked = !room.visible;
    const y = clamp(now, -h, span + h);
    room.hangs.clear();
    room.top = y < 0 ? -y : y > span ? span - y : 0;
    // The room is already lit while it slides in from below.
    const t = (y / span) * PACE;
    const c = range(t, CUE.day[0], CUE.day[1]);
    room.clock = c;
    night = c > 0.5;
    const dark = ease.inOut(range(c, 0.44, 0.72));
    const ink = [lerp(27, 243, dark), lerp(23, 236, dark), lerp(25, 225, dark)];
    pin.style.setProperty("--lx", `rgb(${ink.map(Math.round).join(" ")})`);

    room.name.in = range(t, CUE.name[0], CUE.name[1]);
    room.name.out = range(t, CUE.name[2], CUE.name[3]);
    room.name.ink = [0.34, 0.12, 0.16];
    const lin = ease.out3(range(t, CUE.lead[0], CUE.lead[1]));
    const lout = ease.in2(range(t, CUE.lead[2], CUE.lead[3]));
    lead.style.opacity = (lin * (1 - lout)).toFixed(3);
    lead.style.transform = `translate3d(0,${((1 - lin) * 26 - lout * 26).toFixed(1)}px,0)`;

    asks.forEach(({ el, bits }, i) => {
      const [a, b, d, e] = CUE.ask[i];
      vis(el, t > a && t < e);
      if (t <= a || t >= e) return;
      const inn = range(t, a, b);
      const out = range(t, d, e);
      bits.forEach((q, j) => {
        const lag = (j / bits.length) * 0.5;
        q.style.transform = `translate3d(0,${((1 - ease.out3(range(inn, lag, lag + 0.5))) * 112 - ease.in2(range(out, lag, lag + 0.5)) * 112).toFixed(1)}%,0)`;
      });
    });

    const settle = ease.inOut(range(t, CUE.settle[0], CUE.settle[1]));
    const rise = ease.out3(range(t, -0.12, 0.07));
    const cx = tall ? w * 0.47 : w * 0.635;
    const unit = tall ? h * 0.585 : h;
    const waist = tall ? h * 0.462 : h * 0.395;
    let sum = 0;
    let missing = 0;
    for (const el of pieces) {
      const slot = el.dataset.slot!;
      const plan = el.dataset.plan!;
      const size = Number(el.dataset.tall) * unit;
      const long = Number(el.dataset.tall) > 0.5;
      let on = 1;
      let x = cx;
      let py: number;
      let rot = 0;
      let high = size;
      let depth = 1;
      if (slot === "bottom") {
        depth = 2;
        const big = tall ? h * 0.60 : h * 0.98;
        high = lerp(big, size, settle);
        x = lerp(tall ? w * 0.56 : w * 0.66, cx, settle);
        py = lerp(lerp(h * 1.72, tall ? h * 0.74 : h * 0.62, rise), waist + size / 2, settle);
      } else {
        const k = slot as Slot;
        const i = plan === "1" ? 1 : 0;
        const a = ease.out3(range(t, CUE.in[k][i][0], CUE.in[k][i][1]));
        const leaves = plan === "0" ? ease.in2(range(t, CUE.out[k][0], CUE.out[k][1])) : 0;
        on = t > CUE.in[k][i][0] && leaves < 1 ? 1 : 0;
        const away = 1 - a + leaves;
        if (k === "top") {
          py = waist + size * 0.075 - size / 2 - away * h * 0.95;
          rot = away * -0.10;
        } else if (k === "layer") {
          depth = 0;
          x = tall ? w * 0.815 : cx + Math.min(w * 0.205, h * 0.40);
          py = (tall ? h * 0.215 : h * 0.13) + size / 2 + (long ? 0 : h * 0.02);
          x += away * w * 0.5;
          rot = -0.05 - away * 0.42;
        } else {
          depth = 3;
          x = tall ? w * 0.17 : cx - Math.min(w * 0.165, h * 0.33);
          py = (tall ? h * 0.675 : h * 0.84) + away * h * 0.5;
          rot = 0.10 + away * 0.6;
        }
        if (on && a > 0.5 && leaves < 0.5) sum += Number(el.dataset.price);
        else if (plan === "both" || Number(plan) === (night ? 1 : 0)) missing++;
      }
      if (slot === "bottom") sum += settle > 0.5 ? Number(el.dataset.price) : 0;
      const wide = high * room.aspect(el);
      const btn = el.firstElementChild as HTMLElement;
      vis(el, on > 0 && t > -0.02 && t < 1.02);
      el.style.transform = `translate3d(${(x - wide / 2).toFixed(1)}px,${(py - high / 2).toFixed(1)}px,0) rotate(${(-rot).toFixed(3)}rad)`;
      btn.style.width = `${wide.toFixed(1)}px`;
      btn.style.height = `${high.toFixed(1)}px`;
      if (room.visible) room.hangs.set(el, { src: el.dataset.src!, x: x - w / 2, y: h / 2 - py - room.top, h: high, rot, on, depth, sway: slot === "shoes" ? 0 : slot === "bottom" ? 1.25 : 0.7, hot: btn.matches(":hover, :focus-visible") && slot !== "bottom" });
    }
    root.dataset.near = settle > 0.9 ? "1" : "";

    const d = ease.out3(range(t, CUE.desk[0], CUE.desk[1]));
    desk.style.opacity = d.toFixed(3);
    vis(desk, d > 0.01);
    write(total, inr(sum));
    write(match, missing ? "–" : root.dataset.scores!.split(",")[night ? 1 : 0]);
    const min = Math.round((600 + c * 600) / 5) * 5;
    write(clockOut, `${Math.floor(min / 60)}:${String(min % 60).padStart(2, "0")}`);
    if (!held) hour.value = String(min);
    hour.style.setProperty("--p", `${(c * 100).toFixed(1)}%`);
    hour.setAttribute("aria-valuetext", clockOut.textContent!);
  };

  // Dragging the clock is scrolling: the position stays the only truth.
  const drag = () => engine.jump(top + (span / PACE) * lerp(CUE.day[0], CUE.day[1], clamp((Number(hour.value) - 600) / 600)));
  const hold = () => (held = true);
  const free = () => (held = false);
  hour.addEventListener("input", drag);
  hour.addEventListener("pointerdown", hold);
  addEventListener("pointerup", free);
  const tone = overrideTone(() => {
    const line = engine.size.mobile ? 34 : 72;
    return room.visible && room.top <= line && room.top + engine.size.h > line ? night : null;
  });
  const off = engine.add(update, ORDER.dom + 1);
  const remove = s.add(room);
  return {
    /** Gets the first pieces in and onto the graphics card before the reader arrives. */
    fetch: () => Promise.allSettled([...pieces].map((el) => loadCut(el.dataset.src!).then((c) => s.renderer.initTexture(c.map)))),
    stop() {
      off();
      offSize();
      remove();
      tone();
      hour.removeEventListener("input", drag);
      hour.removeEventListener("pointerdown", hold);
      removeEventListener("pointerup", free);
    },
  };
}
