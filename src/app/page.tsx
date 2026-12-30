import Link from "next/link";
import { BrandMark } from "@/components/BrandMark";
import { buttonClasses } from "@/components/Button";
import { Card } from "@/components/Card";
import { LegalFooter } from "@/components/LegalFooter";
import { BRAND_NAME, SAMPLE_PREVIEW_NOTES } from "@/lib/brand";

export default function Home() {
  return (
    <div className="app-shell mx-auto flex w-full max-w-[392px] flex-1 flex-col justify-between gap-6">
      <header className="flex items-center justify-center pt-1">
        <Link
          href="/"
          className="on-gradient-focus inline-flex items-center rounded-full px-2 py-1"
          aria-label={`${BRAND_NAME} home`}
        >
          <BrandMark tone="light" size="md" />
        </Link>
      </header>

      <main className="flex flex-1 flex-col items-stretch justify-center py-2">
        <div
          className="note-slip animate-note-in relative z-0 mx-3 -mb-3 px-5 pt-4 pb-6"
          aria-hidden="true"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[0.75rem] font-extrabold tracking-[0.02em] text-violet-deep">
              <span className="inline-block h-2 w-2 rounded-full bg-amber-brand" />
              anon note
            </span>
            <span className="text-[0.75rem] font-semibold text-ink-muted">
              example
            </span>
          </div>
          <p className="mt-2 text-[0.9375rem] leading-[1.45] font-bold text-ink-primary">
            “{SAMPLE_PREVIEW_NOTES[0]}”
          </p>
        </div>

        <Card as="section" padding="lg" className="animate-hero-rise relative z-10 text-center">
          <h1 className="text-hero text-ink-primary">
            Honest notes from your friends.
          </h1>
          <p className="mx-auto mt-3 max-w-[26ch] text-[1rem] leading-[1.5] font-medium text-ink-secondary">
            Share your link on your story. Read anonymous replies in private.
          </p>

          <div className="mt-7">
            <Link
              href="/signup"
              id="get-my-link-cta"
              className={buttonClasses({
                variant: "primary",
                size: "lg",
                fullWidth: true,
                className: "group",
              })}
            >
              <span>Get my link</span>
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
                className="shrink-0 transition-transform duration-200 ease-out group-hover:translate-x-0.5"
              >
                <path
                  d="M5 12H19M19 12L13 6M19 12L13 18"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </Link>
          </div>

          <p className="mt-4 text-[0.8125rem] font-semibold text-ink-muted">
            Free · 18+ · No “who sent it” gimmicks
          </p>
        </Card>
      </main>

      <LegalFooter extraLink={{ href: "/signup?mode=login", label: "Sign in" }} />
    </div>
  );
}
