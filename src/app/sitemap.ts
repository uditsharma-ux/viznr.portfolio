import type { MetadataRoute } from "next";
import { SITE } from "@/content/profile";
import { projects } from "@/content/projects";

const base = process.env.NEXT_PUBLIC_SITE_URL || SITE;
export const dynamic = "force-static";
export default function sitemap(): MetadataRoute.Sitemap {
  return ["", "/about", "/projects", "/contact", ...projects.map((p) => `/projects/${p.slug}`)].map((path) => ({ url: `${base}${path}`, changeFrequency: "monthly", priority: path === "" ? 1 : 0.7 }));
}
