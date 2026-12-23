# Asset inventory

## Real work, supplied or public

| Asset | Source |
| --- | --- |
| `public/work/linguistics/*` screens, film and garments | The owner's own LINGUISTICS repository and its live demo |
| `public/work/linguistics/cut/*` | Fifteen of the same garment photographs with the backdrop removed (rembg, ISNet), otherwise unchanged |
| `public/textures/hall.webp` | Nine real LINGUISTICS screens and looks on one sheet, packed by `scripts/assets/build_hall.py` |
| Profile, experience, education and skill text | The brief |
| Project names, disciplines, dates and links | The brief and the owner's existing portfolio |

## Made for this site

| Asset | Made with |
| --- | --- |
| Figure, `public/models/figure*.bin` and rig | `scripts/assets/build_figure.py`: signed distance fields, meshed in Python |
| V joint, `public/models/vee*.bin` | `scripts/assets/build_vee.py` |
| Stickers, `public/textures/stickers.webp` | `scripts/assets/render_stickers.mjs` |
| Showreel, preview loop, poster and score | `scripts/assets/showreel/` |
| Stills, share image, touch icon | `scripts/assets/render_stills.mjs`, photographed from the site's own scenes |
| Sound | Synthesised live in `src/engine/sound.ts` |
| Line drawings, seal, icons, logo | SVG in the source |

## Substitutions

These stand in for something that was asked for but not available. Each is labelled on the site.

| Asked for | Status | What is there instead |
| --- | --- | --- |
| MoodTune, CLARIS, FIZZO and VISIONX project images | Not supplied, and Behance blocks automated access | Original concept renders, captioned "Concept render made for this site", from `render_concepts.mjs` and `render_sheets.mjs`. They are not the published case studies |
| `LINGUISTICS-One-Skirt-Two-Plans.mp4` | Not supplied | A new sequence in the showreel and a working demo on the project page |
| Résumé PDF | Not supplied | No link is shown. Add `public/Udeet_Kumar_Sharma_Resume.pdf` and rebuild: the links appear by themselves |
| Google UX certificate file or URL | Not supplied | Text only, with no button |
| Portrait | Not supplied | None, and none was generated |

To replace a concept render, save the real image over the file in `public/work/<project>/` and change the caption in `src/content/details.ts`.

## Fonts

| Font | Licence |
| --- | --- |
| Onest | SIL OFL 1.1, `src/fonts/OFL-Onest.txt` |
| Playfair Display, LINGUISTICS page and showreel only | SIL OFL 1.1, `src/fonts/OFL-Playfair.txt` |

## Not in the repository

Reference recordings and screenshots, credentials, `.env` files, build output and dependencies.
