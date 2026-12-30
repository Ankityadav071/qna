import Link from "next/link";
import { BrandMark } from "@/components/BrandMark";
import { buttonClasses } from "@/components/Button";
import { Card } from "@/components/Card";
import { BRAND_NAME } from "@/lib/brand";

export default function ProfileNotFound() {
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

      <main className="flex flex-1 flex-col justify-center">
        <Card as="section" padding="lg" className="animate-hero-rise text-center">
          <h1 className="text-section text-ink-primary">Link not found</h1>
          <p className="mx-auto mt-3 max-w-[26ch] text-[0.9375rem] leading-[1.5] text-ink-secondary">
            Double-check the spelling of the username, or claim your own link in under a minute.
          </p>
          <div className="mt-6 flex flex-col gap-2.5">
            <Link
              href="/signup"
              className={buttonClasses({
                variant: "primary",
                size: "lg",
                fullWidth: true,
              })}
            >
              Get my link
            </Link>
            <Link
              href="/"
              className={buttonClasses({
                variant: "secondary",
                size: "md",
                fullWidth: true,
              })}
            >
              Back home
            </Link>
          </div>
        </Card>
      </main>

      <footer className="pb-1 text-center text-[0.8125rem] font-bold text-ink-primary/90">
        {BRAND_NAME}
      </footer>
    </div>
  );
}
