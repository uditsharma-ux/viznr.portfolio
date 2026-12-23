import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import type { CSSProperties } from "react";
import { Footer } from "@/components/Footer";
import { Go } from "@/components/Go";
import { Horizontal } from "@/components/Horizontal";
import { MediaScene } from "@/components/MediaScene";
import { PageStart } from "@/components/PageStart";
import { PageTheme } from "@/components/PageTheme";
import { Arrow, Copy, PillText, Split } from "@/components/Text";
import { details } from "@/content/details";
import { nextProject, projectBySlug, projects } from "@/content/projects";
import { resumeHref } from "@/content/resume";

type Props = { params: Promise<{ slug: string }> };
export const dynamicParams = false;
export const generateStaticParams = () => projects.filter((p) => p.slug !== "linguistics").map(({ slug }) => ({ slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = projectBySlug((await params).slug);
  if (!p) return {};
  return {
    title: p.name,
    description: p.purpose,
    alternates: { canonical: `/projects/${p.slug}` },
    openGraph: { title: `${p.name} | VIZNR`, description: p.purpose, url: `/projects/${p.slug}`, images: [{ url: p.cover, width: 1600, height: 1000, alt: p.coverAlt }] },
  };
}

export default async function ProjectPage({ params }: Props) {
  const p = projectBySlug((await params).slug);
  if (!p) notFound();
  const d = details[p.slug];
  const next = nextProject(p.slug);
  const pics = [
    { src: p.cover, alt: p.coverAlt, w: 1600, h: 1000, kind: "wide", text: d.captions[0] },
    { src: `/work/${p.slug}/tall.webp`, alt: d.tallAlt, w: 1000, h: 1250, kind: "tall", text: d.captions[1] },
    { src: d.sheet, alt: d.sheetAlt, w: 1600, h: 1000, kind: "mid", text: d.captions[2] },
  ];
  return (
    <>
      <PageStart />
      <PageTheme bg={p.theme.bg} />
      <MediaScene flat />
      <main id="main" className={`detail${p.theme.dark ? " on-dark" : ""}`} data-tone={p.theme.dark ? "dark" : "light"} style={{ "--bg": p.theme.bg, "--ink": p.theme.ink, "--accent": p.theme.accent } as CSSProperties}>
        <Horizontal label={p.name}>
          <div className="detail__intro">
            <Go href="/projects" className="back">
              <Arrow />
              <span>All projects</span>
            </Go>
            <Split as="h1" className="detail__name" lines={[p.name]} letters fx="letters" enter />
            <div className="detail__cols">
              <div className="detail__lead">
                <p className="copy">{p.purpose}</p>
                <a className="pill pill--fill" href={p.behance} target="_blank" rel="noreferrer">
                  <PillText>See it on Behance</PillText>
                </a>
              </div>
              <dl>
                <div>
                  <dt>Disciplines</dt>
                  {p.disciplines.map((x) => (
                    <dd key={x}>{x}</dd>
                  ))}
                </div>
                {p.work && (
                  <div>
                    <dt>Work</dt>
                    {p.work.map((x) => (
                      <dd key={x}>{x}</dd>
                    ))}
                  </div>
                )}
                <div>
                  <dt>Date</dt>
                  <dd>{p.date}</dd>
                </div>
              </dl>
            </div>
            <p className="detail__hint" aria-hidden="true">
              Scroll to explore <Arrow />
            </p>
          </div>
          {pics.map((m, i) => (
            <figure key={m.src} className={`pic pic--${m.kind}`}>
              <div className="pic__box" data-media={m.src}>
                <Image src={m.src} alt={m.alt} width={m.w} height={m.h} sizes={m.kind === "wide" ? "80vw" : "50vw"} priority={i === 0} />
              </div>
              <figcaption>
                <span>{m.text}</span>
                <span>Concept render made for this site</span>
              </figcaption>
            </figure>
          ))}
          <div className="detail__close">
            <Copy className="detail__statement">{d.lead}</Copy>
            <p className="copy">{d.close}</p>
            <a className="pill pill--fill" href={p.behance} target="_blank" rel="noreferrer">
              <PillText>Open the case study</PillText>
            </a>
          </div>
        </Horizontal>
      </main>
      <Footer next={{ href: `/projects/${next.slug}`, name: next.name, kicker: "Keep scrolling\nfor the next project" }} resume={resumeHref} />
    </>
  );
}
