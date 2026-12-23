# Material library

Every surface is a hand-written GLSL 3 material. There are no texture maps apart from the sticker sheet and project images.

| Material | File | How it works |
| --- | --- | --- |
| Obsidian | `scenes/hero.ts` | Nearly black under a thick clear glaze with a slight ripple; the glaze reflects the room and the neighbouring pieces |
| Anodised cobalt | `scenes/hero.ts` | Blasted metal, edges cut back to bare aluminium |
| Porcelain | `scenes/hero.ts` | Speckled clay, dipped in glaze to a wavering line |
| Titanium | `scenes/hero.ts` | Turning marks along each arm and a trace of heat colour near the ends |
| Cobalt glass | `scenes/hero.ts` | Bent light, stained by the depth it travels, with a bright far edge |
| Ceramic, rubber, metal, visor, lamp (character) | `scenes/figure.ts` | A soft body under a sharp glaze; ribbed joints; anodised trim; coated glass over a dot display that draws the eyes; the head and chest cast soft shadows on the rest |
| Tablet glass and frame | `scenes/journey.ts` | The scene is drawn to a buffer and shown on the screen; corner highlights follow the turn |
| Tunnel beams | `scenes/tunnel.ts` | Joints are placed in the vertex shader, so one mesh is the frame, the hall, the barrel and the web. Each place carries its own light |
| Hall screens and floor | `scenes/tunnel.ts` | Real product screens from one sheet, mirrored in a polished floor |
| Aperture | `scenes/tunnel.ts` | Nine blades worked out per pixel, a knurled barrel, engraved marks |
| Plaster, daylight, lamplight | `scenes/wardrobe.ts` | A trowelled wall; a window's light with leaves in it, the same for wall and clothes |
| Cloth | `scenes/wardrobe.ts` | Photographs that sway from the hanger, with soft shadows that follow the sun |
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
