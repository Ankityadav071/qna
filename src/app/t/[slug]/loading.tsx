import { BrandMark } from "@/components/BrandMark";
import { Card } from "@/components/Card";
import { LegalFooter } from "@/components/LegalFooter";

export default function Loading() {
  return (
    <div className="app-shell mx-auto flex w-full max-w-[392px] flex-1 flex-col justify-between gap-5">
      <header className="flex items-center justify-center pt-1">
        <BrandMark tone="light" size="md" />
      </header>

      <main className="flex flex-1 flex-col justify-center" aria-busy="true" aria-label="Loading tier list">
        <Card padding="lg" className="flex flex-col gap-3">
          <div className="mx-auto h-4 w-28 rounded-full bg-surface-soft" />
          <div className="mx-auto h-7 w-3/4 rounded-xl bg-surface-soft" />
          <div className="mt-2 flex flex-col gap-2">
            <div className="h-14 w-full rounded-xl bg-surface-soft" />
            <div className="h-14 w-full rounded-xl bg-surface-soft" />
            <div className="h-14 w-full rounded-xl bg-surface-soft" />
          </div>
          <div className="mt-2 h-12 w-full rounded-full bg-surface-soft" />
        </Card>
      </main>

      <LegalFooter extraLink={{ href: "/tiers", label: "Create your own" }} />
    </div>
  );
}
