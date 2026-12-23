# VIZRN

An immersive interactive portfolio by Udeet Kumar Sharma, combining product design, creative development, real-time 3D and motion design.

![Interlocking black, cobalt and grey forms beside the name Udeet Kumar Sharma](public/og.jpg)

## What is in it

- **One continuous shot.** The home page is about sixty windows long. Scrolling moves a single camera from a tablet on the page into open space, through a tunnel with four places in it, along a corridor, out of a breaking monitor and up to the closing line. Scroll back and it plays in reverse, glass included.
- **LINGUISTICS, playable on the home page**: one skirt, two plans, one day. Scroll or drag the clock and the light, the outfit, the total and the score all change.
- **A character of its own**, built around the V of the name.
- **Five projects**, with LINGUISTICS first: a fourteen-part case study and a working demo.
- **About, Projects, Experience, Certification and Contact**, joined end to end: keep scrolling at the bottom of a page to go on to the next.
- **A showreel** made for this site, with its own score and full playback controls.
- **Sound**, synthesised in the browser and off until asked for.
- **A complete site without any of that.** With reduced motion, without WebGL or without JavaScript, every word and link is still there.

Some project images are concept renders made for this site, and say so in their captions. [docs/asset-inventory.md](docs/asset-inventory.md) lists every substitution and how to replace it.

## Stack

Next.js 16 (App Router, fully static), React 19, TypeScript, three.js, GSAP, Lenis, hand-written GLSL, Web Audio, plain CSS, Playwright and axe.

React Three Fiber and Drei are not used. The whole site runs from one frame loop that Lenis, GSAP and WebGL are stepped from by hand, and a second scheduler would have been in the way. No physics or post-processing library is used either; what the site needs is in `src/engine`.

## Run it

Needs Node 22 or newer.

```bash
npm ci
```

```bash
npm run dev
```

Then open http://localhost:3000.

| Script | What it does |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` | Production build |
| `npm run start` | Serves the production build |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript |
| `npm test` | Playwright, against a production build. Run `npm run build` first, and `npx playwright install chromium` once |

There is one optional environment variable, described in [.env.example](.env.example). There are no secrets.

Useful query strings while working: `?q=high`, `?q=medium` or `?q=low` fixes the quality tier, `?reduced` turns motion off and `?nowebgl` turns WebGL off.

## Where things are

```
src/
  app/          Routes, metadata, styles
  components/   Page sections and the scenes that belong to them
  content/      All text, projects and the LINGUISTICS demo data
  engine/       Frame loop, scrolling, navigation, sound, DOM motion
    gl/         Renderer, bloom, pointer wake
      scenes/   Hero, figure, tablet, tunnel, corridor, monitor, finale
  motion/       Timeline and camera keys, as data
  fonts/        Self-hosted fonts and their licences
public/         Models, textures, stills, project media
scripts/        Sources that generate the art, and the measuring scripts
tests/          Playwright
docs/           Analysis, motion, materials, assets, QA, deployment
```

To change words, edit `src/content`. To add the résumé, save it as `public/Udeet_Kumar_Sharma_Resume.pdf` and rebuild.

## Deploy

Every push builds on Vercel, in a project separate from the live site. The addresses, and how to accept a branch or replace the live site, are in [docs/deployment.md](docs/deployment.md).

## Documents

- [Art direction](docs/art-direction.md): what the second pass changed, and why
- [Reference analysis](docs/reference-analysis.md): what was studied, observed and inferred
- [Motion map](docs/motion-map.md), with the keys in [motion-timeline.json](src/motion/motion-timeline.json) and [camera-paths.json](src/motion/camera-paths.json)
- [Transition map](docs/transition-map.md)
- [Material library](docs/material-library.md)
- [Asset inventory](docs/asset-inventory.md)
- [QA report](docs/qa-report.md)
- [Deployment](docs/deployment.md)

## Credits

Design, writing and projects: Udeet Kumar Sharma. 3D models, shaders, stickers, showreel, score and sound were made for this site; their sources are in `scripts` and `src/engine`.

Onest and Playfair Display are used under the SIL Open Font License 1.1. The composition and pacing study lusion.co; none of its code or assets are used.

## Author

Udeet Kumar Sharma, Product Designer & Creative Technologist, Delhi, India

- [LinkedIn](https://www.linkedin.com/in/udeetkumarux/)
- [Behance](https://www.behance.net/udeetsharma)
- [GitHub](https://github.com/uditsharma-ux)

No open-source licence has been chosen, so ordinary copyright applies to the code, design, writing and project work.
