import Link from "next/link";
import { BrandMark } from "@/components/BrandMark";
import { buttonClasses } from "@/components/Button";
import { Card } from "@/components/Card";
import { LegalFooter } from "@/components/LegalFooter";
import { BRAND_NAME } from "@/lib/brand";

export default function NotFound() {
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
          <p className="text-[0.75rem] font-extrabold text-violet-deep">404</p>
          <h1 className="mt-1 text-section text-ink-primary">
            Link not found
          </h1>
          <p className="mt-2 text-[0.9375rem] text-ink-secondary">
            This poll, ranking, or username link doesn’t exist or may have been removed.
          </p>
          <div className="mt-5 flex flex-col gap-2">
            <Link
              href="/"
              className={buttonClasses({ variant: "primary", size: "md", fullWidth: true })}
            >
              Back to {BRAND_NAME}
            </Link>
            <Link
              href="/signup"
              className={buttonClasses({ variant: "secondary", size: "md", fullWidth: true })}
            >
              Create your own link
            </Link>
          </div>
        </Card>
      </main>

      <LegalFooter />
    </div>
  );
}
