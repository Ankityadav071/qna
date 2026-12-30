import type { Metadata } from "next";
import Link from "next/link";
import { BrandMark } from "@/components/BrandMark";
import { buttonClasses } from "@/components/Button";
import { Card } from "@/components/Card";
import { LegalFooter } from "@/components/LegalFooter";
import { BRAND_NAME, CONTACT_EMAIL } from "@/lib/brand";

export const metadata: Metadata = {
  title: `Terms of Use — ${BRAND_NAME}`,
  description: `Simple rules for using ${BRAND_NAME} safely and respectfully.`,
};

export default function TermsPage() {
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

      <main className="flex flex-1 flex-col gap-4 pb-2">
        <Card as="article" padding="lg" className="animate-hero-rise space-y-5">
          <div>
            <h1 className="text-section text-ink-primary">Terms of Use</h1>
            <p className="mt-1 text-[0.8125rem] font-semibold text-ink-muted">
              Last updated: December 30, 2026
            </p>
          </div>

          <section className="space-y-2">
            <h2 className="text-[1.0625rem] font-extrabold text-ink-primary">
              1. Who can use {BRAND_NAME}
            </h2>
            <p className="text-[0.9375rem] leading-[1.5] text-ink-secondary">
              You must be at least 18 years old to create an account or send messages through {BRAND_NAME}.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-[1.0625rem] font-extrabold text-ink-primary">
              2. Keep it safe and lawful
            </h2>
            <p className="text-[0.9375rem] leading-[1.5] text-ink-secondary">
              Do not send harassment, threats, hate speech, sexual abuse, self-harm encouragement, spam, links, email addresses, or private personal information. Automated filters block common links and abusive phrases before delivery.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-[1.0625rem] font-extrabold text-ink-primary">
              3. Control and moderation
            </h2>
            <p className="text-[0.9375rem] leading-[1.5] text-ink-secondary">
              Account owners can delete any message, report harmful notes, block repeat senders, pause their link, or delete their account at any time. We may remove abusive content or suspend accounts that break these rules.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-[1.0625rem] font-extrabold text-ink-primary">
              4. Availability & liability
            </h2>
            <p className="text-[0.9375rem] leading-[1.5] text-ink-secondary">
              {BRAND_NAME} is provided “as is” without guarantees of uninterrupted uptime. If you receive a message involving an immediate safety threat, please contact local emergency services first, then reach us at{" "}
              <a
                href={`mailto:${CONTACT_EMAIL}`}
                className="font-bold text-violet-deep underline underline-offset-4"
              >
                {CONTACT_EMAIL}
              </a>
              .
            </p>
          </section>
        </Card>
      </main>

      <LegalFooter />
    </div>
  );
}
