import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AppTabs } from "@/components/AppTabs";
import { BrandMark } from "@/components/BrandMark";
import { Card } from "@/components/Card";
import { LegalFooter } from "@/components/LegalFooter";
import { SettingsCard } from "@/components/SettingsCard";
import { BRAND_NAME, DEFAULT_PROMPT } from "@/lib/brand";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: `Settings — ${BRAND_NAME}`,
  description: "Edit your prompt, icon, pause your link, or delete your account.",
};

async function SettingsLoader() {
  const supabase = await createClient();
  const { data: claimsData } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;

  if (!userId) {
    redirect("/signup?mode=login");
  }

  const [{ data: profile }, { count: unreadCount }] = await Promise.all([
    supabase
      .from("users")
      .select("username, prompt, paused, prompt_icon, prompt_image_url")
      .eq("id", userId)
      .maybeSingle(),
    supabase
      .from("messages")
      .select("id", { count: "exact", head: true })
      .eq("hidden", false)
      .eq("read", false),
  ]);

  if (!profile) {
    redirect("/signup?mode=login");
  }

  return (
    <>
      <AppTabs active="settings" unreadCount={unreadCount ?? 0} />
      <SettingsCard
        userId={userId}
        username={profile.username}
        initialPrompt={profile.prompt || DEFAULT_PROMPT}
        initialPaused={Boolean(profile.paused)}
        initialPromptIcon={profile.prompt_icon}
        initialPromptImageUrl={profile.prompt_image_url}
      />
    </>
  );
}

export default function SettingsPage() {
  return (
    <div className="app-shell mx-auto flex w-full max-w-[392px] flex-1 flex-col gap-4">
      <header className="flex items-center justify-center pt-1">
        <Link
          href="/settings"
          className="on-gradient-focus inline-flex items-center rounded-full px-2 py-1"
          aria-label={`${BRAND_NAME} settings`}
        >
          <BrandMark tone="light" size="md" />
        </Link>
      </header>

      <main className="flex flex-1 flex-col gap-4 pb-2">
        <Suspense
          fallback={
            <>
              <AppTabs active="settings" />
              <Card padding="lg" className="text-center">
                <p className="text-[0.9375rem] font-semibold text-ink-secondary">
                  Loading settings…
                </p>
              </Card>
            </>
          }
        >
          <SettingsLoader />
        </Suspense>
      </main>

      <LegalFooter />
    </div>
  );
}
