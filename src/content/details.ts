/**
 * What each concept page may say. The text stays within what was supplied for
 * the project; the pictures are concept renders made for this site and are
 * captioned that way. The finished case studies are on Behance.
 */
export type Detail = { lead: string; sheet: string; sheetAlt: string; tallAlt: string; captions: [string, string, string]; close: string };

export const details: Record<string, Detail> = {
  moodtune: {
    lead: "Most music apps ask what you want to hear. MoodTune starts with how you feel.",
    sheet: "/work/moodtune/sheet.webp",
    sheetAlt: "Three concept screens. The same mood dial set to restless, hopeful and calm, each with its own colour.",
    tallAlt: "Concept render: a phone showing the mood dial set to Hopeful",
    captions: ["A mood is a position between two colours, so choosing one is a turn of a dial.", "The dial reads the mood back in words before any music plays.", "Restless, hopeful, calm. One control, three states."],
    close: "The full case study is on Behance.",
  },
  claris: {
    lead: "Water has nothing to hide behind, so the identity doesn't either.",
    sheet: "/work/claris/sheet.webp",
    sheetAlt: "Concept sheet: the CLARIS mark, a circle divided by a calm water line, with its construction grid",
    tallAlt: "Concept render: the CLARIS bottle seen from slightly above, standing in shallow water",
    captions: ["Clear glass, one mark, a lot of quiet.", "The label is printed straight on the glass. The product does the colouring.", "A circle and a waterline. The mark is drawn from both."],
    close: "The full case study is on Behance.",
  },
  fizzo: {
    lead: "A zero-sugar soda still has to taste like fun before anyone opens it.",
    sheet: "/work/fizzo/sheet.webp",
    sheetAlt: "Concept sheet: three flat FIZZO can labels in red, cobalt and yellow",
    tallAlt: "Concept render: one red FIZZO can against yellow, surrounded by bubbles",
    captions: ["Loud colour, thick outlines, a wordmark that won't sit straight.", "The wave carries from can to can, so a shelf of them joins up.", "One layout, three moods."],
    close: "The full case study is on Behance.",
  },
  visionx: {
    lead: "Eyewear for people who are already moving when they put it on.",
    sheet: "/work/visionx/sheet.webp",
    sheetAlt: "Concept sheet: the VISIONX wordmark with an X built from two crossing lenses",
    tallAlt: "Concept render: the visor from the side, lens lit in orange and magenta",
    captions: ["One unbroken lens, wrapped like a windscreen.", "The frame is almost nothing. The light does the branding.", "The X is two lenses crossing."],
    close: "The full case study is on Behance.",
  },
};
