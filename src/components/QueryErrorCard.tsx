"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Button } from "@/components/Button";
import { Card } from "@/components/Card";

export function QueryErrorCard({
  title = "Couldn’t load this page",
  message = "Something went wrong while fetching your data. Please try again.",
}: {
  title?: string;
  message?: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  return (
    <Card padding="lg" className="text-center" role="alert">
      <h2 className="text-[1.125rem] font-extrabold text-ink-primary">{title}</h2>
      <p className="mt-1.5 text-[0.9375rem] text-ink-secondary">{message}</p>
      <div className="mt-4">
        <Button
          type="button"
          variant="primary"
          size="md"
          disabled={isPending}
          onClick={() => startTransition(() => router.refresh())}
        >
          {isPending ? "Retrying…" : "Retry"}
        </Button>
      </div>
    </Card>
  );
}
