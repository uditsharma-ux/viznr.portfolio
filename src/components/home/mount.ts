import { assets } from "@/engine/assets";
import { Track } from "@/engine/dom/track";
import { engine, ORDER } from "@/engine/engine";
import type { Rig } from "@/engine/gl/scenes/figure";
import { Hero } from "@/engine/gl/scenes/hero";
import { Journey } from "@/engine/gl/scenes/journey";
import { Cards, Cloth, loadMedia } from "@/engine/gl/scenes/planes";
import { Ribbon } from "@/engine/gl/scenes/ribbon";
import { stage } from "@/engine/gl/stage";
import { damp, ease, range, sample } from "@/engine/math";
import { directFlagship } from "./flagship";
import { directShot } from "./shot";

const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;

/** Connects the home page's boxes to the canvas. Resolves when it can be shown. */
export async function mountHome() {
  const undo: (() => void)[] = [];
  const intro = introduce();
  undo.push(intro);
  const s = stage;
  if (!s || engine.prefs.staticMode) return () => undo.forEach((f) => f());

  const small = s.tier !== "high";
  const [vee, body, rig] = await Promise.all([
    assets.mesh(small ? "vee-lite" : "vee", small ? 88760 : 277016),
    assets.mesh(small ? "figure-lite" : "figure", small ? 591944 : 1531916),
    assets.bytes("/models/figure-rig.json", 600).then((b) => JSON.parse(new TextDecoder().decode(b)) as Rig),
  ]);

  const heroBox = new Track($("[data-hero]"));
  const hero = new Hero(s, vee);
  let opened = document.querySelector(".loader") ? 0 : 1;
  let going = opened === 1;
  undo.push(engine.on("reveal", () => (going = true)));
  hero.intro = opened;
  undo.push(
    engine.add((f) => {
      hero.box = heroBox.box;
      hero.radius = Math.min(22, Math.max(14, engine.size.w * 0.014));
      hero.leave = range(engine.scroll.y, 0, engine.size.h);
      if (going) opened = Math.min(1, opened + f.dt / 2.3);
      hero.intro = ease.out3(range(opened, 0.12, 1));
    }, ORDER.scenes),
    s.add(hero),
    () => heroBox.dispose(),
  );

  // Two bands of colour lead the eye from one idea to the next.
  const mobile = engine.size.mobile;
  const blue = new Ribbon(s, mobile ? BLUE_SMALL : BLUE, mobile ? 4.6 : 1.75, [[0.21, 0.17, 0.91], [0.36, 0.50, 0.985]]);
  const cyan = new Ribbon(s, mobile ? CYAN_SMALL : CYAN, mobile ? 4.6 : 1.75, [[0.42, 0.985, 0.94], [0.45, 0.985, 0.93]]);
  const reelBox = new Track($(".reel"));
  undo.push(
    engine.add(() => {
      const u = engine.size.w / 100;
      const local = (engine.scroll.y - reelBox.y) / u;
      blue.visible = reelBox.top < engine.size.h * 1.1 && reelBox.top + reelBox.h > -10;
      blue.head = sample(mobile ? [[-90, 0], [150, 1, "linear"]] : BLUE_DRAW, local);
      blue.flow.set(1, 0, 0, 0, 1, reelBox.top, 0, 0, 1);
    }, ORDER.scenes),
    s.add(blue),
    s.add(cyan),
    () => reelBox.dispose(),
  );

  let crossed = 0;
  const btn = $("[data-reel-btn]");
  const play = btn.querySelector<HTMLElement>(".play")!;
  const words = [btn.firstElementChild as HTMLElement, play.nextElementSibling as HTMLElement];
  const cloth = new Cloth(s, $("[data-reel-thumb]"), $("[data-reel-media]"), $(".reel__sticky"), $("[data-reel-stage]"), "/work/reel/poster.webp", "/work/reel/preview.mp4");
  const marks = [...$("[data-reel-media]").querySelectorAll<HTMLElement>(".cross")];
  const hot = () => (cloth.hot = true);
  const cold = () => (cloth.hot = false);
  btn.addEventListener("pointerenter", hot);
  btn.addEventListener("pointerleave", cold);
  undo.push(
    s.add(cloth),
    engine.add((f) => {
      crossed = damp(crossed, cloth.p > 0.985 ? 1 : 0, 3, f.dt);
      const k = ease.out3(range(cloth.p, 0.72, 1));
      play.style.transform = `scale(${k.toFixed(3)})`;
      // The words arrive with the film, closed up, and the button pushes them apart.
      const shut = (1 - k) * 0.72;
      words.forEach((w, i) => {
        const by = `${((i ? -1 : 1) * shut).toFixed(3)}em`;
        w.style.transform = mobile ? `translate3d(0,${by},0)` : `translate3d(${by},0,0)`;
        w.style.opacity = range(cloth.p, 0.42, 0.68).toFixed(3);
      });
      btn.style.pointerEvents = cloth.p > 0.6 ? "auto" : "none";
      marks.forEach((c, i) => {
        const q = ease.out3(range(crossed, (i % 5) * 0.12, (i % 5) * 0.12 + 0.5));
        c.style.transform = `rotate(${((1 - q) * 180).toFixed(0)}deg) scale(${q.toFixed(3)})`;
      });
    }, ORDER.scenes),
    () => {
      btn.removeEventListener("pointerenter", hot);
      btn.removeEventListener("pointerleave", cold);
    },
    s.add(new Cards(s, [...document.querySelectorAll<HTMLElement>("[data-media]")])),
  );

  const journey = new Journey(s, { figure: body, rig });
  undo.push(s.add(journey), directShot(journey, cyan));
  const flagship = directFlagship(s);
  undo.push(flagship.stop);
  // Everything below the fold comes once the page is open, in the order it is reached.
  let gone = false;
  undo.push(
    () => (gone = true),
    engine.on("ready", async () => {
      await flagship.fetch();
      for (const k of ["hall", "stickers"] as const) {
        const m = await loadMedia(`/textures/${k}.webp`).catch(() => null);
        if (m && !gone) journey.dress({ [k]: m.map });
      }
    }),
  );

  await Promise.all([s.compile(hero.scene, hero.camera), s.compile(s.scene, s.camera), journey.warm()]);
  return () => undo.forEach((f) => f());
}

/** Paths in hundredths of the window width, from the top left of their section. */
const px = (p: number[][], y0 = 0) => p.map(([x, y]) => [x / 14.4, (y - y0) / 14.4]);
const BLUE = px([[-90, 1035], [156, 1107], [312, 1232], [406, 1357], [446, 1538], [420, 1720], [320, 1840], [168, 1872], [90, 1825], [66, 1731], [87, 1638], [187, 1544], [343, 1497], [500, 1504], [718, 1575], [905, 1669], [992, 1756], [1061, 1815], [1123, 1812], [1200, 1770], [1290, 1766], [1350, 1840], [1400, 1980], [1480, 2090], [1570, 2160]], 900);
const BLUE_DRAW = [[-23, 0], [3.5, 0.3, "linear"], [15.7, 0.55, "linear"], [21, 0.73, "linear"], [29, 0.87, "linear"], [42, 1, "linear"]];
const CYAN = px([[1560, 60], [1380, 120], [1190, 260], [1070, 420], [985, 590], [950, 696], [973, 775], [1061, 852], [1186, 884], [1310, 868], [1440, 846], [1560, 836]]);
const BLUE_SMALL = [[-8, 6], [40, 14], [84, 40], [96, 78], [70, 108], [22, 118], [6, 146], [30, 176], [76, 178], [108, 196]];
const CYAN_SMALL = [[108, 20], [78, 34], [62, 62], [78, 92], [108, 98]];

/** Headline, identity and scroll row, played once as the loader opens. */
function introduce() {
  const words = [...document.querySelectorAll<HTMLElement>(".hero__title .ln")].map((l) => [...l.querySelectorAll<HTMLElement>(".wd")]);
  const lines = [...document.querySelectorAll<HTMLElement>(".hero__id p")];
  const row = $("[data-hero-row]");
  const label = row.querySelector<HTMLElement>("p")!;
  const crosses = [...row.querySelectorAll<HTMLElement>(".cross")];
  let t = document.querySelector(".loader") ? -1 : 9;
  if (engine.prefs.reduced) t = 9;
  let last = -2;
  const draw = () => {
    words.forEach((ws, i) =>
      ws.forEach((w, j) => {
        const k = ease.out4(range(t, 0.62 + i * 0.13 + j * 0.025, 1.65 + i * 0.13 + j * 0.025));
        w.style.transform = k >= 1 ? "" : `translate3d(0,${((1 - k) * 118).toFixed(1)}%,0) rotate(${((1 - k) * 7).toFixed(2)}deg)`;
      }),
    );
    lines.forEach((l, i) => {
      const k = ease.out3(range(t, 1.1 + i * 0.08, 1.8 + i * 0.08));
      l.style.opacity = String(k);
      l.style.transform = k >= 1 ? "" : `translate3d(0,${((1 - k) * 14).toFixed(1)}px,0)`;
    });
    const k = ease.out3(range(t, 1.15, 1.9));
    label.style.opacity = String(k);
    crosses.forEach((c, i) => {
      const q = ease.out3(range(t, 1.1 + i * 0.1, 1.7 + i * 0.1));
      c.style.transform = `rotate(${((1 - q) * 180).toFixed(0)}deg) scale(${q.toFixed(3)})`;
    });
  };
  const a = engine.on("intro", () => (t = Math.max(t, 0)));
  const b = engine.add((f) => {
    if (t >= 0 && t < 3) t += f.dt;
    if (t !== last) draw();
    last = t;
  }, ORDER.dom);
  return () => {
    a();
    b();
  };
}
