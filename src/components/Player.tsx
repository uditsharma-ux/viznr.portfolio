"use client";
import { useEffect, useRef, useState } from "react";
import { engine } from "@/engine/engine";

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

export function Player({ src, poster, title, onClose }: { src: string; poster: string; title: string; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [time, setTime] = useState(0);
  const [length, setLength] = useState(0);
  const [idle, setIdle] = useState(false);
  const [broken, setBroken] = useState(false);

  useEffect(() => {
    const d = dialog.current!;
    const v = video.current!;
    const from = document.activeElement as HTMLElement | null;
    d.showModal();
    engine.lock("reel");
    // Browsers that refuse audible autoplay still start the film, muted.
    v.play().catch(() => {
      v.muted = true;
      setMuted(true);
      v.play().catch(() => setPlaying(false));
    });
    let timer = 0;
    const wake = () => {
      setIdle(false);
      clearTimeout(timer);
      timer = window.setTimeout(() => !v.paused && setIdle(true), 2600);
    };
    wake();
    d.addEventListener("pointermove", wake);
    d.addEventListener("keydown", wake);
    return () => {
      clearTimeout(timer);
      d.removeEventListener("pointermove", wake);
      d.removeEventListener("keydown", wake);
      engine.unlock("reel");
      from?.focus({ preventScroll: true });
    };
  }, []);

  const toggle = () => {
    const v = video.current!;
    if (v.paused) void v.play();
    else v.pause();
  };

  return (
    <dialog ref={dialog} className={`player${idle ? " is-idle" : ""}`} aria-label={`${title}, showreel`} data-native-scroll onClose={onClose}>
      <video
        ref={video}
        src={src}
        poster={poster}
        playsInline
        onClick={toggle}
        onPlay={() => setPlaying(true)}
        onPause={() => (setPlaying(false), setIdle(false))}
        onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => setLength(e.currentTarget.duration)}
        onError={() => setBroken(true)}
      />
      <div className="player__top">
        <p>{broken ? "The film could not be loaded. Close this and try again." : title}</p>
        <button type="button" className="round" aria-label="Close the showreel" onClick={() => dialog.current?.close()}>
          <svg viewBox="0 0 16 16" stroke="currentColor" strokeWidth="1.8" fill="none" aria-hidden="true">
            <path d="m2 2 12 12M14 2 2 14" />
          </svg>
        </button>
      </div>
      <div className="player__bar">
        <button type="button" className="round" aria-label={playing ? "Pause" : "Play"} onClick={toggle}>
          <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
            {playing ? <path d="M3 2h3.500v12H3zM9.500 2H13v12H9.500z" /> : <path d="M3.500 1.500v13L14 8z" />}
          </svg>
        </button>
        <input
          type="range"
          min={0}
          max={length || 1}
          step={0.05}
          value={time}
          aria-label="Position in the film"
          aria-valuetext={`${clock(time)} of ${clock(length)}`}
          style={{ ["--p" as string]: `${(time / (length || 1)) * 100}%` }}
          onChange={(e) => {
            video.current!.currentTime = Number(e.target.value);
            setTime(Number(e.target.value));
          }}
        />
        <time>
          {clock(time)} / {clock(length)}
        </time>
        <button
          type="button"
          className="round"
          aria-label={muted ? "Turn film sound on" : "Turn film sound off"}
          onClick={() => {
            video.current!.muted = !muted;
            setMuted(!muted);
          }}
        >
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.500" aria-hidden="true">
            <path d="M1.500 5.500v5h2.800L8 13.500v-11L4.300 5.500z" fill="currentColor" />
            {muted ? <path d="m10.500 6 4 4m0-4-4 4" /> : <path d="M10.500 5.500a3.500 3.500 0 0 1 0 5M12.500 3.500a6.300 6.300 0 0 1 0 9" />}
          </svg>
        </button>
        <button
          type="button"
          className="round"
          aria-label="Toggle full screen"
          onClick={() => {
            if (document.fullscreenElement) void document.exitFullscreen();
            else void dialog.current?.requestFullscreen?.();
          }}
        >
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.700" aria-hidden="true">
            <path d="M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4" />
          </svg>
        </button>
      </div>
    </dialog>
  );
}
