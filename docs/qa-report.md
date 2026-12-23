# QA report

December 2026. Everything here was checked on a Linux container with four processor cores and **no graphics card**: Chromium drew every WebGL frame in software. That is enough to check what is on the screen, what the scroll does and whether things work. It is not enough to say how smoothly the site runs, so no frame rate is given.

## Result

| Check | Result |
| --- | --- |
| `npm run lint` | No errors or warnings |
| `npm run typecheck` | No errors |
| `npm run build` | 15 static pages |
| `npm test`, against the production build | 48 of 48 pass |

## What the tests cover

| File | Covers |
| --- | --- |
| `content.spec.ts` | Every route as finished HTML: status, one main heading, title, description, canonical, share image, structured data; real 404s; sitemap and robots; no phone number; no résumé link while the file is missing; every local link and picture resolves |
| `scroll.spec.ts` | Length of the shot; scrolling back gives exactly the same positions as scrolling forward, at nine points; wheel and a fast throw from end to end; keyboard and in-page links |
| `interaction.spec.ts` | Menu, focus and Escape; opening a project and Back to the same position; next page by pushing on and by click; sound choice remembered; showreel play, pause, seek, mute and close; copy email; the LINGUISTICS demo |
| `fallback.spec.ts` | Reduced motion, no WebGL, failed models and textures, no JavaScript |
| `layout.spec.ts` | Every route at ten window sizes from 360 × 800 to 1920 × 1080, one of them a landscape phone, without sideways overflow, and axe for WCAG 2.0, 2.1 and 2.2 at A and AA |
| `phone.spec.ts` | The menu by touch, target sizes, stacked sections |

## Page loads

`node scripts/measure.mjs`, production build, served and loaded on the same machine, no network throttling. Your visitors have a network and a graphics card, so treat these as relative.

| | Desktop, 1440 × 900 | Phone, emulated Pixel 7 | Target |
| --- | --- | --- | --- |
| Largest contentful paint | 120 to 628 ms | 104 to 168 ms | under 2.5 s |
| Layout shift | 0 on all six pages | 0 on all six pages | under 0.1 |
| JavaScript, compressed | 448 kB | 378 to 448 kB | |
| Everything, first view | 0.7 to 1.3 MB | 0.6 to 1.2 MB | |

Two cautions. The browser counts text as painted when it is behind the loader, so these times are earlier than what a visitor sees. And the loader itself took 2.5 to 17 s here, almost all of it software drawing of the opening shot; loading and compiling took about 1.7 s on the home page.

**Not measured:** frames per second, interaction delay (INP) and memory on real devices. Check these on a laptop with a graphics card and on two real phones before launch. Chrome's performance panel and [PageSpeed Insights](https://pagespeed.web.dev) on a preview deployment will give them.

The site adapts by itself: three quality tiers, a cap on pixel density, a further drop in resolution when frames run slow, nothing drawn behind the loader, and no drawing in a hidden tab.

## Refinement passes

### 1. Structure and layout

Compared with the reference at the same window size, section by section, for length, margins, grid and order.

- The home page came out at 50,212 px against 50,844 px.
- Several large titles ran off phones or into their neighbours; sizes were set again for narrow windows.
- Projects was 17 px too wide on a landscape phone.
- The name block was dark on dark over the hero on landscape phones.

### 2. Type, colour and content

- About was black on black with reduced motion. This was the most serious defect of the pass.
- Captions on FIZZO were too faint.
- Names read out for project cards and the showreel button did not match the words on them.
- Concept renders were grainy; rendered again and cleaned.

### 3. Motion, WebGL and timing

The journey was compared with the recording at 25 points.

- The web at the end of the tunnel was too even and had a hole in the middle. It is now a cage with dark gaps, a few hot members and a core that burns to white.
- The lens ring was too strong.
- **The showreel's controls ignored the mouse**, because the player inherited a setting from the section around it. Escape also failed to return focus to the button. Both fixed.
- Project pages jumped by 0.6 while loading, because the sideways layout arrived late. It is now chosen before the first paint.
- The hero was being drawn behind the loader, unseen.

## Seen by eye

Films in [`evidence/`](evidence), made by `node scripts/evidence.mjs`. The frame loop is stepped by hand for them, so the movement is true and the speed of the machine does not show. Each has a contact sheet beside it.

| Film | Shows |
| --- | --- |
| `home-medium` | The whole home page in 44 seconds |
| `home-slow` | The move through the tablet's glass |
| `home-fast` | The whole page thrown in 7 seconds |
| `home-reverse` | The immersive sequence backwards |
| `hero-pointer` | The cursor pushing the hero pieces, and its wake |
| `about-medium` | The About page |
| `home-phone` | The home page at 390 × 844 |

Also looked at as stills: all routes on desktop and phone, the home page on a tablet and a landscape phone, the menu, LINGUISTICS with its demo, reduced motion, and the showreel.

## Known limits

- No test with a screen reader, on a real phone, or in Safari or Firefox. The build environment has Chromium only.
- With sound on, browsers wait for the first click or key press before they play anything. That is their rule.
- The showreel does not have captions, as it has no speech. Its text is part of the picture.
- Concept images, the missing résumé, certificate, portrait and project film: see [asset-inventory.md](asset-inventory.md).
