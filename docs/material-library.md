# Material library

Every surface is a hand-written GLSL 3 material. There are no texture maps apart from the sticker sheet and project images.

| Material | File | How it works |
| --- | --- | --- |
| Lacquer (hero joints) | `scenes/hero.ts` | Near-black, cobalt and pale grey. One soft key light, a cool fill, a tight highlight, and shadow and occlusion worked out from the neighbouring pieces |
| Shell, soft joints, visor (figure) | `scenes/figure.ts` | Two-lobe highlight on ivory shell, rubber at the joints, seam lines from geometry, glass visor with a drawn face that changes expression |
| Tablet glass and frame | `scenes/journey.ts` | The scene is drawn to a buffer and shown on the screen; corner highlights follow the turn |
| Tunnel beams | `scenes/tunnel.ts` | Joints are placed in the vertex shader, so one mesh is both the corridor and the web. Light runs along four rails; in the web a few members run hot |
| Interface lights | `scenes/tunnel.ts` | Instanced quads that turn out to be toggles, text rows and frames when they pass close |
| Core | `scenes/tunnel.ts` | Radial glow with moving cells, additive, drawn behind the web |
| Cobalt arcade | `scenes/corridor.ts` | Many-lobed arches; daylight comes through each opening and lands on the floor and far wall in the shape of the arch |
| Breaking glass | `scenes/monitor.ts` | A pane cut ahead of time into shards that radiate from the point of impact. Each follows a path that depends only on the shatter clock, so scrolling back rebuilds the glass |
| Stickers | `scenes/finale.ts` | White die-cut edge, a vinyl sheen that follows the pointer, and a curl that flattens as each one lands |
| Paper cards and film | `scenes/planes.ts` | A plane that bends with speed and position; duotone mix |
| Ribbon | `scenes/ribbon.ts` | Constant-width line that draws itself along a curve |
| Spark arch | `scenes/about.ts` | 30,000 points that fly from noise to a five-lobed arch |
| Bloom | `bloom.ts` | Down and up sampling chain, 4 to 6 levels by quality tier |
| Film finish | `scenes/journey.ts` | Zoom and spin blur, slight colour fringing, grain, lens ring |

Colours are listed in `src/app/globals.css`. Cobalt `#2a24ec` and lime `#c1ff00` are the only accents outside project pages. Burgundy, ivory and charcoal belong to LINGUISTICS and stay inside that page.
