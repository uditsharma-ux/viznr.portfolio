export type Project = {
  slug: string;
  name: string;
  disciplines: string[];
  date: string;
  year: string;
  purpose: string;
  work?: string[];
  behance: string;
  live?: string;
  cover: string;
  coverAlt: string;
  /** Page colours, applied inside the project only. */
  theme: { bg: string; ink: string; accent: string; dark: boolean };
  /** True while the imagery is a concept render made for this site. */
  concept: boolean;
};

export const projects: Project[] = [
  {
    slug: "linguistics",
    name: "LINGUISTICS",
    disciplines: ["Product Design", "Interaction Design", "Human-AI Interaction"],
    date: "December 2026",
    year: "2026",
    purpose: "A personal styling studio that turns one sentence into an outfit you can see, question and change.",
    behance: "https://www.behance.net/gallery/260309439/LINGUISTICS-Fashion-Stylist-UIUX-Case-Study",
    live: "https://linguistics-zeta.vercel.app/",
    cover: "/work/linguistics/cover.webp",
    coverAlt: "The LINGUISTICS styling studio with a finished evening look on screen",
    theme: { bg: "#1b1719", ink: "#f3ece1", accent: "#b9455c", dark: true },
    concept: false,
  },
  {
    slug: "moodtune",
    name: "MoodTune",
    disciplines: ["Product Design", "Mobile UX", "Music Discovery"],
    date: "June 2026",
    year: "2026",
    purpose: "A mood-first music discovery experience that helps listeners find music based on how they feel.",
    work: ["User flows", "Wireframing", "Interaction design", "Interactive prototypes"],
    behance: "https://www.behance.net/gallery/250541341/MoodTune-A-Mood-First-Music-Experience",
    cover: "/work/moodtune/cover.webp",
    coverAlt: "Concept render: a tuning dial whose colour field moves from calm blue to warm coral",
    theme: { bg: "#f2b8a0", ink: "#24121c", accent: "#5a1fd0", dark: false },
    concept: true,
  },
  {
    slug: "claris",
    name: "CLARIS",
    disciplines: ["Brand Identity", "Web Design", "Art Direction"],
    date: "July 2026",
    year: "2026",
    purpose: "A minimalist luxury water identity and editorial website concept built around product storytelling.",
    behance: "https://www.behance.net/gallery/252394795/CLARIS-Luxury-Beverage-Branding-Website-Design",
    cover: "/work/claris/cover.webp",
    coverAlt: "Concept render: a clear glass bottle standing in pale light on still water",
    theme: { bg: "#d5dedd", ink: "#10211f", accent: "#2f6a63", dark: false },
    concept: true,
  },
  {
    slug: "fizzo",
    name: "FIZZO",
    disciplines: ["Visual Identity", "Packaging", "Beverage Branding"],
    date: "July – August 2026",
    year: "2026",
    purpose: "A playful beverage identity exploring bold colour, packaging and the personality of a zero-sugar soda brand.",
    behance: "https://www.behance.net/gallery/254317433/FIZZO-Spark-Your-Everyday",
    cover: "/work/fizzo/cover.webp",
    coverAlt: "Concept render: three brightly coloured soda cans tumbling through bubbles",
    theme: { bg: "#ff5a36", ink: "#1d0905", accent: "#ffe14a", dark: false },
    concept: true,
  },
  {
    slug: "visionx",
    name: "VISIONX",
    disciplines: ["Brand Identity", "Sports Eyewear", "3D Animation"],
    date: "July – August 2026",
    year: "2026",
    purpose: "A sports eyewear identity combining a distinctive logo with motion and three-dimensional visual storytelling.",
    behance: "https://www.behance.net/gallery/253496187/VISIONX-SPORTS-EYEWEAR",
    cover: "/work/visionx/cover.webp",
    coverAlt: "Concept render: a wraparound sports visor catching a band of orange light",
    theme: { bg: "#121316", ink: "#f1f2ee", accent: "#ff7a1a", dark: true },
    concept: true,
  },
];

export const projectBySlug = (slug: string) => projects.find((p) => p.slug === slug);
export const nextProject = (slug: string) => projects[(projects.findIndex((p) => p.slug === slug) + 1) % projects.length];
