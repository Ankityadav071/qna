import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AppHeader } from "@/components/AppHeader";
import { AppTabs } from "@/components/AppTabs";
import { Card } from "@/components/Card";
import { InboxList } from "@/components/InboxList";
import { LegalFooter } from "@/components/LegalFooter";
import { BRAND_NAME } from "@/lib/brand";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: `Inbox — ${BRAND_NAME}`,
  description: "Read replies separated by question, reply as a story sticker, delete, report, or block.",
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
      .select("username, prompt")
      .eq("id", userId)
      .maybeSingle(),
    supabase
      .from("messages")
      .select("id, text, read, created_at, question_id, question_text")
      .eq("hidden", false)
      .order("created_at", { ascending: false })
      .limit(150),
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
        defaultQuestion={profile.prompt}
        initialMessages={safeMessages}
      />
    </>
  );
}

export default function InboxPage() {
  return (
    <div className="app-shell mx-auto flex w-full max-w-[392px] flex-1 flex-col gap-4">
      <AppHeader homeHref="/my-link" />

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
