# Reference analysis

What was studied, what was seen, and what was only inferred. The reference is lusion.co as it stood in December 2026. Nothing from it is in this repository: no code, models, textures, films, fonts or sound. Screenshots and the recording were used for study only and are not included.

## What was inspected

| Source | How | Result |
| --- | --- | --- |
| Screen recording, 72.6 s, 1920 × 1032, 30 fps | Every half second as contact sheets, plus frame-by-frame strips of twelve transitions | Full home page, one pass, desktop |
| lusion.co home, 1440 × 900 and 390 × 844 | Headless browser: layout boxes, type sizes, colours, scroll length | Measured |
| lusion.co about, projects, one project | Headless browser, desktop | Measured; screenshots of the opening sections |
| lusion.co menu | Opened at three points of its animation | Measured |

## What could not be inspected

- YouTube `23CSgUr7rvc` and Vimeo `681014454`, `706160609`, `698511251`, `662312889`, `335772224`: the build environment cannot reach either host. None of these films was watched, and nothing here is based on them.
- The Awwwards pages did not load.
- `labs.lusion.co`, `webgl-scroll-sync.lusion.co` and `exp-infinite-passerella.lusion.co` were reachable but were not studied.
- The published Behance case studies for MoodTune, CLARIS, FIZZO and VISIONX answered with a bot check, so their real images could not be used. See [asset-inventory.md](asset-inventory.md).

Not observed on the reference, so designed here without a model to follow: the lower half of its About page in motion, its immersive sequence on a phone, the transition into a project, and tablet widths.

## Measured

| | Reference at 1440 × 900 | This site at 1440 × 900 |
| --- | --- | --- |
| Home length | 50,844 px | 56,058 px, of which 5,760 px is the LINGUISTICS chapter |
| Margins | 5vw | 5vw |
| Grid | 12 columns of 81.6 px, 2vw gutters | Same |
| Page colour | `#f0f1fa` | `#f0f1fa` |
| Primary button | `#2b2e3a` | `#2b2e3a` |
| Quiet button | `rgb(228 230 239)` | `rgb(228 230 239)` |
| Next-page band | `rgb(18 20 22)` | `rgb(18 20 22)` |

## Observed

These were visible frame by frame.

1. **Preloader.** Black. A white mark in the centre sways like a pendulum; a large thin counter sits bottom left. At 100 the mark turns, grows past the frame and becomes the window through which the page appears.
2. **Hero.** One rounded frame almost fills the window. Inside, interlocking glossy pieces in white, black and cobalt drift in a heap and scatter away from the cursor. The heading sits above the frame, small.
3. **Headline pair.** Two very large lines; the second slides sideways as the page moves.
4. **Media expansion.** A small duotone thumbnail peels off the page, bends like cloth and lands as the full-width film. "PLAY REEL" splits around a pill. A thick line in cobalt draws itself behind.
5. **Work grid.** Cards arrive bent, then straighten. Labels scramble into place, titles roll.
6. **Tablet dolly.** A tablet on the page shows a figure in space. The camera pushes through the glass, the horizon falls away, and the page has become the scene.
7. **Words.** Three centred lines in capitals. Each line spreads until it is justified to the window, then the words fly past the camera while the figure shrinks. A faint coloured ring, like lens flare, surrounds it.
8. **Tunnel.** A square corridor of beams and small lights. Its palette moves from near white and mint, through red, to green, then the square opens out into a twisting web of rose and ice blue with a burning core.
9. **White-out.** The core fills the window. Out of white comes a cobalt corridor with a rounded pattern, spinning and blurred, that settles as the figure runs forward.
10. **Monitor.** The corridor turns out to be a picture on a hanging screen. The figure leaps through it; the glass breaks in depth.
11. **Landing.** The figure drops, crouches, stands and waves. Stickers float in. The contact line bounces up letter by letter behind and in front of it. A pill says to keep scrolling.
12. **Footer and next page.** A white footer rises. A dark band below it holds the next page's name and a bar that fills if you push on.

## Inferred

Not visible from outside, so these are engineering guesses that this site answers in its own way: how the tunnel geometry changes shape, whether the figure is keyframed or simulated, how the glass is fractured, and how the reference spends its frame budget.

## What was changed on purpose

| Reference | Here |
| --- | --- |
| Astronaut | An original character built around the V of the name, modelled from signed distance fields |
| Cross-shaped connectors | An original three-armed V joint |
| Planet Earth | A glowing dot-grid horizon |
| Rounded maze pattern in the corridor | A cobalt arcade of many-lobed arches, after those in Delhi's forts |
| Their sticker set | Three of our own: the mark, the work, an invitation |
| Their typeface | Onest, under the SIL Open Font License |
| Client films | LINGUISTICS, and labelled concept art for the other four projects |
| Words that spread and fly past the camera | One sentence at a time beside the character |
| One tunnel in three palettes | Four places: frame, hall, lens, web |
