"use client";

import { useLinkStatus } from "next/link";

/**
 * Fixed-size inline indicator powered by Next.js 16 useLinkStatus().
 * Always reserves its slot via opacity so tapping slow dynamic links
 * gives immediate visual feedback with zero layout shift.
 */
export function LinkPendingDot({ className = "" }: { className?: string }) {
  const { pending } = useLinkStatus();
  return (
    <span
      aria-hidden="true"
      className={`inline-block h-3.5 w-3.5 shrink-0 rounded-full border-2 border-current border-t-transparent transition-opacity duration-100 ${
        pending ? "animate-spin opacity-90" : "opacity-0"
      } ${className}`}
    />
  );
}

/**
 * Wraps Link label text with a crisp fixed-size spinner slot so navigation
 * feels instant on mobile without shifting neighboring buttons.
 */
export function LinkPendingLabel({
  children,
}: {
  children: React.ReactNode;
}) {
  const { pending } = useLinkStatus();
  return (
    <span className="inline-flex items-center justify-center gap-1.5">
      <span
        className={`transition-opacity duration-100 ${
          pending ? "opacity-70" : "opacity-100"
        }`}
      >
        {children}
      </span>
      {pending ? (
        <span
          aria-hidden="true"
          className="inline-block h-3.5 w-3.5 shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent"
        />
      ) : null}
    </span>
  );
}
