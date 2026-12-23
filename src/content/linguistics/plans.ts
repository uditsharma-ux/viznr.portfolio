import { alternativesFor, buildLook, composeLooks, type Constraints } from "./compose";
import { getGarment } from "./catalog";
import type { Look, StyleDNA } from "./types";

/** The piece both plans are built around. */
export const SKIRT = "g-maxi-skirt";

const base: Omit<StyleDNA, "occasions" | "palette" | "silhouettes" | "aesthetics"> = { fit: "regular", budgetInr: 12000 };

export const plans = [
  {
    id: "day",
    name: "A presentation",
    ask: "I'm presenting at 10. Keep the skirt, make it look like I mean it.",
    constraints: undefined,
    dna: { ...base, occasions: ["work"], palette: ["ivory", "noir"], silhouettes: ["tailored", "fluid"], aesthetics: ["classic", "minimal"] } as StyleDNA,
  },
  {
    id: "night",
    name: "Then dinner",
    ask: "Same skirt, dinner at 8. Something softer, and it'll be cold.",
    constraints: { requireSlots: ["layer"] } as Constraints,
    dna: { ...base, occasions: ["evening"], palette: ["burgundy", "ivory", "noir"], silhouettes: ["fluid", "voluminous"], aesthetics: ["romantic", "quiet-luxury"] } as StyleDNA,
  },
] as const;

export function compose(dna: StyleDNA, locks: string[], constraints?: Constraints, excluded: string[] = []) {
  return composeLooks({ dna, locks, constraints, excluded, limit: 1 });
}
export { alternativesFor, buildLook, getGarment };
export type { Look, StyleDNA };
