import type { MetadataRoute } from "next";
import { HERE } from "@/content/profile";

export const dynamic = "force-static";
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/" }, sitemap: `${HERE}/sitemap.xml` };
}
