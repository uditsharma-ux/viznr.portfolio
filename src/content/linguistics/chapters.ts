export const flow = [
  ["Say the plan", "One field takes the occasion, the style and the budget in a sentence."],
  ["Check what was understood", "The studio repeats the request back as choices that can be edited."],
  ["See a complete outfit", "Clothes, shoes and layers together, with a live total."],
  ["Ask why", "Each piece shows the points it earned and lost."],
  ["Keep what works", "Lock a piece, swap another. The rest is recomposed around it."],
] as const;

export const decisions = [
  {
    title: "Occasion buttons became one sentence",
    text: "The first version asked people to pick an occasion from a row of buttons. Real plans don't fit on a button, so the buttons went and a sentence took their place.",
  },
  {
    title: "A near miss now says so",
    text: "Asking for black trousers used to return charcoal without a word. Now the studio says it has no black trousers and proposes the closest pair as a question.",
  },
  {
    title: "Too little money is an answer, not an error",
    text: "₹3,000 can't buy a complete outfit from this catalogue. The studio names the lowest total that can, ₹3,397, and offers to raise the budget in one tap.",
  },
] as const;

export const factors = [
  ["Palette", 25, "Is the colour one you chose?"],
  ["Occasion", 25, "Is the piece made for where you're going?"],
  ["Aesthetic", 15, "Does it read the way you described?"],
  ["Silhouette", 15, "Is it the shape you asked for?"],
  ["Fit", 10, "How far is it from the fit you prefer?"],
  ["Saved looks", 10, "Does it relate to what you've kept before?"],
] as const;

export const palette = [
  ["Charcoal", "#1b1719", "#f3ece1"],
  ["Burgundy", "#58252d", "#f3ece1"],
  ["Ivory", "#efe8da", "#1b1719"],
] as const;

export const build = [
  ["Interface", "React and TypeScript"],
  ["Recommendations", "A deterministic rule engine. The same request always gives the same outfit."],
  ["Catalogue", "Twenty sample garments with illustrative prices in rupees"],
  ["Imagery", "AI-generated fashion photography"],
  ["Process", "Claude-assisted development"],
] as const;

export const limits = [
  "No usability study has run yet.",
  "The public demo is rules only. An optional Claude path exists in the code, is switched off, and has been tested against a mock, not live.",
  "Screen readers still need a hands-on pass.",
] as const;
