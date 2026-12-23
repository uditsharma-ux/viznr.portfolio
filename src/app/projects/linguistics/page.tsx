import type { Metadata } from "next";
import localFont from "next/font/local";
import Image from "next/image";
import type { CSSProperties } from "react";
import { Footer } from "@/components/Footer";
import { Go } from "@/components/Go";
import { Horizontal } from "@/components/Horizontal";
import { MediaScene } from "@/components/MediaScene";
import { PageStart } from "@/components/PageStart";
import { PageTheme } from "@/components/PageTheme";
import { Demo } from "@/components/project/Demo";
import { Arrow, Copy, PillText, Split } from "@/components/Text";
import { build, decisions, factors, flow, limits, palette } from "@/content/linguistics/chapters";
import { projectBySlug } from "@/content/projects";
import { resumeHref } from "@/content/resume";

const playfair = localFont({ src: "../../../fonts/playfair-display-latin-wght-normal.woff2", weight: "400 900", variable: "--font-playfair", display: "swap" });
const p = projectBySlug("linguistics")!;
const M = "/work/linguistics";

export const metadata: Metadata = {
  title: "LINGUISTICS, Personal Styling Studio",
  description: p.purpose,
  alternates: { canonical: "/projects/linguistics" },
  openGraph: { title: "LINGUISTICS, Personal Styling Studio | VIZNR", description: p.purpose, url: "/projects/linguistics", images: [{ url: p.cover, width: 1920, height: 1080, alt: p.coverAlt }] },
};

const disciplines = ["Product Design", "UI/UX Design", "Interaction Design", "Design Systems", "Creative Development", "Human-AI Interaction"];

function Pic({ src, alt, w, h, className = "", sizes = "90vw", film, drift }: { src: string; alt: string; w: number; h: number; className?: string; sizes?: string; film?: string; drift?: number }) {
  return (
    <div className={`pic__box ${className}`} data-media={src} data-fit="exact" data-film={film} data-drift={drift} style={{ aspectRatio: `${w} / ${h}` }}>
      <Image src={src} alt={alt} width={w} height={h} sizes={sizes} />
    </div>
  );
}

export default function Linguistics() {
  return (
    <>
      <PageStart />
      <PageTheme bg={p.theme.bg} />
      <MediaScene flat />
      <main id="main" className={`detail ling on-dark ${playfair.variable}`} data-tone="dark" style={{ "--bg": p.theme.bg, "--ink": p.theme.ink, "--accent": "#d9667b" } as CSSProperties}>
        <Horizontal label="Introduction, the problem and the challenge">
          <div className="ling__open">
            <Go href="/projects" className="back">
              <Arrow />
              <span>All projects</span>
            </Go>
            <Split as="h1" className="ling__name" lines={["Linguistics"]} letters fx="letters" enter />
            <div className="detail__cols">
              <div className="detail__lead">
                <p className="copy">Getting dressed starts with a simple question. What should I wear?</p>
                <p className="copy">Linguistics turns that question into an interactive styling experience where people can describe their plans, explore recommendations and refine an outfit without starting over.</p>
                <a className="pill pill--fill" href={p.live} target="_blank" rel="noreferrer">
                  <PillText>Launch project</PillText>
                </a>
              </div>
              <dl>
                <div>
                  <dt>Personal Styling Studio</dt>
                  <dd>{p.date}</dd>
                </div>
                <div>
                  <dt>Disciplines</dt>
                  {disciplines.map((x) => (
                    <dd key={x}>{x}</dd>
                  ))}
                </div>
              </dl>
            </div>
            <p className="detail__hint" aria-hidden="true">
              Scroll to explore <Arrow />
            </p>
          </div>
          <figure className="pic pic--full">
            <Pic src={p.cover} alt={p.coverAlt} w={1920} h={1080} film={`${M}/film.mp4`} />
          </figure>
          <div className="ling__say">
            <h2 className="ling__chapter">An everyday problem</h2>
            <Copy className="ling__quote">People know where they&apos;re going. Turning that into a complete outfit, one that suits their taste and their budget, is the hard part.</Copy>
          </div>
          <figure className="pic pic--tall">
            <Pic src={`${M}/look-evening.webp`} alt="Flat lay of an evening look: burgundy slip dress, leather jacket, belt and ballet flats" w={600} h={800} sizes="50vw" />
          </figure>
          <div className="ling__say">
            <h2 className="ling__chapter">The design challenge</h2>
            <Copy className="ling__quote">Shopping usually offers two poor answers.</Copy>
            <p className="copy">Search and filters return thousands of items and leave the assembling to you. A general chatbot describes an outfit in prose, ignores the budget and gives you nothing to adjust.</p>
          </div>
          <figure className="pic pic--tall">
            <Pic src={`${M}/look-business-casual.webp`} alt="Flat lay of a business casual look: linen blazer, white shirt and charcoal trousers" w={600} h={800} sizes="50vw" />
          </figure>
        </Horizontal>

        <section className="ling__think wrap">
          <h2 className="ling__chapter">Product thinking</h2>
          <Split as="p" className="ling__big" lines={["Chat is how you ask.", "The outfit is the answer,", "and it stays on screen."]} />
          <p className="copy" data-fx="rise">
            Inspiration leaves people with disconnected decisions. So the product keeps one object in view, the outfit, and every sentence, score and swap acts on it.
          </p>
        </section>

        <section className="ling__flow wrap">
          <h2 className="ling__chapter">User flow</h2>
          <ol>
            {flow.map(([t, x]) => (
              <li key={t} data-fx="rise">
                <h3>{t}</h3>
                <p>{x}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="ling__choices wrap">
          <div className="ling__shot">
            <Pic src={`${M}/detail-miss.webp`} alt="The studio explains that it has no black trousers and offers charcoal ones instead" w={800} h={1480} sizes="(max-width: 811px) 70vw, 34vw" drift={0.12} />
          </div>
          <div>
            <h2 className="ling__chapter">Interaction decisions</h2>
            {decisions.map((d) => (
              <article key={d.title} data-fx="rise">
                <h3>{d.title}</h3>
                <p className="copy">{d.text}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="ling__system">
          <div className="wrap">
            <h2 className="ling__chapter">Visual design system</h2>
            <Split as="p" className="ling__big" lines={["Quiet enough", "for the clothes."]} />
          </div>
          <ul className="ling__swatches">
            {palette.map(([n, bg, ink]) => (
              <li key={n} style={{ background: bg, color: ink }}>
                <span>{n}</span>
                <span>{bg}</span>
              </li>
            ))}
          </ul>
          <div className="ling__type wrap">
            <p aria-hidden="true">Aa</p>
            <p className="copy">Playfair Display speaks for the brand. A plain sans does everything that has to be read quickly: prices, reasons, controls. The palette comes from the photography, not the other way round.</p>
          </div>
        </section>

        <section className="ling__main wrap">
          <h2 className="ling__chapter">The main interface</h2>
          <Pic src={`${M}/screen-studio.webp`} alt="The studio. The conversation is on the left, the finished outfit in the middle with a live total, and editable style choices on the right" w={2200} h={1375} />
          <div className="ling__notes">
            <p className="copy">Left, the conversation. It says what was understood and what it couldn&apos;t do.</p>
            <p className="copy">Centre, the outfit. Every piece has a price, a lock and alternatives, and the total is always live.</p>
            <p className="copy">Right, the choices behind it. Change one and the outfit follows.</p>
          </div>
        </section>

        <section className="ling__score wrap">
          <div>
            <h2 className="ling__chapter">Recommendation explanations</h2>
            <Copy className="ling__quote">Points come from visible factors. They are never dressed up as confidence.</Copy>
            <p className="copy">Six factors add up to 100. Leave one blank and the others are re-weighted, so nobody is marked down for a question they didn&apos;t answer.</p>
          </div>
          <ul data-fx="bars">
            {factors.map(([n, v, q]) => (
              <li key={n}>
                <span className="n">{n}</span>
                <span className="q">{q}</span>
                <span className="v">{v}</span>
                <i aria-hidden="true">
                  <b data-bar style={{ width: `${v * 4}%` }} />
                </i>
              </li>
            ))}
          </ul>
        </section>

        <section className="ling__demo" data-tone="light">
          <div className="wrap">
            <h2 className="ling__chapter">Lock and swap</h2>
            <Split as="p" className="ling__big" lines={["One skirt.", "Two plans."]} />
            <p className="copy ling__try">Try it. The skirt is locked in both plans, and everything else is styled around it by the same rules the live studio uses. Unlock it, swap a piece or squeeze the budget.</p>
            <Demo />
          </div>
        </section>

        <section className="ling__phones wrap">
          <h2 className="ling__chapter">Responsive experience</h2>
          <Split as="p" className="ling__big" lines={["One hand,", "same control."]} />
          <div>
            {[
              ["phone-home", "Home on a phone, with the request field in reach of a thumb"],
              ["phone-chat", "The conversation on a phone, with the understood request listed back"],
              ["phone-look", "The outfit on a phone, with lock and alternatives on every piece"],
              ["phone-dna", "Style choices on a phone, as large toggles"],
            ].map(([f, alt], i) => (
              <div key={f}>
                <Pic src={`${M}/${f}.webp`} alt={alt} w={780} h={1688} sizes="(max-width: 811px) 44vw, 21vw" drift={[0.02, 0.14, 0.05, 0.19][i]} />
              </div>
            ))}
          </div>
        </section>

        <section className="ling__tech wrap">
          <h2 className="ling__chapter">Technical implementation</h2>
          <dl>
            {build.map(([t, x]) => (
              <div key={t} data-fx="rise">
                <dt>{t}</dt>
                <dd>{x}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="ling__next wrap">
          <div>
            <h2 className="ling__chapter">Limitations</h2>
            <ul>
              {limits.map((l) => (
                <li key={l} className="copy">
                  {l}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="ling__chapter">Next step</h2>
            <Copy className="ling__quote">Ask first-time users to build a work look, lock one piece and recover from a budget that&apos;s too low. Then fix what trips them.</Copy>
          </div>
        </section>

        <section className="ling__out wrap">
          <Split as="h2" className="ling__big" lines={["Go on,", "ask it something."]} />
          <div className="ling__links" data-fx="rise">
            <a className="pill pill--fill" href={p.live} target="_blank" rel="noreferrer">
              <PillText>Open the live studio</PillText>
            </a>
            {/* The original site, which keeps its own address and its old spelling. */}
            <a className="pill pill--fill" href="https://vizrn.vercel.app/projects/linguistics" target="_blank" rel="noreferrer">
              <PillText>Earlier case study</PillText>
            </a>
            <a className="pill pill--fill" href={p.behance} target="_blank" rel="noreferrer">
              <PillText>See it on Behance</PillText>
            </a>
          </div>
        </section>
      </main>
      <Footer next={{ href: "/projects/moodtune", name: "MoodTune", kicker: "Keep scrolling\nfor the next project" }} resume={resumeHref} />
    </>
  );
}
