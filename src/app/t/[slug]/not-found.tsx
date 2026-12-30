import Link from "next/link";
import { BrandMark } from "@/components/BrandMark";
import { buttonClasses } from "@/components/Button";
import { Card } from "@/components/Card";
import { LegalFooter } from "@/components/LegalFooter";

export default function TierNotFound() {
  return (
    <div className="app-shell mx-auto flex w-full max-w-[392px] flex-1 flex-col justify-between gap-5">
      <header className="flex items-center justify-center pt-1">
        <Link href="/" className="on-gradient-focus inline-flex items-center rounded-full px-2 py-1">
          <BrandMark tone="light" size="md" />
        </Link>
      </header>
      <main className="flex flex-1 flex-col justify-center">
        <Card padding="lg" className="text-center">
          <h1 className="text-section text-ink-primary">Tier list not found</h1>
          <p className="mt-2 text-[0.9375rem] text-ink-secondary">
            This ranking may be private or removed.
          </p>
          <div className="mt-5">
            <Link href="/" className={buttonClasses({ variant: "primary", fullWidth: true })}>
              Back home
            </Link>
          </div>
        </Card>
      </main>
      <LegalFooter />
    </div>
  );
}
