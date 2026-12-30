import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AppTabs } from "@/components/AppTabs";
import { BrandMark } from "@/components/BrandMark";
import { Card } from "@/components/Card";
import { InboxList } from "@/components/InboxList";
import { LegalFooter } from "@/components/LegalFooter";
import { BRAND_NAME } from "@/lib/brand";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: `Inbox — ${BRAND_NAME}`,
  description: "Read, reply as a story card, delete, report, or block anonymous messages.",
};

async function InboxLoader() {
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;

  if (!userId) {
    redirect("/signup?mode=login");
  }

  const [{ data: profile }, { data: messages }] = await Promise.all([
    supabase
      .from("users")
      .select("username")
      .eq("id", userId)
      .maybeSingle(),
    supabase
      .from("messages")
      .select("id, text, read, created_at")
      .eq("hidden", false)
      .order("created_at", { ascending: false })
      .limit(100),
  ]);

  if (!profile) {
    redirect("/signup?mode=login");
  }

  const safeMessages = messages || [];
  const unreadCount = safeMessages.filter((m) => !m.read).length;

  return (
    <>
      <AppTabs active="inbox" unreadCount={unreadCount} />
      <InboxList
        username={profile.username}
        userId={userId}
        initialMessages={safeMessages}
      />
    </>
  );
}

export default function InboxPage() {
  return (
    <div className="app-shell mx-auto flex w-full max-w-[392px] flex-1 flex-col gap-4">
      <header className="flex items-center justify-center pt-1">
        <Link
          href="/inbox"
          className="on-gradient-focus inline-flex items-center rounded-full px-2 py-1"
          aria-label={`${BRAND_NAME} inbox`}
        >
          <BrandMark tone="light" size="md" />
        </Link>
      </header>

      <main className="flex flex-1 flex-col gap-4 pb-2">
        <Suspense
          fallback={
            <>
              <AppTabs active="inbox" />
              <Card padding="lg" className="text-center">
                <p className="text-[0.9375rem] font-semibold text-ink-secondary">
                  Loading inbox…
                </p>
              </Card>
            </>
          }
        >
          <InboxLoader />
        </Suspense>
      </main>

      <LegalFooter />
    </div>
  );
}
