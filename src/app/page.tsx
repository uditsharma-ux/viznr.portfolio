import { Footer } from "@/components/Footer";
import { Go } from "@/components/Go";
import { HomeScene } from "@/components/home/HomeScene";
import { Reel } from "@/components/home/Reel";
import { PageStart } from "@/components/PageStart";
import { ProjectCard } from "@/components/ProjectCard";
import { Copy, Crosses, PillText, Split } from "@/components/Text";
import { about, profile } from "@/content/profile";
import { projects } from "@/content/projects";
import { resumeHref } from "@/content/resume";

export default function Home() {
  return (
    <>
      <PageStart />
      <HomeScene />
      <main id="main">
        <section className="hero" aria-label="Introduction">
          <div className="hero__id">
            <p>{profile.name}</p>
            <p>{profile.role}</p>
            <p>{profile.place}</p>
          </div>
          <Split as="h1" className="hero__title" fx="intro" lines={["I design digital products", "that make complex", "experiences feel simple."]} />
          <div className="hero__box" data-hero data-tone="dark" />
          <div className="hero__row" data-hero-row>
            <Crosses n={4} />
            <p>Scroll to explore</p>
          </div>
        </section>

        <section className="reel" aria-label="Approach and showreel">
          <Split as="h2" className="xl reel__title" lines={["Designed around", "real people."]} slide={1} />
          <div className="reel__grid">
            <div className="reel__thumb" data-reel-thumb />
            <div className="reel__copy">
              <Copy>
                I&apos;m Udeet, a product designer exploring how design, technology and AI can make everyday decisions easier. I take ideas from early research and interaction design through prototyping and live development.
              </Copy>
              <div data-fx="rise">
                <Go href="/about" className="pill pill--fill">
                  <PillText>My approach</PillText>
                </Go>
              </div>
            </div>
          </div>
          <Reel />
        </section>

        <section className="work" aria-labelledby="work-title">
          <div className="work__head">
            <Split as="h2" id="work-title" className="l" lines={["Featured work"]} />
            <Split as="p" className="label" fx="stagger" lines={["A selection of digital products,", "visual identities and interactive", "experiences I've designed and built."]} />
          </div>
          <div className="grid">
            {projects.map((p, i) => (
              <ProjectCard key={p.slug} project={p} wide={i === 0} />
            ))}
          </div>
          <div className="work__all">
            <div data-fx="rise">
              <Go href="/projects" className="pill pill--fill">
                <PillText>See all projects</PillText>
              </Go>
            </div>
          </div>
        </section>

        <section className="goal" data-goal aria-label="Design philosophy">
          <div className="goal__pin">
            <div className="goal__flow" data-goal-flow>
              <Split as="h2" className="l goal__title" lines={["Where everyday", "questions become", "useful products"]} />
              <div className="goal__tablet" data-goal-tablet />
              <div className="goal__copy">
                {about.principles.slice(0, 2).map((p) => (
                  <Copy key={p.title}>{p.text}</Copy>
                ))}
              </div>
            </div>
            <div className="lines" data-lines>
              <div className="lines__in">
                {["From a question", "To an interaction", "To a product people can use"].map((l) => (
                  <p key={l}>
                    {l.split(" ").map((w, i) => (
                      <span key={i}>{w}</span>
                    ))}
                  </p>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="end" data-end aria-label="Contact">
          <div className="end__pin">
            <Crosses n={6} className="end__crosses" fx="none" />
            <div className="end__in">
              <p className="end__sub" data-end-sub>
                Available for product design opportunities, internships and creative collaborations.
              </p>
              <Split as="h2" fx="none" letters className="l end__title" lines={["Let's make", "something useful."]} />
              <Go href="/contact" className="end__link" aria-label="Contact Udeet" />
            </div>
            <button type="button" className="pill more" data-more>
              <DownArrow />
              <span>Continue to scroll</span>
              <DownArrow />
            </button>
          </div>
        </section>
      </main>
      <Footer next={{ href: "/about", name: "About" }} resume={resumeHref} />
    </>
  );
}

function DownArrow() {
  return (
    <svg viewBox="0 0 12 14" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      <path d="M6 1v11.500M1.500 8 6 12.500 10.500 8" />
    </svg>
  );
}
