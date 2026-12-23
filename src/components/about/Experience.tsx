"use client";
import { useRef, useState } from "react";
import { experience } from "@/content/profile";

/** Rows open one at a time. The bar under the open row slides to follow it. */
export function Experience() {
  const [open, setOpen] = useState(0);
  const list = useRef<HTMLOListElement>(null);
  return (
    <ol className="xp" ref={list}>
      {experience.map((x, i) => (
        <li key={x.company} className={open === i ? "is-open" : ""} onPointerEnter={(e) => e.pointerType === "mouse" && setOpen(i)}>
          <h3>
            <button type="button" aria-expanded={open === i} aria-controls={`xp-${i}`} onClick={() => setOpen(i)} onFocus={() => setOpen(i)}>
              <span className="xp__name">{x.company}</span>
              <span className="xp__role">{x.role}</span>
              <span className="xp__date">{x.dates}</span>
            </button>
          </h3>
          <div className="xp__body" id={`xp-${i}`} role="region" aria-label={x.company}>
            <p className="copy">{x.text}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
