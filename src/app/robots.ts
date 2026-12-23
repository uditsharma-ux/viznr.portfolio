import type { MetadataRoute } from "next";
import { SITE } from "@/content/profile";

export const dynamic = "force-static";
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/" }, sitemap: `${process.env.NEXT_PUBLIC_SITE_URL || SITE}/sitemap.xml` };
}
