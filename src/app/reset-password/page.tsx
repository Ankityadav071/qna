import type { Metadata } from "next";
import Link from "next/link";
import { BrandMark } from "@/components/BrandMark";
import { ResetPasswordForm } from "@/components/ResetPasswordForm";
import { BRAND_NAME } from "@/lib/brand";

export const metadata: Metadata = {
  title: `Reset password — ${BRAND_NAME}`,
  description: "Set a new password for your anonymous message account.",
};

export default function ResetPasswordPage() {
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
        <ResetPasswordForm />
      </main>

      <footer className="pb-1 text-center text-[0.8125rem] font-bold text-ink-primary">
        <Link
          href="/signup?mode=login"
          className="on-amber-focus inline-flex min-h-11 items-center px-2 underline decoration-ink-primary/50 underline-offset-4 hover:decoration-ink-primary"
        >
          Back to sign in
        </Link>
      </footer>
    </div>
  );
}
