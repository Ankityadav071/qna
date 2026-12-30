import type { Metadata } from "next";
import Link from "next/link";
import { BrandMark } from "@/components/BrandMark";
import { buttonClasses } from "@/components/Button";
import { Card } from "@/components/Card";
import { LegalFooter } from "@/components/LegalFooter";
import { BRAND_NAME, CONTACT_EMAIL } from "@/lib/brand";

export const metadata: Metadata = {
  title: `Contact & Complaints — ${BRAND_NAME}`,
  description: `How to report abuse, file a complaint, or request support for ${BRAND_NAME}.`,
};

export default function ContactPage() {
  return (
    <div className="app-shell mx-auto flex w-full max-w-[420px] flex-1 flex-col gap-5">
      <header className="flex items-center justify-between gap-3 pt-1">
        <Link
          href="/"
          className="on-gradient-focus inline-flex items-center rounded-full px-1 py-1"
          aria-label={`Back to ${BRAND_NAME} home`}
        >
          <BrandMark tone="light" size="sm" />
        </Link>
        <Link
          href="/"
          className={buttonClasses({
            variant: "surface",
            size: "md",
            className: "on-gradient-focus text-[0.875rem]",
          })}
        >
          Home
        </Link>
      </header>

      <main className="flex flex-1 flex-col justify-center gap-4 pb-2">
        <Card as="section" padding="lg" className="animate-hero-rise space-y-4">
          <h1 className="text-section text-ink-primary">Contact & complaints</h1>
          <p className="text-[0.9375rem] leading-[1.5] text-ink-secondary">
            Need help, want to report abuse, or have a privacy or takedown request?
          </p>

          <div className="rounded-2xl border border-surface-border bg-surface-soft p-4">
            <p className="text-[0.75rem] font-extrabold uppercase tracking-[0.05em] text-violet-deep">
              Fastest option for messages
            </p>
            <p className="mt-1 text-[0.9375rem] leading-[1.5] text-ink-secondary">
              Use <strong className="text-ink-primary">Report</strong>,{" "}
              <strong className="text-ink-primary">Block sender</strong>, or{" "}
              <strong className="text-ink-primary">Delete</strong> right inside your{" "}
              <Link href="/inbox" className="font-bold text-violet-deep underline underline-offset-4">
                Inbox
              </Link>
              , or pause your link anytime in{" "}
              <Link href="/settings" className="font-bold text-violet-deep underline underline-offset-4">
                Settings
              </Link>
              .
            </p>
          </div>

          <div className="rounded-2xl border border-surface-border bg-surface-soft p-4">
            <p className="text-[0.75rem] font-extrabold uppercase tracking-[0.05em] text-violet-deep">
              Email for complaints & safety
            </p>
            <a
              href={`mailto:${CONTACT_EMAIL}`}
              className="mt-1 inline-flex min-h-11 items-center text-[1rem] font-extrabold text-ink-primary underline decoration-ink-primary/50 underline-offset-4"
            >
              {CONTACT_EMAIL}
            </a>
            <p className="mt-1 text-[0.8125rem] text-ink-muted">
              Include your @username and a short description (never send passwords).
            </p>
          </div>

          <p className="text-[0.8125rem] leading-[1.5] text-ink-muted">
            If someone sends a credible threat of harm, please contact your local emergency services immediately.
          </p>
        </Card>
      </main>

      <LegalFooter />
    </div>
  );
}
