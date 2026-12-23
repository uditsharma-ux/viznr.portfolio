# Art direction

The second pass over VIZNR 2.0, made on the branch `art-direction` and since merged into `main`. The scroll system, the order of the shot, the glass and the way everything runs backwards are as they were in the reviewed version, which is kept on the branch `checkpoint/vizrn-2.0`.

| Asked for | What changed |
| --- | --- |
| A more sophisticated opening sculpture | Five materials with their own behaviour: glazed obsidian, blasted and anodised cobalt with bare metal edges, porcelain that was dipped in glaze, lathe-turned champagne titanium, and solid cobalt glass that bends light. Machined grooves, sleeved bores, reflections of the neighbouring pieces, one warm key light, one cold light behind |
| A robot that is a designed character | Rebuilt around a V: the crest, the neckline and the notch in each boot. Shorter, sturdier, with a wraparound visor, eyes that look before the head turns, six expressions, uneven blinks and eleven new poses that each mean something. It runs on the arcade's floor |
| Type that does not fight the character | One sentence at a time, on the side the figure leaves free. Words rise into place and leave whole; nothing flies past the edge of the window. The word "interaction" answers when it is pressed |
| A tunnel with places in it | The frame, a dark hall hung with real LINGUISTICS screens, the barrel of a lens whose blades open as you reach them, then the web. Each belongs to a stretch of the tunnel, so it can be seen coming. The lens, the light and the figure's pose change with it |
| LINGUISTICS far more prominent | A chapter of its own under Featured work: one skirt, two plans, one day. See below |
| Glass and reverse kept | Untouched, and covered by the tests |
| A calmer contact scene | Twelve stickers became three. Headline, offer, one button on the left; the character on the right |
| A phone version of its own | Words above, figure below, a wider lens on the sculpture, screens in the hall staggered upwards, the closing button within reach of a thumb |

## The LINGUISTICS chapter

The skirt hangs in a plastered room. Scrolling moves the day from ten in the morning to eight at night: sunlight crosses the wall, turns orange and leaves it to a lamp. The morning outfit gathers around the skirt, leaves, and the evening one arrives. The skirt never does.

- The clock can be dragged. It moves the page, so there is still only one source of truth.
- Any piece except the skirt can be tapped to swap it for the next one that fits the plan and the budget.
- Totals and match scores are worked out by the rules in `src/content/linguistics`, the same as in the product: ₹5,696 and 99 for the presentation, ₹10,296 and 93 for dinner.
- The clothes are the product's own photographs with the backdrops removed (`public/work/linguistics/cut`).

## The character

| Expression | Where |
| --- | --- |
| Delighted | On the tablet, presenting the product, coming through the glass, saying hello |
| Curious | The question; the hall |
| Ready to act | The interaction |
| Startled | Being pulled into the tunnel; the leap; the landing |
| Concentrating | Gliding, diving through the lens, running |
| At rest | In between |

Its materials are ceramic with a clear glaze, ribbed rubber, anodised cobalt, coated glass and one lime lamp that breathes. `scripts/assets/build_figure.py` models it.
