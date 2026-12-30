import Link from "next/link";
import { BrandMark } from "@/components/BrandMark";
import { BRAND_NAME } from "@/lib/brand";

interface AppHeaderProps {
  homeHref?: string;
  activeSettings?: boolean;
}

/**
 * Compact authenticated header with the QNA mark and a top-right Settings gear button,
 * freeing the 4 main tabs for Questions | Inbox | Movies | Tiers.
 */
export function AppHeader({
  homeHref = "/my-link",
  activeSettings = false,
}: AppHeaderProps) {
  return (
    <header className="flex items-center justify-between pt-1">
      <div className="w-11 shrink-0" aria-hidden="true" />
      <Link
        href={homeHref}
        className="on-gradient-focus inline-flex items-center rounded-full px-2 py-1"
        aria-label={`${BRAND_NAME} home`}
      >
        <BrandMark tone="light" size="md" />
      </Link>
      <Link
        href="/settings"
        prefetch={true}
        aria-label="Account settings"
        aria-current={activeSettings ? "page" : undefined}
        className={`on-gradient-focus press-tactile inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border transition-colors ${
          activeSettings
            ? "border-white bg-white text-ink-primary shadow-sm"
            : "border-white/35 bg-white/18 text-white hover:bg-white/28"
        }`}
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="3.2" />
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.01a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
        </svg>
      </Link>
    </header>
  );
}
