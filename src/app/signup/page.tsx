import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AuthCard } from "@/components/AuthCard";
import { BrandMark } from "@/components/BrandMark";
import { Card } from "@/components/Card";
import { LegalFooter } from "@/components/LegalFooter";
import { SlowLoadHint } from "@/components/SlowLoadHint";
import { BRAND_NAME } from "@/lib/brand";

export const metadata: Metadata = {
  title: `Sign up — ${BRAND_NAME}`,
  description: "Claim your personal anonymous message link, sign in, or reset your password.",
};

export default function SignupPage() {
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
        <Suspense
          fallback={
            <Card padding="lg" className="text-center">
              <p className="text-[0.9375rem] font-semibold text-ink-secondary">
                Loading account form…
              </p>
              <SlowLoadHint />
            </Card>
          }
        >
          <AuthCard />
        </Suspense>
      </main>

      <LegalFooter extraLink={{ href: "/", label: "Home" }} />
    </div>
  );
}
