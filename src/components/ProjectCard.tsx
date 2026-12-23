import Image from "next/image";
import type { Project } from "@/content/projects";
import { Go } from "./Go";
import { Arrow } from "./Text";

export function ProjectCard({ project: p, wide = false }: { project: Project; wide?: boolean }) {
  const meta = p.disciplines.join(" • ");
  return (
    <Go href={`/projects/${p.slug}`} className={`card${wide ? " card--wide" : ""}`} data-card={p.slug} aria-label={`${p.name}. ${p.purpose}`}>
      <div className="card__media" data-media={p.cover} data-fit={p.slug === "linguistics" ? "exact" : undefined} data-film={p.slug === "linguistics" ? "/work/linguistics/film.mp4" : undefined}>
        <Image src={p.cover} alt={p.coverAlt} width={1600} height={1000} sizes={wide ? "90vw" : "(max-width: 811px) 92vw, 45vw"} />
      </div>
      <div className="card__meta">
        <span data-fx="scramble">
          <span data-text={meta} aria-hidden="true">
            {meta}
          </span>
        </span>
        <span>{p.date}</span>
      </div>
      <h3 className="card__name" data-fx="roll">
        <Arrow className="go" />
        <span className="txt" aria-hidden="true">
          {[...p.name].map((c, i) => (
            <span className="ch" key={i} style={{ display: "inline-block" }}>
              {c}
            </span>
          ))}
        </span>
        <span className="sr">{p.name}</span>
      </h3>
      <p className="card__note">{p.purpose}</p>
    </Go>
  );
}
