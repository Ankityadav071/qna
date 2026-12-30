"use client";

import { useEffect, useState } from "react";
import { SAMPLE_PREVIEW_NOTES } from "@/lib/brand";

const EXTRA_PROMPTS = [
  "What’s a movie you’ll defend forever?",
  "First impression of me vs. now?",
] as const;

const ALL_NOTES = [...SAMPLE_PREVIEW_NOTES, ...EXTRA_PROMPTS];

/**
 * Animated example note card on the landing page.
 * Smoothly cycles questions when the site opens, respects reduced motion,
 * and includes tap-to-next + Pause/Play controls.
 */
export function LandingNoteCard() {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    const timer = window.setInterval(() => {
      setIndex((curr) => (curr + 1) % ALL_NOTES.length);
    }, 3200);

    return () => window.clearInterval(timer);
  }, [paused]);

  function handleNext() {
    setIndex((curr) => (curr + 1) % ALL_NOTES.length);
  }

  return (
    <div className="note-slip animate-note-in relative z-0 mx-3 -mb-3 px-5 pt-3.5 pb-6">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[0.75rem] font-extrabold tracking-[0.02em] text-violet-deep">
          <span className="inline-block h-2 w-2 rounded-full bg-amber-brand" aria-hidden="true" />
          anon note · example
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            aria-label={paused ? "Play question preview" : "Pause question preview"}
            className="inline-flex min-h-8 min-w-8 items-center justify-center rounded-full bg-surface-soft px-2 text-[0.6875rem] font-bold text-ink-secondary hover:bg-[#ece6f8] cursor-pointer"
          >
            {paused ? "Play" : "Pause"}
          </button>
          <button
            type="button"
            onClick={handleNext}
            aria-label="Next example question"
            className="inline-flex min-h-8 min-w-8 items-center justify-center rounded-full bg-surface-soft px-2 text-[0.6875rem] font-bold text-violet-deep hover:bg-[#ece6f8] cursor-pointer"
          >
            Next →
          </button>
        </div>
      </div>

      <p
        key={index}
        aria-live="off"
        className="animate-question-swap mt-2 min-h-[2.75rem] text-[0.9375rem] leading-[1.45] font-bold text-ink-primary"
      >
        “{ALL_NOTES[index]}”
      </p>
    </div>
  );
}
