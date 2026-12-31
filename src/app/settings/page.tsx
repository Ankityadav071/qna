import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AppHeader } from "@/components/AppHeader";
import { AppTabs } from "@/components/AppTabs";
import { Card } from "@/components/Card";
import { LegalFooter } from "@/components/LegalFooter";
import { SettingsCard } from "@/components/SettingsCard";
import { SlowLoadHint } from "@/components/SlowLoadHint";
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
      .eq("user_id", userId)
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
      <AppHeader homeHref="/my-link" activeSettings={true} />

      <main className="flex flex-1 flex-col gap-4 pb-2">
        <Suspense
          fallback={
            <>
              <AppTabs active="settings" />
              <Card padding="lg" className="text-center">
                <p className="text-[0.9375rem] font-semibold text-ink-secondary">
                  Loading settings…
                </p>
                <SlowLoadHint />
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
