# Transition map

Every hand-over between two states, what drives it, and what happens in reverse. "Scroll" means the position decides the frame, so reversing the scroll reverses the transition exactly.

| From → to | Driver | What happens | Reverse |
| --- | --- | --- | --- |
| Preloader → hero | Loading, then 1.2 s | The V mark turns, grows past the window and becomes the opening; the hero camera falls back through it | Plays once per visit |
| Hero → headline | Scroll | The frame scrolls away; pieces inside get pushed by scroll speed | Yes |
| Headline → film | Scroll | Thumbnail peels, bends and lands full width; duotone gives way to colour; PLAY and REEL part around the button | Yes |
| Film → showreel | Click | Dialog opens on black; Escape, the close button and the end of the dialog all return focus to the button | Yes |
| Film → work | Scroll | Cards arrive bent and flatten; labels scramble, names roll | Bend is by scroll; text effects reset when they leave the window |
| Work → tablet | Scroll | A cyan line draws; the tablet arrives with the page | Yes |
| Tablet → space | Scroll | One camera move through the glass. The page itself is scaled and tilted with it, so there is no cut | Yes |
| Space → words | Scroll | Lines fade up, spread to the window edges, then pass the camera | Yes |
| Words → tunnel | Scroll | Beams light up around the falling figure | Yes |
| Square → web | Scroll | The same beams move to new joints; three palettes hand over on the way | Yes |
| Web → corridor | Scroll | The core burns to white; the corridor resolves out of blur and spin | Yes |
| Corridor → monitor | Scroll | The camera pulls back and the corridor is a picture on a screen | Yes |
| Monitor → landing | Scroll | Cracks spread, the glass breaks, the figure comes through and lands | Yes: the glass closes again |
| Landing → contact line | Scroll | Stickers and letters rise; the figure waves | Yes |
| Finale → footer | Scroll | A white sheet slides over the scene | Yes |
| Any page → next page | Overscroll or click | A bar fills only while you keep pushing at the end; letting go drains it | It drains |
| Any route → any route | Click, back, forward | A curved curtain in the destination's colour rises, the route swaps underneath, the curtain leaves upward | Back returns to the remembered scroll position |
| About: arch → paper | Scroll | The figure walks into the light and the window turns to paper | Yes |
| Sideways sections | Scroll | Vertical scroll becomes horizontal travel; on a phone they stack | Yes |

With reduced motion, or without WebGL, none of these run. Sections stack, stills replace the scenes and routes change without the curtain.
