# Motion map

One motion language: things have weight, they arrive late and settle once, and the scroll position decides where they are.

## The clock

- `src/engine/engine.ts` owns the only `requestAnimationFrame` loop. Lenis and GSAP are both stepped by hand from it. Order per frame: page, DOM, scenes, draw.
- Scroll position is the source of truth. Velocity only adds secondary motion: drag on limbs, streaks in the tunnel, bend in the cards, push in the hero.
- All smoothing uses `damp(a, b, rate, dt)`, which gives the same curve at 30, 60 and 144 Hz.
- The home sequence is timed in window heights since the start of the "goal" section, called `s`. Its keys are data: [`motion-timeline.json`](../src/motion/motion-timeline.json) and [`camera-paths.json`](../src/motion/camera-paths.json).

## Values

| Use | Value |
| --- | --- |
| Smooth scrolling | Lenis, lerp 0.092 per 60 Hz frame |
| Main ease | `cubic-bezier(.35, 0, 0, 1)` for state changes, `cubic-bezier(.16, 1, .3, 1)` for arrivals; `out3` and `out4` in script |
| Camera moves | `inOut` keys, linear while travelling |
| Hover | 0.3 to 0.65 s |
| Route curtain | 0.8 s up, 0.85 s away |
| Letter stagger | 0.03 to 0.05 s, or its equivalent in scroll |

## Home

| `s` (window heights) | Chapter | Camera | Figure | Page |
| --- | --- | --- | --- | --- |
| before 0 | Hero, headline, film, work | Hero camera reacts to the pointer | none | Native flow |
| 0 to 3.7 | Tablet | Moves through the glass from 2.2 to 3.7 | Floats, opens its arms | Page scales and turns with the tablet |
| 3.7 to 14.8 | Void | Pulls back from 2.2 to 17.6 units | Turns, gathers, drifts | Lines appear at 6, spread at 9.4, pass the camera by 13.1 |
| 14.8 to 29 | Square tunnel | Travels 96 units, slight sway | Tumbles through seven poses | none |
| 29 to 35.8 | Web | Travel triples, roll reaches 4.4 rad | Silhouette against the core | none |
| 35.8 to 40.8 | Corridor | Spin and blur unwind | Runs in from 40 units away | none |
| 40.8 to 44.5 | Monitor | Pulls back, shakes when the glass goes | Leaps at 41, bursts at 43.5 | none |
| 44.5 to 45.6 | Landing | Drops with the figure | Falls, crouches, settles | Pill rises |
| 45.6 to 47.8 | Finale | Holds | Stands, waves | Letters bounce up, stickers drift |

## DOM effects

Written as `data-fx` on the element and tied to its place in the window. All of them run backwards.

| Name | Used for |
| --- | --- |
| `title` | Large headings: letters rise out of a mask |
| `stagger` | Section headings |
| `letters` | Page titles |
| `copy` | Paragraphs: words darken as they are read |
| `rise` | Small blocks |
| `crosses` | The row of plus signs, which turn as they pass |
| `scramble` | Card labels |
| `roll` | Card titles |
| `draw` | Line drawings |
| `bars` | Score bars in the LINGUISTICS study |

## The twenty techniques in the brief

| Technique | Where |
| --- | --- |
| Camera dolly | Hero opening, tablet, monitor, landing |
| Spline navigation | Keyed camera paths through tunnel and corridor |
| Perspective transformation | The page turning with the tablet |
| Geometry fragmentation | Monitor glass |
| Object assembly | Sparks forming the arch on About |
| Material deformation | Film thumbnail, cards |
| Refraction | Partly. The pointer's wake bends the whole picture like a lens, and the broken glass shifts colour with angle. Light is not traced through the glass |
| Fluid displacement | Pointer trail over the hero and scenes |
| Velocity distortion | Tunnel streaks, card bend |
| Reactive cursor physics | Hero pieces, stickers |
| Typographic depth | Words passing the camera |
| Foreground occlusion | The figure in front of and behind the finale line |
| Scroll-synced video | Not used: the films play on their own clock. The reference scenes that look like video are live 3D, and so are these |
| Fullscreen media expansion | Film section |
| Horizontal navigation | About principles, project pages |
| Lighting transitions | Tunnel palettes, monitor light on the figure |
| Texture displacement | Card and film surfaces |
| Project transitions | Curtain in the project's colour |
| Reversible timelines | All of the above marked "scroll"; tested in `tests/scroll.spec.ts` |
| Continuous navigation | Next-page band on every page |
