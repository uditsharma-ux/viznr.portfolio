import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import { Header } from "@/components/Header";
import { Shell } from "@/components/Shell";
import { about, profile, SITE } from "@/content/profile";
import { projects } from "@/content/projects";
import { resumeHref } from "@/content/resume";
import "./globals.css";
import "./inner.css";

const onest = localFont({
  src: [{ path: "../fonts/Onest-latin-variable.woff2", weight: "100 900", style: "normal" }],
  variable: "--font-onest",
  display: "swap",
  adjustFontFallback: "Arial",
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || SITE),
  title: { default: profile.title, template: `%s | ${profile.brand}` },
  description: profile.description,
  alternates: { canonical: "/" },
  authors: [{ name: profile.name, url: SITE }],
  openGraph: { type: "website", siteName: profile.brand, title: profile.title, description: profile.description, url: "/", locale: "en_IN", images: [{ url: "/og.jpg", width: 1200, height: 630, alt: "VIZRN: interlocking black, cobalt and grey forms beside the name Udeet Kumar Sharma" }] },
  twitter: { card: "summary_large_image", title: profile.title, description: profile.description, images: ["/og.jpg"] },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#f0f1fa" };

const person = {
  "@context": "https://schema.org",
  "@type": "Person",
  name: profile.name,
  jobTitle: profile.role,
  description: about.copy.join(" "),
  url: SITE,
  email: `mailto:${profile.email}`,
  address: { "@type": "PostalAddress", addressLocality: "Delhi", addressCountry: "IN" },
  sameAs: profile.links.map((l) => l.href),
};

/** Choices the first paint depends on: whether scripts run, and whether project pages travel sideways. */
const FIRST_PAINT = `(function(d){d.classList.remove("no-js");d.classList.toggle("is-wide",d.clientWidth>=812&&!matchMedia("(prefers-reduced-motion: reduce)").matches&&!/[?&]reduced/.test(location.search))})(document.documentElement)`;

const curtains = Object.fromEntries(projects.map((p) => [`data-bg${p.slug}`, p.theme.bg]));

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${onest.variable} no-js`} suppressHydrationWarning {...curtains}>
      <body>
        <script dangerouslySetInnerHTML={{ __html: FIRST_PAINT }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(person) }} />
        <a className="skip" href="#main">
          Skip to content
        </a>
        <Shell />
        <Header resume={resumeHref} />
        <div id="page">{children}</div>
      </body>
    </html>
  );
}
