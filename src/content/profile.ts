export const SITE = "https://viznr.vercel.app";

/**
 * Where this copy is being served from. A preview without an address of its own
 * answers for itself, so its links and share images never point elsewhere.
 */
export const HERE = process.env.NEXT_PUBLIC_SITE_URL || (process.env.VERCEL_ENV === "preview" && process.env.VERCEL_BRANCH_URL ? `https://${process.env.VERCEL_BRANCH_URL}` : SITE);

export const profile = {
  name: "Udeet Kumar Sharma",
  brand: "VIZNR",
  role: "Product Designer & Creative Technologist",
  place: "Delhi, India",
  email: "uditsharma2526@gmail.com",
  headline: "I design digital products that make complex experiences feel simple.",
  title: "Udeet Kumar Sharma — Product Designer & Creative Technologist | VIZNR",
  description:
    "Explore the product design, AI experiences, interaction design and creative development work of Udeet Kumar Sharma, a product designer based in Delhi, India.",
  links: [
    { label: "LinkedIn", href: "https://www.linkedin.com/in/udeetkumarux/" },
    { label: "Behance", href: "https://www.behance.net/udeetsharma" },
    { label: "GitHub", href: "https://github.com/uditsharma-ux" },
  ],
  /**
   * The résumé was not supplied with the brief. Put the PDF at
   * public/Udeet_Kumar_Sharma_Resume.pdf and the build shows the link by itself
   * (see src/content/resume.ts).
   */
  resumeFile: "Udeet_Kumar_Sharma_Resume.pdf",
} as const;

export const nav = [
  { label: "Home", href: "/" },
  { label: "About", href: "/about" },
  { label: "Projects", href: "/projects" },
  { label: "Experience", href: "/about#experience" },
  { label: "Contact", href: "/contact" },
] as const;

export const about = {
  headline: ["Curiosity shapes", "the way I design."],
  copy: [
    "I'm Udeet Kumar Sharma, a product designer based in Delhi, India.",
    "I explore how people interact with digital products and how thoughtful design can make complex tasks easier to understand.",
    "My work spans product design, visual identity, interaction design and creative development.",
    "I'm particularly interested in AI experiences that give people clarity, confidence and control over their decisions.",
  ],
  principles: [
    {
      title: "Start with the decision",
      text: "A brief usually arrives as a solution. I work back to what someone is trying to decide, then design for that decision.",
    },
    {
      title: "Show the reasons",
      text: "If software makes a recommendation, people deserve to see why. Reasons, limits and sources belong in the interface, not in a help page.",
    },
    {
      title: "Build it, then trust it",
      text: "A picture of a screen can't fail. A working product can, and the failures are where the real design is.",
    },
  ],
} as const;

export const experience = [
  {
    company: "LABMANTICS",
    role: "Design Intern",
    dates: "August 2026 – Present",
    text: "Supported design tasks within a professional team.",
  },
  {
    company: "VISUALCODE",
    role: "Co-Founder & Designer",
    dates: "June 2026 – August 2026",
    text: "Delivered 10+ digital and brand projects, from client pitches and creative briefs through final delivery.",
  },
  {
    company: "ALLURE SOCIAL",
    role: "Design Collaborator",
    dates: "May 2026 – July 2026",
    text: "Created branding and graphic design assets aligned with client objectives and brand guidelines.",
  },
] as const;

export const skills = [
  {
    title: "Product design",
    items: ["UX Research", "User Flows", "Interaction Design", "Wireframing", "Prototyping", "Design Systems", "Responsive UI", "Accessibility", "Brand Identity"],
  },
  {
    title: "Design tools",
    items: ["Figma", "Auto Layout", "Components", "Variants", "FigJam", "Adobe Photoshop", "Adobe Illustrator", "Canva", "Blender"],
  },
  { title: "Technical skills", items: ["HTML", "CSS", "Git", "GitHub"] },
  { title: "AI and emerging technology", items: ["Generative AI", "Agentic AI", "Prompt Engineering", "Human-AI Interaction"] },
] as const;

export const developing = {
  title: "Current professional development",
  items: ["Claude Code", "JavaScript", "TypeScript", "React", "API Integration"],
} as const;

export const education = {
  degree: "Bachelor of Computer Applications (BCA)",
  school: "KCC Institute of Technology",
  note: "Expected graduation 2028",
} as const;

export const certification = {
  title: "Google UX Design Professional Certificate",
  issuer: "Google · Coursera",
} as const;
