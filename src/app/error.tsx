"use client";

import Link from "next/link";
import { useEffect } from "react";
import { BrandMark } from "@/components/BrandMark";
import { Button, buttonClasses } from "@/components/Button";
import { Card } from "@/components/Card";
import { LegalFooter } from "@/components/LegalFooter";
import { BRAND_NAME } from "@/lib/brand";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Unhandled route error:", error);
  }, [error]);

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

      <main className="flex flex-1 flex-col justify-center py-2">
        <Card as="section" padding="lg" className="text-center">
          <p className="text-[0.75rem] font-extrabold text-danger">
            SOMETHING WENT WRONG
          </p>
          <h1 className="mt-1 text-section text-ink-primary">
            Couldn’t load this page
          </h1>
          <p className="mt-2 text-[0.9375rem] text-ink-secondary">
            A quick hiccup happened on our side. Try again or head back home.
          </p>
          <div className="mt-5 flex flex-col gap-2">
            <Button type="button" variant="primary" size="md" fullWidth onClick={reset}>
              Try again
            </Button>
            <Link
              href="/my-link"
              className={buttonClasses({ variant: "secondary", size: "md", fullWidth: true })}
            >
              Go to my link
            </Link>
          </div>
        </Card>
      </main>

      <LegalFooter />
    </div>
  );
}
