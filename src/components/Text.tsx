import type { ElementType, ReactNode } from "react";

type SplitProps = {
  lines: readonly string[];
  as?: ElementType;
  className?: string;
  /** "title" is scrubbed by scroll, "intro" waits for the loader. */
  fx?: "title" | "intro" | "stagger" | "letters" | "none";
  /** Index of the line that slides across to sit under the end of the other. */
  slide?: number;
  letters?: boolean;
  id?: string;
  /** Play once when the page opens instead of following the scroll. */
  enter?: boolean;
};

/**
 * Splits known lines into words (or letters) on the server. Assistive tech gets
 * the sentence once; the pieces are hidden from it.
 */
export function Split({ lines, as: Tag = "div", className = "", fx = "title", slide, letters, id, enter }: SplitProps) {
  return (
    <Tag id={id} className={`split ${className}`} data-fx={fx} data-slide={slide} data-enter={enter ? "" : undefined}>
      <span className="sr">{lines.join(" ")}</span>
      <span aria-hidden="true">
        {lines.map((line, i) => (
          <span className="ln" key={i}>
            {line.split(" ").map((word, j, all) => (
              <span key={j}>
                <span className="wd">{letters ? [...word].map((c, k) => <span className="ch" key={k}>{c}</span>) : word}</span>
                {j < all.length - 1 ? " " : ""}
              </span>
            ))}
          </span>
        ))}
      </span>
    </Tag>
  );
}

/** A paragraph whose words sharpen into view as it rises through the viewport. */
export function Copy({ children, as: Tag = "p", className = "" }: { children: string; as?: ElementType; className?: string }) {
  return (
    <Tag className={`copy ${className}`} data-fx="copy">
      {children.split(" ").map((w, i, a) => (
        <span key={i} className="cw">
          {w}
          {i < a.length - 1 ? " " : ""}
        </span>
      ))}
    </Tag>
  );
}

export function Crosses({ n = 5, className = "", fx = "crosses" }: { n?: number; className?: string; fx?: "crosses" | "none" }) {
  return (
    <div className={`crosses ${className}`} aria-hidden="true" data-fx={fx}>
      {Array.from({ length: n }, (_, i) => (
        <i className="cross" key={i} />
      ))}
    </div>
  );
}

export function PillText({ children }: { children: ReactNode }) {
  return (
    <>
      <span>{children}</span>
      <Arrow className="arrow" />
    </>
  );
}

export function Arrow({ className, dir = "right" }: { className?: string; dir?: "right" | "up" | "down" | "out" }) {
  const turn = { right: 0, down: 90, up: -90, out: -45 }[dir];
  return (
    <svg className={className} viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" style={turn ? { rotate: `${turn}deg` } : undefined}>
      <path d="M1.5 10h16M10.8 3.2 17.6 10l-6.8 6.8" />
    </svg>
  );
}

export function Logo() {
  return (
    <svg viewBox="0 0 129 27" role="img" aria-label="VIZNR" fill="currentColor">
      <path d="M0 0h6.1l7.4 20.1L20.9 0H27L16.7 27h-6.4zM32.6 0h5.8v27h-5.8zM44.8 0h22.4v4.7L51.6 22.1h15.9V27h-23v-4.7L60 4.9H44.8zM73.2 0h6.2l14 18.3V0h5.6v27h-5.8l-14.4-18.8V27h-5.6zM105.4 0h13.2c6 0 9.6 3.2 9.6 8.3 0 4-2.2 6.7-6 7.7l6.6 11h-6.6l-6-10.4h-5V27h-5.8zm5.8 4.8v7.1h6.9c2.7 0 4.2-1.3 4.2-3.5 0-2.3-1.5-3.6-4.2-3.6z" />
    </svg>
  );
}
