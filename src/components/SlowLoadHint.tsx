"use client";

import { useEffect, useState } from "react";

interface SlowLoadHintProps {
  /** Delay before showing the refresh prompt (default 5 seconds). */
  delayMs?: number;
}

/**
 * Stays hidden on normal loads; if a route skeleton or Suspense fallback is
 * still mounted after `delayMs`, prompts the user to refresh with one tap.
 */
export function SlowLoadHint({ delayMs = 5000 }: SlowLoadHintProps) {
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    const id = window.setTimeout(() => setSlow(true), delayMs);
    return () => window.clearTimeout(id);
  }, [delayMs]);

  if (!slow) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="animate-pop-badge mt-3 flex flex-col items-center gap-2 rounded-2xl border border-surface-border bg-surface-soft px-4 py-3 text-center"
    >
      <p className="text-[0.8125rem] font-semibold text-ink-secondary">
        Taking longer than usual — please refresh.
      </p>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="press-tactile inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full bg-ink-primary px-4 text-[0.8125rem] font-extrabold text-white shadow-xs hover:bg-[#2a1d42] cursor-pointer"
      >
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M21 12a9 9 0 1 1-2.64-6.36" />
          <path d="M21 3v6h-6" />
        </svg>
        <span>Refresh page</span>
      </button>
    </div>
  );
}
