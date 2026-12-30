import { BrandMark } from "@/components/BrandMark";
import { Card } from "@/components/Card";
import { LegalFooter } from "@/components/LegalFooter";

export default function Loading() {
  return (
    <div className="app-shell mx-auto flex w-full max-w-[392px] flex-1 flex-col justify-between gap-5">
      <header className="flex items-center justify-center pt-1">
        <BrandMark tone="light" size="md" />
      </header>

      <main className="flex flex-1 flex-col justify-center" aria-busy="true" aria-label="Loading movie vote">
        <Card padding="lg" className="flex flex-col gap-3">
          <div className="mx-auto h-4 w-24 rounded-full bg-surface-soft" />
          <div className="mx-auto h-7 w-3/4 rounded-xl bg-surface-soft" />
          <div className="mt-2 grid grid-cols-2 gap-2.5">
            <div className="aspect-[2/3] w-full rounded-2xl bg-surface-soft" />
            <div className="aspect-[2/3] w-full rounded-2xl bg-surface-soft" />
          </div>
          <div className="mt-1 h-12 w-full rounded-full bg-surface-soft" />
        </Card>
      </main>

      <LegalFooter extraLink={{ href: "/signup", label: "Create your own" }} />
    </div>
  );
}
