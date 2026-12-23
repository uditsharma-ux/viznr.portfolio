import type { Metadata } from "next";
import { Footer } from "@/components/Footer";
import { MediaScene } from "@/components/MediaScene";
import { PageStart } from "@/components/PageStart";
import { ProjectCard } from "@/components/ProjectCard";
import { Split } from "@/components/Text";
import { projects } from "@/content/projects";
import { resumeHref } from "@/content/resume";

export const metadata: Metadata = {
  title: "Projects",
  description: "LINGUISTICS, MoodTune, CLARIS, FIZZO and VISIONX: product design, brand identity and interactive work by Udeet Kumar Sharma.",
  alternates: { canonical: "/projects" },
};

export default function Projects() {
  return (
    <>
      <PageStart />
      <MediaScene />
      <main id="main" className="index">
        <header className="index__head">
          <Split as="h1" className="index__title" lines={["Projects"]} letters fx="letters" enter />
          <div className="index__side">
            <p className="label" data-fx="rise" data-enter>
              {projects.length} projects, 2026
            </p>
            <svg viewBox="0 0 100 100" fill="none" stroke="currentColor" strokeWidth="1.1" aria-hidden="true" data-fx="draw" data-enter>
              <path pathLength={1} d="M4 4 96 96" />
              <path pathLength={1} d="M96 22V96H22" />
            </svg>
          </div>
        </header>
        <div className="grid">
          {projects.map((p, i) => (
            <ProjectCard key={p.slug} project={p} wide={i === 0} />
          ))}
        </div>
      </main>
      <Footer next={{ href: "/", name: "Home", kicker: "Keep scrolling\nto start again" }} resume={resumeHref} />
    </>
  );
}
