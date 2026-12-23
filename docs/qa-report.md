# QA report

December 2026, for the art direction pass, since merged into `main`. The version reviewed before it is on `checkpoint/vizrn-2.0`.

Everything here was checked on a Linux container with four processor cores and **no graphics card**: Chromium drew every WebGL frame in software. That is enough to check what is on the screen, what the scroll does and whether things work. It is not enough to say how smoothly the site runs, so no frame rate is given.

## Result

| Check | Result |
| --- | --- |
| `npm run lint` | No errors or warnings |
| `npm run typecheck` | No errors |
| `npm run build` | 15 static pages |
| `npm test`, local production build | 51 of 51 pass |
| The same suite against the deployed preview | 51 of 51 pass |

## What the tests cover

| File | Covers |
| --- | --- |
| `content.spec.ts` | Every route as finished HTML: status, one main heading, title, description, canonical, share image, structured data; real 404s; sitemap and robots; no phone number; no résumé link while the file is missing; the brand spelled VIZNR in every page, script and wordmark; every local link and picture resolves |
| `scroll.spec.ts` | Length of the shot; scrolling back gives exactly the same positions as scrolling forward, at thirteen points; wheel and a fast throw from end to end; keyboard and in-page links |
| `interaction.spec.ts` | Menu, focus and Escape; opening a project and Back to the same position; next page by pushing on and by click; sound choice remembered; showreel play, pause, seek, mute and close; the flagship's clock, totals and swaps; copy email; the LINGUISTICS demo |
| `fallback.spec.ts` | Reduced motion, no WebGL, failed models and textures, a graphics context that is taken away and given back, no JavaScript |
| `layout.spec.ts` | Every route at ten window sizes from 360 × 800 to 1920 × 1080, one of them a landscape phone, without sideways overflow, and axe for WCAG 2.0, 2.1 and 2.2 at A and AA |
| `phone.spec.ts` | The menu by touch, target sizes, stacked sections |

## Loading

Time until everything the opening shot needs has arrived and compiled, on the deployed copies, with the connection held to the speed shown. One run each, from a data centre, so read them as a comparison.

| | Reviewed version | This version |
| --- | --- | --- |
| Desktop, 20 Mbps | 1.7 s | 1.5 s |
| Phone, fast 4G, 9 Mbps | 1.6 s | 1.6 s |
| Phone, slow 4G, 1.6 Mbps | 7.0 s | 7.0 s |

About a second of opening animation follows. Pictures from later in the page load after it, in the order they are reached.

Layout shift is 0 on all six pages measured, on desktop and phone. The browser reports the largest contentful paint at 0.2 to 0.4 s on the deployed copy, but it counts text that is still behind the loader, so the times above are the honest ones.

## Scrolling

| Script work per frame, whole home page | Reviewed version | This version |
| --- | --- | --- |
| Desktop, 95 of 100 frames under | 0.9 ms | 1.0 ms |
| Phone, 95 of 100 frames under | 0.7 ms | 0.8 ms |
| Slowest single frame | 6.6 ms | 7.9 ms |

A frame at 60 Hz has 16.7 ms. The drawing itself could only be compared, in software, scene against scene: the opening sculpture costs 6% less than before despite its new materials, the closing scene 22% less, and the others stay within about 12% either way.

**Not measured:** frames per second, interaction delay (INP), memory and heat on real devices. These need a real graphics card. The site adapts by itself: three quality tiers, a cap on pixel density, a further drop in resolution when frames run slow, nothing drawn behind the loader and no drawing in a hidden tab.

## Defects found and fixed in this pass

- **Undefined maths in five shaders.** Negative numbers were raised to a power, which graphics cards are free to answer differently. A sticker ballooned here; on some phones it could have vanished. Two of the five were already in the reviewed version.
- **A lost graphics context froze the page on black.** Phones take it from pages in the background. Drawing now resumes when it comes back, and the still page takes over if it does not.
- New pictures held up the opening by 0.7 s on fast 4G and 2.8 s on slow 4G. They now load afterwards.
- The new sculpture cost half as much again as the old one. It now lights each pixel once and only looks at its nearest neighbours.
- After a long jump, scenes above kept leftover states. They now settle on their first or last frame.
- The white-out turned grey before it turned white.
- The closing button leaked onto every phone screen, and the headline landed on the character's face.
- The skirt's spoken name did not match its label.

## A false alarm worth recording

The keyboard test failed now and then. It turned out that a browser drops scroll keys on *any* page whose frames take a quarter of a second, which is what software drawing costs here: an empty test page lost 9 of 18, this site lost none of 18 without WebGL. The test now runs where frames are light, and passed 21 times out of 21.

## Seen by eye

Films in [`evidence/`](evidence), made by `node scripts/evidence.mjs`. The frame loop is stepped by hand for them, so the movement is true and the speed of the machine does not show. Each has a contact sheet beside it.

| Film | Shows |
| --- | --- |
| `home-medium` | The whole home page in 50 seconds |
| `flagship` | One skirt, two plans, one day |
| `home-slow` | The three sentences and the way into the tunnel |
| `home-fast` | The whole page thrown in 7 seconds |
| `home-reverse` | The immersive sequence backwards |
| `hero-pointer` | The cursor pushing the hero pieces, and its wake |
| `about-medium` | The About page |
| `home-phone` | The home page at 390 × 844 |

## Known limits

- No test with a screen reader, on a real phone, or in Safari or Firefox. The build environment has Chromium only.
- With sound on, browsers wait for the first click or key press before they play anything. That is their rule.
- The showreel does not have captions, as it has no speech. Its text is part of the picture.
- Concept images, the missing résumé, certificate, portrait and project film: see [asset-inventory.md](asset-inventory.md).
