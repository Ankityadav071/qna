import type { Metadata } from "next";
import Link from "next/link";
import { BrandMark } from "@/components/BrandMark";
import { buttonClasses } from "@/components/Button";
import { Card } from "@/components/Card";
import { DesignSystemPreview } from "@/components/DesignSystemPreview";
import { BRAND_NAME } from "@/lib/brand";

export const metadata: Metadata = {
  title: `Design System — ${BRAND_NAME}`,
  description: "Visual tokens, typography, pill buttons, card surfaces, and motion primitives.",
};

export default function DesignSystemPage() {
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
          Back home
        </Link>
      </header>

      <main className="flex flex-col gap-5 pb-4">
        <Card as="section" padding="md" className="text-center">
          <h1 className="text-hero text-ink-primary">Design system</h1>
          <p className="mx-auto mt-2 max-w-[30ch] text-[0.9375rem] font-medium text-ink-secondary">
            Shared tokens, accessible controls, and motion ready for every screen.
          </p>
        </Card>

        <DesignSystemPreview />
      </main>
    </div>
  );
}
