import type { Metadata } from "next";
import { AboutScene } from "@/components/about/AboutScene";
import { Experience } from "@/components/about/Experience";
import { Footer } from "@/components/Footer";
import { Horizontal } from "@/components/Horizontal";
import { MediaScene } from "@/components/MediaScene";
import { PageStart } from "@/components/PageStart";
import { Copy, Crosses, Logo, Split } from "@/components/Text";
import { about, certification, developing, education, profile, skills } from "@/content/profile";
import { resumeHref } from "@/content/resume";

export const metadata: Metadata = {
  title: "About",
  description: about.copy.slice(0, 2).join(" "),
  alternates: { canonical: "/about" },
};

export default function About() {
  return (
    <>
      <PageStart />
      <AboutScene />
      <MediaScene flat />
      <main id="main" className="about">
        <section className="sky on-dark" data-about data-tone="dark" aria-label="Introduction">
          <div className="sky__pin">
            <p className="sky__first" data-first>
              {profile.role}
              <br />
              {profile.place}
            </p>
            <div className="sky__mark" data-mark aria-hidden="true">
              <Logo />
            </div>
          </div>
          <div className="sky__hold">
            <div className="sky__say" data-say data-stick>
            <Split as="h1" className="sky__head" lines={about.headline} />
            <Copy className="sky__copy">{`${about.copy[0]} ${about.copy[1]}`}</Copy>
            <Crosses />
            </div>
          </div>
        </section>

        <Horizontal label="How I work" className="about__rail">
          <div className="rail__intro">
            <Split as="h2" className="l" lines={["Work that", "explains itself"]} />
            <Copy>{about.copy[2]}</Copy>
            <Copy>{about.copy[3]}</Copy>
          </div>
          {about.principles.map((x, i) => (
            <article key={x.title} className={`rail__card rail__card--${i}`}>
              <Glyph i={i} />
              <h3>{x.title}</h3>
              <p className="copy">{x.text}</p>
            </article>
          ))}
          <div className="rail__end">
            <Split as="p" className="xl" lines={["Clarity,", "confidence,", "control."]} />
          </div>
        </Horizontal>

        <section className="about__xp wrap" id="experience" aria-labelledby="xp-title">
          <Split as="h2" id="xp-title" className="xl" lines={["Experience"]} />
          <Experience />
        </section>

        <section className="about__skills wrap" aria-labelledby="sk-title">
          <Split as="h2" id="sk-title" className="xl" lines={["Area of", "practice"]} slide={1} />
          <div className="sk">
            {skills.map((s) => (
              <section key={s.title} data-fx="rise">
                <h3>{s.title}</h3>
                <ul>
                  {s.items.map((i) => (
                    <li key={i}>{i}</li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
          <div className="dev">
            <h3>{developing.title}</h3>
            <p>{developing.items.join(", ")}</p>
          </div>
        </section>

        <section className="about__edu wrap" aria-label="Education and certification">
          <div className="edu">
            <h2>Education</h2>
            <p className="edu__big">{education.degree}</p>
            <p className="copy">
              {education.school}
              <br />
              {education.note}
            </p>
          </div>
          <div className="cert">
            <Seal />
            <h2>Certification</h2>
            <p className="edu__big">{certification.title}</p>
            <p className="copy">{certification.issuer}</p>
          </div>
        </section>
      </main>
      <Footer next={{ href: "/projects", name: "Projects" }} resume={resumeHref} />
    </>
  );
}

/** One small line drawing per principle: a fork, an open box, a hinge under load. */
function Glyph({ i }: { i: number }) {
  const d = [
    ["M10 100H70", "M70 100C120 100 120 40 170 40H190", "M70 100C120 100 120 160 170 160H190", "M184 30 194 40 184 50", "M184 150 194 160 184 170"],
    ["M100 14 176 56V144L100 186 24 144V56Z", "M24 56 100 98 176 56M100 98V186", "M100 62 138 83V127L100 148 62 127V83Z", "M62 83 100 104 138 83M100 104V148"],
    ["M8 150H192", "M8 150 54 92H146L192 150", "M54 92 77 150 100 92 123 150 146 92", "M84 92V60H116V92", "M100 60V24M90 34 100 24 110 34"],
  ][i];
  return (
    <svg className="glyph" viewBox="0 0 200 200" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true" data-fx="draw" data-from="0.9" data-to="0.35">
      {d.map((x) => (
        <path key={x} d={x} pathLength={1} />
      ))}
    </svg>
  );
}

/** A guilloche rosette, the way certificates have always signalled themselves. */
function Seal() {
  const ring = (r: number, a: number, n: number, o: number) =>
    Array.from({ length: 241 }, (_, i) => {
      const t = (i / 240) * Math.PI * 2;
      const q = r + Math.sin(t * n + o) * a;
      return `${i ? "L" : "M"}${(100 + Math.cos(t) * q).toFixed(1)} ${(100 + Math.sin(t) * q).toFixed(1)}`;
    }).join("");
  return (
    <svg className="seal" viewBox="0 0 200 200" fill="none" stroke="currentColor" strokeWidth="0.7" aria-hidden="true" data-fx="draw">
      {[0, 1, 2, 3, 4, 5].map((k) => (
        <path key={k} pathLength={1} d={ring(72, 20, 12, (k / 6) * Math.PI * 2)} />
      ))}
      {[0, 1, 2].map((k) => (
        <path key={`b${k}`} pathLength={1} d={ring(34, 9, 9, (k / 3) * Math.PI * 2)} />
      ))}
    </svg>
  );
}
