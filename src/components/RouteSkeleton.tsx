import Link from "next/link";
import { AppTabs } from "@/components/AppTabs";
import { BrandMark } from "@/components/BrandMark";
import { Card } from "@/components/Card";
import { LegalFooter } from "@/components/LegalFooter";
import { BRAND_NAME } from "@/lib/brand";

interface RouteSkeletonProps {
  active?: "my-link" | "inbox" | "games" | "settings";
  rows?: number;
}

export function RouteSkeleton({ active, rows = 3 }: RouteSkeletonProps) {
  return (
    <div className="app-shell mx-auto flex w-full max-w-[392px] flex-1 flex-col gap-4">
      <header className="flex items-center justify-center pt-1">
        <Link
          href={active ? `/${active}` : "/my-link"}
          className="on-gradient-focus inline-flex items-center rounded-full px-2 py-1"
          aria-label={BRAND_NAME}
        >
          <BrandMark tone="light" size="md" />
        </Link>
      </header>

      <main className="flex flex-1 flex-col gap-4 pb-2" aria-busy="true" aria-label="Loading page">
        {active ? <AppTabs active={active} /> : null}
        <Card padding="lg" className="flex flex-col gap-3">
          <div className="h-4 w-28 rounded-full bg-surface-soft" />
          <div className="h-7 w-3/4 rounded-xl bg-surface-soft" />
          <div className="h-4 w-full rounded-full bg-surface-soft" />
          <div className="mt-2 flex flex-col gap-2.5">
            {Array.from({ length: rows }).map((_, i) => (
              <div key={i} className="h-12 w-full rounded-2xl bg-surface-soft" />
            ))}
          </div>
        </Card>
      </main>

      <LegalFooter />
    </div>
  );
}
