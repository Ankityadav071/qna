import { AppHeader } from "@/components/AppHeader";
import { AppTabs } from "@/components/AppTabs";
import { Card } from "@/components/Card";
import { LegalFooter } from "@/components/LegalFooter";
import { SlowLoadHint } from "@/components/SlowLoadHint";

interface RouteSkeletonProps {
  active?: "my-link" | "inbox" | "games" | "tiers" | "settings";
  rows?: number;
}

export function RouteSkeleton({ active, rows = 3 }: RouteSkeletonProps) {
  return (
    <div className="app-shell mx-auto flex w-full max-w-[392px] flex-1 flex-col gap-4">
      <AppHeader
        homeHref={active ? `/${active}` : "/my-link"}
        activeSettings={active === "settings"}
      />

      <main className="flex flex-1 flex-col gap-4 pb-2" aria-busy="true" aria-label="Loading page">
        {active ? <AppTabs active={active} /> : null}
        <Card padding="lg" className="flex flex-col gap-3">
          <div className="flex flex-col gap-3 motion-safe:animate-pulse">
            <div className="h-4 w-28 rounded-full bg-surface-soft" />
            <div className="h-7 w-3/4 rounded-xl bg-surface-soft" />
            <div className="h-4 w-full rounded-full bg-surface-soft" />
            <div className="mt-2 flex flex-col gap-2.5">
              {Array.from({ length: rows }).map((_, i) => (
                <div key={i} className="h-12 w-full rounded-2xl bg-surface-soft" />
              ))}
            </div>
          </div>
          <SlowLoadHint />
        </Card>
      </main>

      <LegalFooter />
    </div>
  );
}
