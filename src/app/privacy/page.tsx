import type { Metadata } from "next";
import Link from "next/link";
import { BrandMark } from "@/components/BrandMark";
import { buttonClasses } from "@/components/Button";
import { Card } from "@/components/Card";
import { LegalFooter } from "@/components/LegalFooter";
import { BRAND_NAME, CONTACT_EMAIL } from "@/lib/brand";

export const metadata: Metadata = {
  title: `Privacy Policy — ${BRAND_NAME}`,
  description: `Plain-English explanation of what data ${BRAND_NAME} keeps, what it never stores, and how to delete your account.`,
};

export default function PrivacyPage() {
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
            <h1 className="text-section text-ink-primary">Privacy Policy</h1>
            <p className="mt-1 text-[0.8125rem] font-semibold text-ink-muted">
              Last updated: December 30, 2026
            </p>
          </div>

          <section className="space-y-2">
            <h2 className="text-[1.0625rem] font-extrabold text-ink-primary">
              What we keep
            </h2>
            <ul className="list-disc space-y-1.5 pl-5 text-[0.9375rem] leading-[1.5] text-ink-secondary">
              <li>
                <strong className="text-ink-primary">Account basics:</strong> your public{" "}
                <code>@username</code>, custom prompt, pause status, and the time you confirmed you are 18+.
              </li>
              <li>
                <strong className="text-ink-primary">Private login details:</strong> your email address and hashed password, stored securely by Supabase Auth only so you can sign in and reset your password. Your email is never shown publicly.
              </li>
              <li>
                <strong className="text-ink-primary">Messages & safety reports:</strong> anonymous messages sent to your link, read/hidden state, and any reports you submit.
              </li>
              <li>
                <strong className="text-ink-primary">Salted sender hash:</strong> when someone sends a message, our server creates a one-way keyed SHA-256 hash solely to rate-limit spam and let you block repeat senders. Neither you nor other users can view this hash.
              </li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-[1.0625rem] font-extrabold text-ink-primary">
              What we never do
            </h2>
            <ul className="list-disc space-y-1.5 pl-5 text-[0.9375rem] leading-[1.5] text-ink-secondary">
              <li>We never store raw sender IP addresses.</li>
              <li>We never sell your data or run third-party ad trackers.</li>
              <li>We never send fake or bot messages.</li>
              <li>We never offer paid “see who sent it” features.</li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-[1.0625rem] font-extrabold text-ink-primary">
              Deleting your data
            </h2>
            <p className="text-[0.9375rem] leading-[1.5] text-ink-secondary">
              You can delete individual messages from your Inbox, or delete your entire account anytime in{" "}
              <Link href="/settings" className="font-bold text-violet-deep underline underline-offset-4">
                Settings
              </Link>
              . Account deletion immediately removes your profile, inbox messages, reports, and block list.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-[1.0625rem] font-extrabold text-ink-primary">
              Questions
            </h2>
            <p className="text-[0.9375rem] leading-[1.5] text-ink-secondary">
              Reach us anytime at{" "}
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
