"use client";
import { useState } from "react";
import { Crosses } from "../Text";
import { Player } from "../Player";

/** The sticky frame the thumbnail grows into, and the full-screen player. */
export function Reel() {
  const [open, setOpen] = useState(false);
  return (
    <div className="reel__stage" data-reel-stage>
      <div className="reel__sticky">
        <div className="reel__media" data-reel-media>
          <Crosses fx="none" />
          <button type="button" className="reel__btn" data-reel-btn onClick={() => setOpen(true)} aria-label="Play the showreel, Design in motion">
            <span aria-hidden="true">Play</span>
            <span className="play" aria-hidden="true">
              <svg viewBox="0 0 12 14" fill="currentColor">
                <path d="M0 0v14l12-7z" />
              </svg>
            </span>
            <span aria-hidden="true">Reel</span>
          </button>
          <Crosses fx="none" />
        </div>
      </div>
      {open && <Player src="/work/reel/design-in-motion.mp4" poster="/work/reel/poster.webp" title="Design in motion" onClose={() => setOpen(false)} />}
    </div>
  );
}
