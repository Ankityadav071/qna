import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AppHeader } from "@/components/AppHeader";
import { buttonClasses } from "@/components/Button";
import { Card } from "@/components/Card";
import { LegalFooter } from "@/components/LegalFooter";
import { QueryErrorCard } from "@/components/QueryErrorCard";
import { SlowLoadHint } from "@/components/SlowLoadHint";
import { BRAND_NAME } from "@/lib/brand";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: `Reports — ${BRAND_NAME}`,
  description: "Review reports you submitted on your anonymous messages.",
};

const REASON_LABELS: Record<string, string> = {
  harassment: "Harassment",
  threats: "Threats",
  hate: "Hate speech",
  spam: "Spam",
  self_harm: "Self-harm",
  other: "Other",
};

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

async function ReportsLoader() {
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;

  if (!userId) {
    redirect("/signup?mode=login");
  }

  const { data: reports, error } = await supabase
    .from("reports")
    .select(
      "id, reason, created_at, messages!reports_message_id_fkey(id, text, hidden, created_at)"
    )
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) {
    console.error("[reports] failed to load reports:", error.code, error.message);
    return (
      <QueryErrorCard
        title="Couldn’t load reports"
        message="Your submitted reports couldn’t be loaded right now. Please retry."
      />
    );
  }

  const rows = reports || [];

  return (
    <div className="flex flex-col gap-4">
      <Card as="section" padding="md" className="animate-hero-rise">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h1 className="text-section text-ink-primary">Reports</h1>
            <p className="mt-0.5 text-[0.875rem] text-ink-secondary">
              {rows.length} {rows.length === 1 ? "report" : "reports"} submitted
              from your inbox.
            </p>
          </div>
          <Link
            href="/settings"
            className={buttonClasses({ variant: "secondary", size: "md" })}
          >
            Settings
          </Link>
        </div>
      </Card>

      {rows.length === 0 ? (
        <Card as="section" padding="lg" className="text-center">
          <h2 className="text-[1.125rem] font-extrabold text-ink-primary">
            No reports yet
          </h2>
          <p className="mt-1.5 text-[0.875rem] text-ink-secondary">
            When you report an anonymous message from your inbox, it appears
            here for your records.
          </p>
          <div className="mt-4">
            <Link
              href="/inbox"
              className={buttonClasses({
                variant: "primary",
                size: "md",
                fullWidth: true,
              })}
            >
              Open Inbox
            </Link>
          </div>
        </Card>
      ) : (
        <ul className="flex flex-col gap-3" aria-label="Submitted reports">
          {rows.map((report) => {
            const msg = Array.isArray(report.messages)
              ? report.messages[0]
              : report.messages;
            const label = REASON_LABELS[report.reason] || report.reason;
            return (
              <li key={report.id}>
                <Card as="article" padding="md">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex min-h-7 items-center rounded-full bg-danger-bg px-3 text-[0.8125rem] font-extrabold text-danger">
                      {label}
                    </span>
                    <span className="text-[0.8125rem] font-medium text-ink-muted">
                      {formatDate(report.created_at)}
                    </span>
                  </div>
                  <p className="mt-2.5 text-[0.9375rem] text-ink-primary">
                    {msg?.text || "Message removed"}
                  </p>
                  {msg?.hidden ? (
                    <p className="mt-1.5 text-[0.8125rem] font-semibold text-ink-secondary">
                      Hidden from your inbox
                    </p>
                  ) : null}
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export default function ReportsPage() {
  return (
    <div className="app-shell mx-auto flex w-full max-w-[392px] flex-1 flex-col gap-4">
      <AppHeader homeHref="/my-link" activeSettings={true} />

      <main className="flex flex-1 flex-col gap-4 pb-2">
        <Suspense
          fallback={
            <Card padding="lg" className="text-center">
              <p className="text-[0.9375rem] font-semibold text-ink-secondary">
                Loading reports…
              </p>
              <SlowLoadHint />
            </Card>
          }
        >
          <ReportsLoader />
        </Suspense>
      </main>

      <LegalFooter />
    </div>
  );
}
